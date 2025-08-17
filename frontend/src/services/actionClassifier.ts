/**
 * Action classification service using OpenRouter API
 * Detects actions in video frames using Llama 3.2 11B Vision model
 */

import { VideoFrameExtractor, ExtractedFrame } from '@/utils/videoFrameExtractor';
import { OpenRouterService, canvasToDataUrl, ActionAnalysisResult } from './openRouterService';

export interface ActionPrediction {
  action: string;
  confidence: number;
}

export interface ClassificationResult {
  detectedAction: string | null;
  confidence: number;
  allPredictions: ActionPrediction[];
  frameResults: Array<{
    timestamp: number;
    predictions: ActionPrediction[];
  }>;
}

export class ActionClassifier {
  private openRouterService: OpenRouterService | null = null;
  private isInitialized = false;
  private availableActionTypes: string[] = [];

  /**
   * Initialize the OpenRouter API service
   */
  async initialize(availableActionTypes: string[] = []): Promise<void> {
    if (this.isInitialized) return;

    try {
      console.log('Initializing action classifier with OpenRouter API...');
      
      // Get OpenRouter API key from environment or localStorage
      const apiKey = import.meta.env.VITE_OPENROUTER_API_KEY || 
                     localStorage.getItem('openrouter_api_key') || 
                     '';

      if (!apiKey) {
        throw new Error('OpenRouter API key not found. Please set VITE_OPENROUTER_API_KEY environment variable');
      }

      this.availableActionTypes = availableActionTypes;
      this.openRouterService = new OpenRouterService(apiKey, availableActionTypes);
      
      if (!this.openRouterService.isConfigured()) {
        throw new Error('OpenRouter service is not properly configured');
      }
      
      this.isInitialized = true;
      console.log('Action classifier initialized successfully with OpenRouter (paid Llama 3.2 11B Vision)');
      console.log('Available action types:', availableActionTypes);
    } catch (error) {
      console.error('Failed to initialize action classifier:', error);
      throw new Error(error instanceof Error ? error.message : 'Failed to initialize OpenRouter service');
    }
  }

  /**
   * Update available action types
   */
  updateAvailableActionTypes(actionTypes: string[]): void {
    this.availableActionTypes = actionTypes;
    if (this.openRouterService) {
      this.openRouterService.setAvailableActionTypes(actionTypes);
    }
  }

  /**
   * Classify action in a video file using OpenRouter Llama Vision
   */
  async classifyVideo(
    videoFile: File,
    options: {
      numFrames?: number;
      confidenceThreshold?: number;
      availableActionTypes?: string[];
    } = {}
  ): Promise<ClassificationResult> {
    const { numFrames = 3, confidenceThreshold = 0.3, availableActionTypes = [] } = options;

    // Update action types if provided
    if (availableActionTypes.length > 0) {
      this.updateAvailableActionTypes(availableActionTypes);
    }

    if (!this.isInitialized) {
      await this.initialize(this.availableActionTypes);
    }

    if (!this.openRouterService) {
      throw new Error('OpenRouter service not initialized');
    }

    try {
      console.log(`Extracting ${numFrames} frames from video...`);
      
      // Extract frames from video
      const extractor = new VideoFrameExtractor(videoFile);
      const frames = await extractor.extractFrames(videoFile, { numFrames });
      
      console.log(`Extracted ${frames.length} frames, sending to OpenRouter...`);

      // Convert frames to data URLs
      const frameDataUrls = frames.map(frame => canvasToDataUrl(frame.canvas));

      // Analyze with OpenRouter API
      const analysisResult = await this.openRouterService.analyzeVideoFrames(frameDataUrls);

      console.log('OpenRouter analysis complete:', analysisResult);

      // Convert to our expected format
      const allPredictions: ActionPrediction[] = analysisResult.detectedAction ? [
        {
          action: analysisResult.detectedAction,
          confidence: analysisResult.confidence
        }
      ] : [];

      const frameResults = frames.map((frame, index) => ({
        timestamp: frame.timestamp,
        predictions: allPredictions
      }));

      return {
        detectedAction: analysisResult.detectedAction,
        confidence: analysisResult.confidence,
        allPredictions,
        frameResults
      };

    } catch (error) {
      console.error('Video classification failed:', error);
      throw new Error(`Failed to analyze video content: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }


  /**
   * Check if the detected action has an active market
   */
  static hasActiveMarket(action: string, actionTypes: Array<{ name: string }>): boolean {
    return actionTypes.some(at => at.name === action);
  }

  /**
   * Get human-readable action name
   */
  static getActionDisplayName(action: string): string {
    const displayNames: Record<string, string> = {
      'cap_bottle': 'Capping Bottle',
      'uncap_pen': 'Uncapping Pen',
      'use_mouse': 'Using Mouse',
      'flip_burgers': 'Flipping Burgers',
      'bottle_opening': 'Opening Bottle',
      'dancing': 'Dancing',
      'waving': 'Waving',
      'clapping': 'Clapping',
      'pointing': 'Pointing',
      'thumbs_up': 'Thumbs Up',
      'peace_sign': 'Peace Sign',
      'salute': 'Saluting',
      'wave_goodbye': 'Waving Goodbye'
    };
    
    return displayNames[action] || action.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase());
  }
}

// Export singleton instance
export const actionClassifier = new ActionClassifier();