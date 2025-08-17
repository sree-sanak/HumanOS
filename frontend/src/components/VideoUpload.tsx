import React, { useState, useRef, useEffect, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Upload, Video, CheckCircle, X, Brain, Zap } from 'lucide-react';
import { toast } from 'sonner';
import { actionClassifier, ActionClassifier } from '@/services/actionClassifier';
import { WalrusVideoClient } from '@/lib/walrus-client';
import { useAccount } from 'wagmi';
import type { ActionType } from '@/hooks/useHumanOS';

interface VideoUploadProps {
  onVideoUploaded: (hash: string, detectedAction?: string) => void;
  availableActions: ActionType[];
  approveUSDCForVideo?: () => Promise<void>;
  submitVideo?: (actionType: string, videoHash: string) => Promise<void>;
  isSubmitting?: boolean;
  isPending?: boolean;
  isConfirmed?: boolean;
  maxSizeBytes?: number;
  acceptedFormats?: string[];
  onSubmissionComplete?: () => void; // Callback to refresh parent data
}

export const VideoUpload: React.FC<VideoUploadProps> = ({
  onVideoUploaded,
  availableActions,
  approveUSDCForVideo,
  submitVideo,
  isSubmitting = false,
  isPending = false,
  isConfirmed = false,
  maxSizeBytes = 100 * 1024 * 1024, // 100MB
  acceptedFormats = ['video/mp4', 'video/mov', 'video/avi', 'video/webm'],
  onSubmissionComplete
}) => {
  const { address } = useAccount();
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [videoHash, setVideoHash] = useState<string | null>(null);
  const [selectedAction, setSelectedAction] = useState<string>("");
  
  // AI detection state
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [detectedAction, setDetectedAction] = useState<string | null>(null);
  const [aiConfidence, setAiConfidence] = useState<number>(0);
  const [aiFailedDetection, setAiFailedDetection] = useState(false);
  
  // Transaction flow state
  const [currentStep, setCurrentStep] = useState<'upload' | 'approve' | 'submit'>('upload');
  const [transactionProcessed, setTransactionProcessed] = useState(false);
  
  const fileInputRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [videoObjectURL, setVideoObjectURL] = useState<string | null>(null);

  const validateFile = (file: File): string | null => {
    if (!acceptedFormats.includes(file.type)) {
      return `Invalid file format. Accepted formats: ${acceptedFormats.join(', ')}`;
    }
    
    if (file.size > maxSizeBytes) {
      return `File too large. Maximum size: ${Math.round(maxSizeBytes / 1024 / 1024)}MB`;
    }

    return null;
  };

  const resetComponent = useCallback(() => {
    // Clean up object URL
    if (videoObjectURL) {
      URL.revokeObjectURL(videoObjectURL);
      setVideoObjectURL(null);
    }
    
    setSelectedFile(null);
    setVideoHash(null);
    setSelectedAction("");
    setDetectedAction(null);
    setAiConfidence(0);
    setAiFailedDetection(false);
    setUploadProgress(0);
    setUploadError(null);
    setCurrentStep('upload');
    setTransactionProcessed(false);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  }, [videoObjectURL]);

  const handleFileSelect = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const validationError = validateFile(file);
    if (validationError) {
      setUploadError(validationError);
      toast.error(validationError);
      return;
    }

    // Clean up previous object URL if it exists
    if (videoObjectURL) {
      URL.revokeObjectURL(videoObjectURL);
    }

    // Create new object URL
    const newObjectURL = URL.createObjectURL(file);
    setVideoObjectURL(newObjectURL);
    
    setSelectedFile(file);
    setUploadError(null);
    setVideoHash(null);
    setSelectedAction("");
    setDetectedAction(null);
    setAiConfidence(0);
    setAiFailedDetection(false);
    setCurrentStep('upload');
    setTransactionProcessed(false);
    
    toast.success('Video loaded! You can try AI detection or select manually.');
  };

  const analyzeVideo = async (file: File) => {
    setIsAnalyzing(true);
    
    try {
      toast.info('🧠 Analyzing video with AI...');
      
      await actionClassifier.initialize();
      const result = await actionClassifier.classifyVideo(file, {
        numFrames: 3,
        confidenceThreshold: 0.3
      });
      
      if (result.detectedAction && ActionClassifier.hasActiveMarket(result.detectedAction, availableActions)) {
        setDetectedAction(result.detectedAction);
        setAiConfidence(result.confidence);
        setSelectedAction(result.detectedAction);
        setAiFailedDetection(false);
        toast.success(`✨ AI detected: ${ActionClassifier.getActionDisplayName(result.detectedAction)}`);
      } else {
        setAiFailedDetection(true);
        toast.warning('🤔 AI could not detect a supported action. Please select manually.');
      }
    } catch (error) {
      console.error('AI analysis failed:', error);
      toast.error('AI analysis failed. Please select action manually.');
    } finally {
      setIsAnalyzing(false);
    }
  };

  const uploadToWalrus = async (file: File): Promise<string> => {
    if (!address) {
      throw new Error('Wallet not connected');
    }

    const walrusClient = new WalrusVideoClient(address);
    
    // Upload progress simulation (since Walrus doesn't provide real-time progress)
    const progressInterval = setInterval(() => {
      setUploadProgress(prev => {
        if (prev >= 90) return prev;
        return prev + Math.random() * 10;
      });
    }, 200);

    try {
      toast.info('📤 Uploading to Walrus decentralized storage...');
      
      const response = await walrusClient.upload(file, {
        epochs: 5, // Store for 5 epochs
        walletAddress: address,
        description: `Action video: ${selectedAction}`
      });

      clearInterval(progressInterval);
      setUploadProgress(100);

      // Return the actual blob ID from Walrus
      if (response.newlyCreated) {
        return response.newlyCreated.blobObject.blobId;
      } else if (response.alreadyCertified) {
        return response.alreadyCertified.blobId;
      } else {
        throw new Error('Unexpected Walrus response format');
      }
    } catch (error) {
      clearInterval(progressInterval);
      throw error;
    }
  };

  const handleUpload = async () => {
    if (!selectedFile || !selectedAction) {
      toast.error('Please select both a video file and action type');
      return;
    }

    setTransactionProcessed(false);

    // Always start from upload step when button is clicked
    if (currentStep === 'upload') {
      // Step 1: Upload to Walrus
      setIsUploading(true);
      setUploadProgress(0);
      setUploadError(null);

      try {
        const hash = await uploadToWalrus(selectedFile);
        setVideoHash(hash);
        onVideoUploaded(hash, selectedAction);
        setCurrentStep('approve');
        toast.success(`✅ Video uploaded to Walrus! Proceeding to approval...`);
        
        // Automatically proceed to approve USDC
        if (approveUSDCForVideo) {
          await approveUSDCForVideo();
        }
      } catch (error) {
        const errorMessage = 'Failed to upload video to Walrus';
        setUploadError(errorMessage);
        toast.error(errorMessage);
        console.error('Upload error:', error);
      } finally {
        setIsUploading(false);
      }
    }
  };

  const handleRemoveFile = () => {
    // If video was uploaded but not submitted, warn user about orphaned blob
    if (videoHash && currentStep !== 'upload') {
      toast.warning('⚠️ Video uploaded but not submitted. Blob will remain in Walrus storage.');
    }
    
    resetComponent();
  };

  // Handle transaction confirmations
  useEffect(() => {
    console.log('Transaction state:', { isConfirmed, currentStep, transactionProcessed });
    
    if (isConfirmed && !transactionProcessed) {
      setTransactionProcessed(true);
      
      if (currentStep === 'approve') {
        setCurrentStep('submit');
        toast.success('✅ Deposit approved! Click to submit video...');
        
      } else if (currentStep === 'submit') {
        toast.success('🎉 Video submitted successfully!');
        // Add a small delay before reset to ensure transaction is fully processed
        setTimeout(() => {
          resetComponent();
          // Refresh parent data (submissions, balances, etc.)
          if (onSubmissionComplete) {
            onSubmissionComplete();
          }
        }, 1000); // 1 second delay
      }
    }
  }, [isConfirmed, currentStep, transactionProcessed, resetComponent, onSubmissionComplete]);

  // Cleanup object URL on component unmount and URL changes
  useEffect(() => {
    const currentURL = videoObjectURL;
    return () => {
      if (currentURL) {
        URL.revokeObjectURL(currentURL);
      }
    };
  }, [videoObjectURL]);

  const formatFileSize = (bytes: number): string => {
    const mb = bytes / (1024 * 1024);
    return `${mb.toFixed(1)} MB`;
  };

  return (
    <div className="space-y-4">
      {!selectedFile ? (
        <div className="border-2 border-dashed border-border rounded-lg p-6 text-center hover:border-primary/50 transition-colors">
          <input
            ref={fileInputRef}
            type="file"
            accept={acceptedFormats.join(',')}
            onChange={handleFileSelect}
            className="hidden"
          />
          <Upload className="h-8 w-8 mx-auto text-muted-foreground mb-3" />
          <Button 
            variant="outline" 
            onClick={() => fileInputRef.current?.click()}
            className="mb-2"
          >
            Choose Video File
          </Button>
          <p className="text-sm text-muted-foreground">
            MP4, MOV, AVI, WebM • Max {Math.round(maxSizeBytes / 1024 / 1024)}MB
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {/* File Info */}
          <div className="p-3 border border-border/30 rounded-lg">
            <div className="flex items-center justify-between">
              <div>
                <p className="font-medium text-sm">{selectedFile.name}</p>
                <p className="text-xs text-muted-foreground">{formatFileSize(selectedFile.size)}</p>
              </div>
              <Button 
                variant="ghost" 
                size="sm" 
                onClick={handleRemoveFile}
                disabled={isUploading}
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
          </div>

          {/* Video Preview */}
          <div className="relative border border-border/30 rounded-lg overflow-hidden bg-black">
            {videoObjectURL && (
              <video
                ref={videoRef}
                src={videoObjectURL}
                className="w-full h-48 object-contain"
                controls
                preload="metadata"
                onLoadedMetadata={() => {
                  if (videoRef.current) {
                    videoRef.current.currentTime = 1; // Show first frame
                  }
                }}
              />
            )}
            <div className="absolute top-2 left-2 bg-black/70 text-white px-2 py-1 rounded text-xs">
              Preview
            </div>
          </div>

          {/* AI Detection Result */}
          {detectedAction && (
            <div className="p-3 bg-success/10 border border-success/20 rounded-lg">
              <div className="flex items-center gap-2">
                <Zap className="h-4 w-4 text-success" />
                <span className="text-sm font-medium">
                  AI detected: {ActionClassifier.getActionDisplayName(detectedAction)}
                </span>
                <span className="text-xs text-muted-foreground">
                  ({Math.round(aiConfidence * 100)}% confidence)
                </span>
              </div>
            </div>
          )}

          {/* AI Failed Detection Warning */}
          {aiFailedDetection && (
            <div className="p-3 bg-warning/10 border border-warning/20 rounded-lg">
              <div className="flex items-start gap-2">
                <span className="text-lg">🤔</span>
                <div className="flex-1">
                  <p className="text-sm font-medium text-warning mb-1">
                    AI could not detect a supported action. Please select manually.
                  </p>
                  <p className="text-xs text-muted-foreground">
                    ⚠️ Warning: If you upload a video that doesn't clearly show the selected action, your submission may be denied and you could lose your deposit.
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Action Selection */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-sm font-medium">Select Action Type</label>
              <Button
                variant="outline"
                size="sm"
                onClick={() => analyzeVideo(selectedFile!)}
                disabled={isAnalyzing}
                className="text-xs"
              >
                {isAnalyzing ? (
                  <>
                    <Brain className="h-3 w-3 animate-pulse mr-1" />
                    Analyzing...
                  </>
                ) : (
                  <>
                    <Brain className="h-3 w-3 mr-1" />
                    AI Detect
                  </>
                )}
              </Button>
            </div>
            <Select value={selectedAction} onValueChange={setSelectedAction}>
              <SelectTrigger>
                <SelectValue placeholder="What action is shown in your video?" />
              </SelectTrigger>
              <SelectContent>
                {availableActions.map((action) => (
                  <SelectItem key={action.name} value={action.name}>
                    <span className="capitalize">{ActionClassifier.getActionDisplayName(action.name)}</span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Upload Progress */}
          {isUploading && (
            <div className="space-y-2">
              <div className="flex justify-between text-sm">
                <span>Uploading...</span>
                <span>{uploadProgress}%</span>
              </div>
              <Progress value={uploadProgress} className="h-2" />
            </div>
          )}

          {/* Error Display */}
          {uploadError && (
            <div className="p-3 bg-destructive/10 border border-destructive/20 rounded-lg text-sm text-destructive">
              {uploadError}
            </div>
          )}

          {/* Success Display */}
          {videoHash && (
            <div className="p-3 bg-success/10 border border-success/20 rounded-lg">
              <div className="flex items-center gap-2 mb-2">
                <CheckCircle className="h-4 w-4 text-success" />
                <span className="text-sm font-medium text-success">
                  {submitVideo ? 'Video Submitted!' : 'Uploaded to Walrus!'}
                </span>
              </div>
              <div className="text-xs text-muted-foreground">
                <p>Blob ID: <code className="bg-muted/20 px-1 rounded">{videoHash}</code></p>
                <p className="mt-1">✨ Your video is now stored on decentralized storage and can be viewed by others!</p>
              </div>
            </div>
          )}

          {/* Upload/Submit Button */}
          {currentStep === 'upload' && (
            <Button
              onClick={handleUpload}
              disabled={isUploading || isPending || isSubmitting || !selectedAction}
              className="w-full"
              variant="glow"
            >
              {isUploading || isPending || isSubmitting 
                ? 'Uploading & Approving Deposit...'
                : 'Upload & Approve Deposit'
              }
            </Button>
          )}

          {/* Submit Video Button (Step 2) */}
          {currentStep === 'submit' && (
            <Button
              onClick={() => {
                if (submitVideo && videoHash && selectedAction) {
                  submitVideo(selectedAction, videoHash);
                }
              }}
              disabled={isPending || isSubmitting}
              className="w-full"
              variant="glow"
            >
              {isPending || isSubmitting 
                ? 'Submitting Video...'
                : 'Submit Video'
              }
            </Button>
          )}
        </div>
      )}
    </div>
  );
};