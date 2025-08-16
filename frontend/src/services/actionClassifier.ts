/**
 * Action classification service using OpenRouter API with o1-mini model
 * Detects actions in video frames using AI analysis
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

  /**
   * Initialize the OpenRouter AI service
   */
  async initialize(): Promise<void> {
    if (this.isInitialized) return;

    try {
      console.log('Initializing action classifier with OpenRouter...');
      
      // Get OpenRouter API key from environment or localStorage
      const apiKey = import.meta.env.VITE_OPENROUTER_API_KEY || 
                     localStorage.getItem('openrouter_api_key') || 
                     '';

      if (!apiKey) {
        throw new Error('OpenRouter API key not found. Please set VITE_OPENROUTER_API_KEY environment variable or store it in localStorage as "openrouter_api_key"');
      }

      this.openRouterService = new OpenRouterService(apiKey);
      
      if (!this.openRouterService.isConfigured()) {
        throw new Error('OpenRouter service is not properly configured');
      }
      
      this.isInitialized = true;
      console.log('Action classifier initialized successfully with OpenRouter');
    } catch (error) {
      console.error('Failed to initialize action classifier:', error);
      throw new Error(error instanceof Error ? error.message : 'Failed to initialize OpenRouter service');
    }
  }

  /**
   * Classify action in a video file using OpenRouter AI
   */
  async classifyVideo(
    videoFile: File,
    options: {
      numFrames?: number;
      confidenceThreshold?: number;
    } = {}
  ): Promise<ClassificationResult> {
    const { numFrames = 2, confidenceThreshold = 0.3 } = options;

    if (!this.isInitialized) {
      await this.initialize();
    }

    if (!this.openRouterService) {
      throw new Error('OpenRouter service not initialized');
    }

    try {
      console.log(`Extracting ${numFrames} frames from video...`);
      
      // Extract frames from video
      const extractor = new VideoFrameExtractor(videoFile);
      const frames = await extractor.extractFrames(videoFile, { numFrames });
      
      console.log(`Extracted ${frames.length} frames, sending to OpenRouter AI...`);

      // Convert frames to data URLs
      const frameDataUrls = frames.map(frame => canvasToDataUrl(frame.canvas));

      // Analyze with OpenRouter AI
      const analysisResult = await this.openRouterService.analyzeVideoFrames(frameDataUrls);

      console.log('AI Analysis complete:', analysisResult);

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
      'use_mouse': 'Using Mouse'
    };
    
    return displayNames[action] || action.replace('_', ' ').replace(/\b\w/g, l => l.toUpperCase());
  }
}

// Export singleton instance
export const actionClassifier = new ActionClassifier();