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
  private readonly model = 'meta-llama/llama-3.2-11b-vision-instruct:free';

  constructor(apiKey: string) {
    this.apiKey = apiKey;
  }

  /**
   * Analyze video frames to detect actions using Llama vision model
   */
  async analyzeVideoFrames(frameDataUrls: string[]): Promise<ActionAnalysisResult> {
    try {
      // Start with just 1 frame for testing
      const maxFrames = 1; // Test with just 1 frame first
      const limitedFrames = frameDataUrls.slice(0, maxFrames);
      
      console.log(`Sending ${limitedFrames.length} frames to OpenRouter`);
      console.log('Frame data URL lengths:', limitedFrames.map(url => url.length));
      
      const messageContent = this.buildVisionMessageContent(limitedFrames);
      const request: OpenRouterRequest = {
        model: this.model,
        messages: [
          {
            role: 'user',
            content: messageContent
          }
        ],
        temperature: 0.1, // Low temperature for consistent results
        max_tokens: 500
      };

      console.log('Request structure:', {
        model: request.model,
        messageCount: request.messages.length,
        contentLength: messageContent.length,
        contentTypes: messageContent.map(c => c.type)
      });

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
        console.error('OpenRouter API error details:', errorText);
        throw new Error(`OpenRouter API error: ${response.status} ${response.statusText} - ${errorText}`);
      }

      const data: OpenRouterResponse = await response.json();
      
      if (!data.choices || data.choices.length === 0) {
        throw new Error('No response from OpenRouter API');
      }

      const analysisText = data.choices[0].message.content;
      return this.parseAnalysisResult(analysisText);

    } catch (error) {
      console.error('OpenRouter analysis failed:', error);
      throw new Error(`AI analysis failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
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
      // Try to extract JSON from the response
      const jsonMatch = analysisText.match(/\{[\s\S]*\}/);
      if (!jsonMatch) {
        throw new Error('No JSON found in response');
      }

      const result = JSON.parse(jsonMatch[0]);
      
      return {
        detectedAction: result.detectedAction || null,
        confidence: Math.max(0, Math.min(1, result.confidence || 0)),
        reasoning: result.reasoning || 'No reasoning provided'
      };
    } catch (error) {
      console.error('Failed to parse analysis result:', error);
      return {
        detectedAction: null,
        confidence: 0,
        reasoning: 'Failed to parse AI response'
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
  // Create a much smaller canvas to reduce data size for API limits
  const maxSize = 112; // Very small for testing - reduce API payload
  const smallCanvas = document.createElement('canvas');
  const ctx = smallCanvas.getContext('2d');
  
  if (!ctx) {
    return canvas.toDataURL('image/jpeg', 0.3);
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
  
  return smallCanvas.toDataURL('image/jpeg', 0.3); // Much lower quality for smaller size
}