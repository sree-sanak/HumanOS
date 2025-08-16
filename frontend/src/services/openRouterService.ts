/**
 * OpenRouter API service for AI analysis using o1-mini model
 */

interface OpenRouterMessage {
  role: 'user' | 'assistant' | 'system';
  content: string | Array<{
    type: 'text' | 'image_url';
    text?: string;
    image_url?: {
      url: string;
    };
  }>;
}

interface OpenRouterRequest {
  model: string;
  messages: OpenRouterMessage[];
  temperature?: number;
  max_tokens?: number;
}

interface OpenRouterResponse {
  choices: Array<{
    message: {
      content: string;
      role: string;
    };
    finish_reason: string;
  }>;
  usage?: {
    prompt_tokens: number;
    completion_tokens: number;
    total_tokens: number;
  };
}

export interface ActionAnalysisResult {
  detectedAction: string | null;
  confidence: number;
  reasoning: string;
}

export class OpenRouterService {
  private readonly apiKey: string;
  private readonly baseUrl = 'https://openrouter.ai/api/v1';
  // Using paid version for better rate limits: $0.049/M tokens
  private readonly primaryModel = 'meta-llama/llama-3.2-11b-vision-instruct';
  private readonly fallbackModels = [
    'meta-llama/llama-3.2-11b-vision-instruct:free', // Free fallback
    'google/gemini-flash-1.5:free',
    'qwen/qwen-2-vl-7b-instruct:free'
  ];

  constructor(apiKey: string) {
    this.apiKey = apiKey;
  }

