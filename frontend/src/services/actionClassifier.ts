/**
 * Action classification service using Transformers.js
 * Detects actions in video frames using Vision Transformer (ViT)
 */

import { VideoFrameExtractor, ExtractedFrame } from '@/utils/videoFrameExtractor';

// Lazy import transformers to avoid breaking the app if it fails
let transformersPromise: Promise<any> | null = null;

const loadTransformers = async () => {
  if (!transformersPromise) {
    transformersPromise = import('@xenova/transformers').then(({ pipeline, env }) => {
      // Configure transformers.js environment
      env.allowRemoteModels = true;  // Allow downloading models for hackathon
      env.allowLocalModels = true;
      env.backends.onnx.wasm.wasmPaths = 'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.16.3/dist/';
      return { pipeline, env };
    });
  }
  return transformersPromise;
};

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
  private classifier: any = null;
  private isInitialized = false;

  // Map our action types to natural language descriptions
  private readonly ACTION_LABELS = [
    'a person capping a bottle',
    'a person uncapping a pen', 
    'a person using a computer mouse',
    'a person performing some other action'
  ];

  // Map back to our system action types
  private readonly LABEL_TO_ACTION: Record<string, string> = {
    'a person capping a bottle': 'cap_bottle',
    'a person uncapping a pen': 'uncap_pen', 
    'a person using a computer mouse': 'use_mouse',
    'a person performing some other action': 'unknown'
  };

  /**
   * Initialize the vision transformer model
   */
  async initialize(): Promise<void> {
    if (this.isInitialized) return;

    try {
      console.log('Initializing action classifier...');
      
      // Load transformers.js dynamically
      const { pipeline } = await loadTransformers();
      
      // Add timeout and better error handling
      const initPromise = pipeline(
        'zero-shot-image-classification',
        'Xenova/clip-vit-base-patch32',
        {
          progress_callback: (progress: any) => {
            if (progress.status === 'downloading') {
              console.log(`Downloading model: ${Math.round(progress.loaded / progress.total * 100)}%`);
            }
          }
        }
      );

      // Add 60 second timeout for model loading
      const timeoutPromise = new Promise((_, reject) => 
        setTimeout(() => reject(new Error('Model loading timeout')), 60000)
      );

      this.classifier = await Promise.race([initPromise, timeoutPromise]);
      
      this.isInitialized = true;
      console.log('Action classifier initialized successfully');
    } catch (error) {
      console.error('Failed to initialize action classifier:', error);
      
      // Provide specific error messages
      let errorMessage = 'Failed to load AI model for action detection';
      if (error instanceof Error) {
        if (error.message.includes('timeout')) {
          errorMessage = 'Model loading timed out. Please check your internet connection.';
        } else if (error.message.includes('fetch')) {
          errorMessage = 'Failed to download AI model. Please check your internet connection.';
        } else if (error.message.includes('wasm')) {
          errorMessage = 'WebAssembly not supported in this browser.';
        } else if (error.message.includes('registerBackend')) {
          errorMessage = 'AI detection not available in this browser environment.';
        }
      }
      
      throw new Error(errorMessage);
    }
  }

  /**
   * Classify action in a video file
   */
  async classifyVideo(
    videoFile: File,
    options: {
      numFrames?: number;
      confidenceThreshold?: number;
    } = {}
  ): Promise<ClassificationResult> {
    const { numFrames = 5, confidenceThreshold = 0.3 } = options;

    if (!this.isInitialized) {
      await this.initialize();
    }

    try {
      console.log(`Extracting ${numFrames} frames from video...`);
      
      // Extract frames from video
      const extractor = new VideoFrameExtractor(videoFile);
      const frames = await extractor.extractFrames(videoFile, { numFrames });
      
      console.log(`Extracted ${frames.length} frames, starting classification...`);

      // Classify each frame
      const frameResults = await Promise.all(
        frames.map(async (frame, index) => {
          console.log(`Classifying frame ${index + 1}/${frames.length}...`);
          
          const predictions = await this.classifyFrame(frame);
          
          return {
            timestamp: frame.timestamp,
            predictions
          };
        })
      );

      // Aggregate results across all frames
      const aggregatedResults = this.aggregateFrameResults(frameResults);
      
      // Determine final action
      const detectedAction = this.determineAction(aggregatedResults, confidenceThreshold);

      console.log('Classification complete:', {
        detectedAction,
        confidence: aggregatedResults[0]?.confidence || 0
      });

      return {
        detectedAction,
        confidence: aggregatedResults[0]?.confidence || 0,
        allPredictions: aggregatedResults,
        frameResults
      };

    } catch (error) {
      console.error('Video classification failed:', error);
      throw new Error('Failed to analyze video content');
    }
  }

  /**
   * Classify a single frame
   */
  private async classifyFrame(frame: ExtractedFrame): Promise<ActionPrediction[]> {
    try {
      // Convert canvas to image for the model
      const canvas = frame.canvas;
      
      // Use the classifier with zero-shot classification
      const results = await this.classifier(canvas, this.ACTION_LABELS);
      
      // Convert results to our format
      return results.map((result: any) => ({
        action: this.LABEL_TO_ACTION[result.label] || 'unknown',
        confidence: result.score
      }));

    } catch (error) {
      console.error('Frame classification failed:', error);
      return this.ACTION_LABELS.map(label => ({
        action: this.LABEL_TO_ACTION[label] || 'unknown',
        confidence: 0
      }));
    }
  }

  /**
   * Aggregate predictions across all frames
   */
  private aggregateFrameResults(
    frameResults: Array<{ timestamp: number; predictions: ActionPrediction[] }>
  ): ActionPrediction[] {
    const actionScores: Record<string, number[]> = {};

    // Collect all scores for each action
    frameResults.forEach(frame => {
      frame.predictions.forEach(pred => {
        if (!actionScores[pred.action]) {
          actionScores[pred.action] = [];
        }
        actionScores[pred.action].push(pred.confidence);
      });
    });

    // Calculate average confidence for each action
    const aggregated: ActionPrediction[] = Object.entries(actionScores).map(([action, scores]) => ({
      action,
      confidence: scores.reduce((sum, score) => sum + score, 0) / scores.length
    }));

    // Sort by confidence (highest first)
    return aggregated.sort((a, b) => b.confidence - a.confidence);
  }

  /**
   * Determine the final action based on aggregated results
   */
  private determineAction(
    predictions: ActionPrediction[], 
    threshold: number
  ): string | null {
    if (predictions.length === 0) return null;
    
    const topPrediction = predictions[0];
    
    // Only return action if confidence is above threshold and it's not 'unknown'
    if (topPrediction.confidence >= threshold && topPrediction.action !== 'unknown') {
      return topPrediction.action;
    }
    
    return null;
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