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
    'openai/gpt-4o-mini', // Reliable fallback
    'anthropic/claude-3-haiku:beta', // Another fallback
    'meta-llama/llama-3.2-11b-vision-instruct:free' // Free fallback if available
  ];
  private availableActionTypes: string[] = [];

  constructor(apiKey: string, availableActionTypes: string[] = []) {
    this.apiKey = apiKey;
    this.availableActionTypes = availableActionTypes;
  }

  /**
   * Update the available action types
   */
  setAvailableActionTypes(actionTypes: string[]): void {
    this.availableActionTypes = actionTypes;
  }

  /**
   * Analyze video frames to detect actions using vision models with fallbacks
   */
  async analyzeVideoFrames(frameDataUrls: string[]): Promise<ActionAnalysisResult> {
    // Use just 1 frame to reduce payload size
    const maxFrames = 1;
    const limitedFrames = frameDataUrls.slice(0, maxFrames);
    
    console.log(`Sending ${limitedFrames.length} frames to OpenRouter`);
    console.log('Frame data URL lengths:', limitedFrames.map(url => url.length));
    
    const messageContent = this.buildVisionMessageContent(limitedFrames);
    
    // Just try the primary model and one reliable fallback
    const modelsToTry = [this.primaryModel, 'openai/gpt-4o-mini'];
    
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
        console.log(`Raw API response from ${model}:`, JSON.stringify(data, null, 2));
        
        if (!data.choices || data.choices.length === 0) {
          throw new Error(`No response from model ${model}`);
        }

        const analysisText = data.choices[0].message.content;
        console.log(`Successfully got response from ${model}, content length: ${analysisText?.length || 0}`);
        console.log(`Content preview:`, analysisText?.substring(0, 100));
        
        // Check if response is empty or just whitespace
        if (!analysisText || analysisText.trim().length === 0) {
          console.warn(`Empty response from ${model}, trying next model...`);
          if (i < modelsToTry.length - 1) {
            continue;
          } else {
            throw new Error('All models returned empty responses');
          }
        }
        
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
    // Generate dynamic action list
    const actionList = this.availableActionTypes.length > 0 
      ? this.availableActionTypes.map((action, index) => `${index + 1}. ${action} - ${this.getActionDescription(action)}`).join('\n')
      : 'No action types available - look for any recognizable human actions';

    // Generate dynamic action options for JSON response
    const actionOptions = this.availableActionTypes.length > 0
      ? this.availableActionTypes.map(action => `"${action}"`).join('|')
      : 'null';

    const content = [
      {
        type: 'text' as const,
        text: `Analyze these video frames. What action is the person performing?

Actions to detect:
${actionList}

Look at the image(s) and identify what you see. What objects are present? What is the person doing with their hands?

Respond with exactly this format:
{"detectedAction": ${actionOptions}|null, "confidence": 0.0-1.0, "reasoning": "what you see"}`
      }
    ];

    // Add each frame as an image
    frameDataUrls.forEach((dataUrl) => {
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
   * Get a description for an action type
   */
  private getActionDescription(action: string): string {
    const descriptions: Record<string, string> = {
      'cap_bottle': 'Putting a cap on a bottle',
      'uncap_pen': 'Removing a cap from a pen',
      'use_mouse': 'Using a computer mouse',
      'flip_burgers': 'Flipping burgers on a grill or pan',
      'bottle_opening': 'Opening a bottle',
      'dancing': 'Dancing or rhythmic body movement',
      'waving': 'Waving hand gesture',
      'clapping': 'Clapping hands together',
      'pointing': 'Pointing gesture',
      'thumbs_up': 'Thumbs up gesture',
      'peace_sign': 'Peace sign or V-sign gesture',
      'salute': 'Military or formal salute',
      'wave_goodbye': 'Waving goodbye gesture'
    };
    
    return descriptions[action] || action.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase());
  }

  /**
   * Parse the AI response to extract action detection results
   */
  private parseAnalysisResult(analysisText: string): ActionAnalysisResult {
    try {
      console.log('Raw AI response:', analysisText);
      
      // Handle empty or very short responses
      if (!analysisText || analysisText.trim().length < 3) {
        return {
          detectedAction: null,
          confidence: 0,
          reasoning: 'Empty or invalid AI response'
        };
      }
      
      // First check if response contains our action keywords in natural language
      const text = analysisText.toLowerCase();
      
      // Method 1: Look for any available action type in the response
      for (const actionType of this.availableActionTypes) {
        if (text.includes(actionType.toLowerCase())) {
          // Extract confidence if mentioned
          const confidenceMatch = text.match(/confidence[:\s]+(?:level[:\s]+)?([0-9.]+)/i);
          const confidence = confidenceMatch ? parseFloat(confidenceMatch[1]) : 0.8;
          
          return {
            detectedAction: actionType,
            confidence: Math.min(1, confidence),
            reasoning: `Detected ${actionType} action from AI response`
          };
        }
        
        // Also check for variations (replace underscores with spaces)
        const actionVariation = actionType.replace(/_/g, ' ').toLowerCase();
        if (text.includes(actionVariation)) {
          const confidenceMatch = text.match(/confidence[:\s]+(?:level[:\s]+)?([0-9.]+)/i);
          const confidence = confidenceMatch ? parseFloat(confidenceMatch[1]) : 0.8;
          
          return {
            detectedAction: actionType,
            confidence: Math.min(1, confidence),
            reasoning: `Detected ${actionType} action from AI response (variation match)`
          };
        }
      }
      
      // Method 2: Try to extract JSON if present
      const jsonMatch = analysisText.match(/\{[^{}]*(?:\{[^{}]*\}[^{}]*)*\}/);
      if (jsonMatch) {
        try {
          const result = JSON.parse(jsonMatch[0]);
          const detectedAction = result.detectedAction;
          
          // Validate that the detected action is in our available action types
          if (detectedAction && this.availableActionTypes.includes(detectedAction)) {
            return {
              detectedAction,
              confidence: Math.max(0, Math.min(1, result.confidence || 0)),
              reasoning: result.reasoning || 'Parsed from JSON response'
            };
          } else if (detectedAction) {
            // Action was detected but not in our available types
            return {
              detectedAction: null,
              confidence: 0,
              reasoning: `Detected action "${detectedAction}" is not in available action types`
            };
          } else {
            return {
              detectedAction: null,
              confidence: Math.max(0, Math.min(1, result.confidence || 0)),
              reasoning: result.reasoning || 'No action detected in JSON response'
            };
          }
        } catch (e) {
          // JSON parsing failed, continue to other methods
        }
      }
      
      // Method 3: Look for "no action" or negative responses
      if (text.includes('no action') || text.includes('cannot detect') || text.includes('not visible')) {
        return {
          detectedAction: null,
          confidence: 0,
          reasoning: 'No supported action detected by AI'
        };
      }
      
      // If we can't parse anything meaningful
      return {
        detectedAction: null,
        confidence: 0,
        reasoning: 'Could not parse AI response'
      };
      
    } catch (error) {
      console.error('Failed to parse analysis result:', error);
      console.error('Original response text:', analysisText);
      return {
        detectedAction: null,
        confidence: 0,
        reasoning: `Failed to parse AI response`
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
  // Create a much smaller canvas to avoid API limits  
  const maxSize = 256; // Very small to avoid empty responses
  const smallCanvas = document.createElement('canvas');
  const ctx = smallCanvas.getContext('2d');
  
  if (!ctx) {
    return canvas.toDataURL('image/jpeg', 0.8);
  }
  
  // Calculate new dimensions while maintaining aspect ratio
  const { width, height } = canvas;
  const aspectRatio = width / height;
  
  let newWidth, newHeight;
  
  // Handle both portrait and landscape properly
  if (aspectRatio > 1) {
    // Landscape: width > height
    newWidth = maxSize;
    newHeight = maxSize / aspectRatio;
  } else {
    // Portrait: height > width
    newHeight = maxSize;
    newWidth = maxSize * aspectRatio;
  }
  
  smallCanvas.width = newWidth;
  smallCanvas.height = newHeight;
  
  // Draw the original canvas onto the smaller one with better quality
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(canvas, 0, 0, newWidth, newHeight);
  
  return smallCanvas.toDataURL('image/jpeg', 0.8); // Higher quality for better recognition
}