  /**
   * Analyze video frames to detect actions using vision models with fallbacks
   */
  async analyzeVideoFrames(frameDataUrls: string[]): Promise<ActionAnalysisResult> {
    // Use 1-2 frames for analysis
    const maxFrames = Math.min(2, frameDataUrls.length);
    const limitedFrames = frameDataUrls.slice(0, maxFrames);
    
    console.log(`Sending ${limitedFrames.length} frames to OpenRouter`);
    console.log('Frame data URL lengths:', limitedFrames.map(url => url.length));
    
    const messageContent = this.buildVisionMessageContent(limitedFrames);
    
    // Try primary model first, then fallbacks
    const modelsToTry = [this.primaryModel, ...this.fallbackModels];
    
    for (let i = 0; i < modelsToTry.length; i++) {
      const model = modelsToTry[i];
      
      try {
        console.log(`Attempting with model: ${model} (${i + 1}/${modelsToTry.length})`);
        
        const request: OpenRouterRequest = {
          model,
          messages: [
            {
              role: 'user',
              content: messageContent
            }
          ],
          temperature: 0.1,
          max_tokens: 500
        };

        const response = await fetch(`${this.baseUrl}/chat/completions`, {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${this.apiKey}`,
            'Content-Type': 'application/json',
            'HTTP-Referer': window.location.origin,
            'X-Title': 'HumanOS Action Classifier'
          },
          body: JSON.stringify(request)
        });

        if (!response.ok) {
          const errorText = await response.text();
          console.warn(`Model ${model} failed:`, errorText);
          
          // Check if it's a rate limit error and we have more models to try
          if ((response.status === 429 || errorText.includes('rate-limited')) && i < modelsToTry.length - 1) {
            console.log(`Rate limited on ${model}, trying next model...`);
            continue;
          }
          
          throw new Error(`OpenRouter API error: ${response.status} ${response.statusText} - ${errorText}`);
        }

        const data: OpenRouterResponse = await response.json();
        
        if (!data.choices || data.choices.length === 0) {
          throw new Error(`No response from model ${model}`);
        }

        const analysisText = data.choices[0].message.content;
        console.log(`Successfully got response from ${model}`);
        return this.parseAnalysisResult(analysisText);

      } catch (error) {
        console.error(`Error with model ${model}:`, error);
        
        // If this is the last model, throw the error
        if (i === modelsToTry.length - 1) {
          throw new Error(`AI analysis failed after trying ${modelsToTry.length} models: ${error instanceof Error ? error.message : 'Unknown error'}`);
        }
        
        // Otherwise, continue to next model
        console.log(`Trying next model...`);
      }
    }
    
    throw new Error('All models failed');
  }

  /**
   * Build the vision message content with text prompt and images
   */
  private buildVisionMessageContent(frameDataUrls: string[]): Array<{
    type: 'text' | 'image_url';
    text?: string;
    image_url?: { url: string };
  }> {
    const content = [
      {
        type: 'text' as const,
        text: `Analyze these video frames and determine which action is being performed.

ACTIONS:
- cap_bottle: Person capping/closing a bottle
- uncap_pen: Person uncapping/removing cap from pen  
- use_mouse: Person using computer mouse

Return only JSON:
{"detectedAction": "cap_bottle"|"uncap_pen"|"use_mouse"|null, "confidence": 0.0-1.0, "reasoning": "what you see"}`
      }
    ];

    // Add each frame as an image (limit to first 1 frame for testing)
    frameDataUrls.slice(0, 1).forEach((dataUrl) => {
      content.push({
        type: 'image_url' as const,
        image_url: {
          url: dataUrl
        }
      });
    });

    return content;
  }

  /**
   * Parse the AI response to extract action detection results
   */
  private parseAnalysisResult(analysisText: string): ActionAnalysisResult {
    try {
      console.log('Raw AI response:', analysisText);
      
      // Try multiple ways to extract JSON from the response
      let jsonString = '';
      
      // Method 1: Look for JSON between curly braces
      const jsonMatch = analysisText.match(/\{[^{}]*(?:\{[^{}]*\}[^{}]*)*\}/);
      if (jsonMatch) {
        jsonString = jsonMatch[0];
      } else {
        // Method 2: Look for JSON-like patterns with quoted fields
        const altMatch = analysisText.match(/"detectedAction"\s*:\s*[^}]+\}/);
        if (altMatch) {
          jsonString = '{' + altMatch[0];
        } else {
          // Method 3: Manual parsing if response contains the fields
          const actionMatch = analysisText.match(/(?:detectedAction|action)["']?\s*:\s*["']?([^"',\s}]+)/i);
          const confidenceMatch = analysisText.match(/confidence["']?\s*:\s*([0-9.]+)/i);
          const reasoningMatch = analysisText.match(/reasoning["']?\s*:\s*["']([^"']+)/i);
          
          if (actionMatch) {
            const action = actionMatch[1].replace(/['"]/g, '');
            const confidence = confidenceMatch ? parseFloat(confidenceMatch[1]) : 0.5;
            const reasoning = reasoningMatch ? reasoningMatch[1] : 'Action detected from text parsing';
            
            return {
              detectedAction: ['cap_bottle', 'uncap_pen', 'use_mouse'].includes(action) ? action : null,
              confidence: Math.max(0, Math.min(1, confidence)),
              reasoning
            };
          }
          
          throw new Error('No recognizable JSON or action data found in response');
        }
      }

      console.log('Extracted JSON string:', jsonString);
      const result = JSON.parse(jsonString);
      
      return {
        detectedAction: result.detectedAction || null,
        confidence: Math.max(0, Math.min(1, result.confidence || 0)),
        reasoning: result.reasoning || 'No reasoning provided'
      };
    } catch (error) {
      console.error('Failed to parse analysis result:', error);
      console.error('Original response text:', analysisText);
      return {
        detectedAction: null,
        confidence: 0,
        reasoning: `Failed to parse AI response: ${analysisText.substring(0, 100)}...`
      };
    }
  }

  /**
   * Check if the service is properly configured
   */
  isConfigured(): boolean {
    return !!this.apiKey && this.apiKey.trim().length > 0;
  }
}

// Helper function to convert canvas to data URL
export function canvasToDataUrl(canvas: HTMLCanvasElement): string {
  // Create a reasonably sized canvas for better recognition
  const maxSize = 512; // Good balance between quality and size
  const smallCanvas = document.createElement('canvas');
  const ctx = smallCanvas.getContext('2d');
  
  if (!ctx) {
    return canvas.toDataURL('image/jpeg', 0.7);
  }
  
  // Calculate new dimensions while maintaining aspect ratio
  const { width, height } = canvas;
  const aspectRatio = width / height;
  
  let newWidth = maxSize;
  let newHeight = maxSize;
  
  if (aspectRatio > 1) {
    newHeight = maxSize / aspectRatio;
  } else {
    newWidth = maxSize * aspectRatio;
  }
  
  smallCanvas.width = newWidth;
  smallCanvas.height = newHeight;
  
  // Draw the original canvas onto the smaller one
  ctx.drawImage(canvas, 0, 0, newWidth, newHeight);
  
  return smallCanvas.toDataURL('image/jpeg', 0.7); // Better quality for recognition
}