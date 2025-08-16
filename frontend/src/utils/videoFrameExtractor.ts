/**
 * Video frame extraction utility for action detection
 */

export interface ExtractedFrame {
  canvas: HTMLCanvasElement;
  timestamp: number;
  imageData: ImageData;
}

export class VideoFrameExtractor {
  private video: HTMLVideoElement;
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;

  constructor(videoFile: File) {
    this.video = document.createElement('video');
    this.canvas = document.createElement('canvas');
    const context = this.canvas.getContext('2d');
    if (!context) {
      throw new Error('Could not get 2D context from canvas');
    }
    this.ctx = context;
  }

  /**
   * Extract frames from video at specified intervals
   */
  async extractFrames(
    videoFile: File, 
    options: {
      numFrames?: number;
      maxWidth?: number;
      maxHeight?: number;
    } = {}
  ): Promise<ExtractedFrame[]> {
    const {
      numFrames = 5,
      maxWidth = 224, // Standard ViT input size
      maxHeight = 224
    } = options;

    return new Promise((resolve, reject) => {
      this.video.src = URL.createObjectURL(videoFile);
      
      this.video.onloadedmetadata = () => {
        const duration = this.video.duration;
        const frames: ExtractedFrame[] = [];
        let frameIndex = 0;

        // Calculate frame extraction times (evenly spaced)
        const timestamps = Array.from(
          { length: numFrames }, 
          (_, i) => (duration * (i + 1)) / (numFrames + 1)
        );

        const extractNextFrame = () => {
          if (frameIndex >= timestamps.length) {
            URL.revokeObjectURL(this.video.src);
            resolve(frames);
            return;
          }

          const timestamp = timestamps[frameIndex];
          this.video.currentTime = timestamp;
        };

        this.video.onseeked = () => {
          try {
            // Set canvas size (resize video to standard input size)
            const { videoWidth, videoHeight } = this.video;
            const aspectRatio = videoWidth / videoHeight;
            
            let canvasWidth = maxWidth;
            let canvasHeight = maxHeight;
            
            if (aspectRatio > 1) {
              // Landscape
              canvasHeight = maxWidth / aspectRatio;
            } else {
              // Portrait
              canvasWidth = maxHeight * aspectRatio;
            }

            this.canvas.width = canvasWidth;
            this.canvas.height = canvasHeight;

            // Draw video frame to canvas
            this.ctx.drawImage(this.video, 0, 0, canvasWidth, canvasHeight);
            
            // Get image data
            const imageData = this.ctx.getImageData(0, 0, canvasWidth, canvasHeight);
            
            // Create a new canvas with the same image data
            const frameCanvas = document.createElement('canvas');
            frameCanvas.width = canvasWidth;
            frameCanvas.height = canvasHeight;
            const frameCtx = frameCanvas.getContext('2d');
            if (frameCtx) {
              frameCtx.putImageData(imageData, 0, 0);
            }

            frames.push({
              canvas: frameCanvas,
              timestamp: this.video.currentTime,
              imageData: imageData
            });

            frameIndex++;
            extractNextFrame();
          } catch (error) {
            reject(error);
          }
        };

        this.video.onerror = () => {
          reject(new Error('Video loading failed'));
        };

        // Start extraction
        extractNextFrame();
      };
    });
  }

  /**
   * Convert ImageData to tensor format for transformers.js
   */
  static imageDataToTensor(imageData: ImageData): number[][][] {
    const { width, height, data } = imageData;
    const tensor: number[][][] = [];

    // Initialize RGB channels
    for (let c = 0; c < 3; c++) {
      tensor[c] = [];
      for (let h = 0; h < height; h++) {
        tensor[c][h] = [];
      }
    }

    // Convert RGBA to RGB and normalize to [0, 1]
    for (let h = 0; h < height; h++) {
      for (let w = 0; w < width; w++) {
        const pixelIndex = (h * width + w) * 4; // RGBA
        
        // R, G, B channels (normalized to 0-1)
        tensor[0][h][w] = data[pixelIndex] / 255;     // R
        tensor[1][h][w] = data[pixelIndex + 1] / 255; // G
        tensor[2][h][w] = data[pixelIndex + 2] / 255; // B
      }
    }

    return tensor;
  }

  /**
   * Convert canvas to blob for debugging/preview
   */
  static canvasToBlob(canvas: HTMLCanvasElement): Promise<Blob> {
    return new Promise((resolve, reject) => {
      canvas.toBlob((blob) => {
        if (blob) {
          resolve(blob);
        } else {
          reject(new Error('Canvas to blob conversion failed'));
        }
      }, 'image/jpeg', 0.8);
    });
  }
}