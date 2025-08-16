import React, { useState, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Upload, Video, AlertCircle, CheckCircle, X, Brain, Zap } from 'lucide-react';
import { toast } from 'sonner';
import { actionClassifier, ActionClassifier } from '@/services/actionClassifier';
import type { ActionType } from '@/hooks/useHumanOS';

interface VideoUploadProps {
  onVideoUploaded: (hash: string, detectedAction?: string) => void;
  actionType?: string; // Now optional since we auto-detect
  availableActions: ActionType[];
  maxSizeBytes?: number;
  acceptedFormats?: string[];
}

export const VideoUpload: React.FC<VideoUploadProps> = ({
  onVideoUploaded,
  actionType,
  availableActions,
  maxSizeBytes = 100 * 1024 * 1024, // 100MB
  acceptedFormats = ['video/mp4', 'video/mov', 'video/avi', 'video/webm']
}) => {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [videoHash, setVideoHash] = useState<string | null>(null);
  
  // Action detection state
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [detectedAction, setDetectedAction] = useState<string | null>(null);
  const [detectionConfidence, setDetectionConfidence] = useState<number>(0);
  const [hasActiveMarket, setHasActiveMarket] = useState<boolean>(false);
  const [analysisError, setAnalysisError] = useState<string | null>(null);
  const [showManualSelection, setShowManualSelection] = useState(false);
  const [manualActionType, setManualActionType] = useState<string>("");
  
  const fileInputRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);

  const validateFile = (file: File): string | null => {
    if (!acceptedFormats.includes(file.type)) {
      return `Invalid file format. Accepted formats: ${acceptedFormats.join(', ')}`;
    }
    
    if (file.size > maxSizeBytes) {
      return `File too large. Maximum size: ${Math.round(maxSizeBytes / 1024 / 1024)}MB`;
    }

    return null;
  };

  const handleFileSelect = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const validationError = validateFile(file);
    if (validationError) {
      setUploadError(validationError);
      toast.error(validationError);
      return;
    }

    setSelectedFile(file);
    setUploadError(null);
    setVideoHash(null);
    setAnalysisError(null);
    setDetectedAction(null);
    setDetectionConfidence(0);
    setHasActiveMarket(false);
    
    // Show manual selection immediately instead of auto-analysis
    setShowManualSelection(true);
    toast.info('📹 Video loaded! Please select the action type shown in your video.');
  };

  const uploadToWalrus = async (file: File): Promise<string> => {
    // Simulate upload to Walrus
    // In real implementation, this would use the Walrus client
    const formData = new FormData();
    formData.append('file', file);

    // Simulate progress
    for (let i = 0; i <= 100; i += 10) {
      setUploadProgress(i);
      await new Promise(resolve => setTimeout(resolve, 200));
    }

    // Return mock hash - in real implementation this would be the Walrus blob ID
    return `walrus_${Date.now()}_${Math.random().toString(36).substring(2, 11)}`;
  };

  const analyzeVideo = async (file: File) => {
    setIsAnalyzing(true);
    setAnalysisError(null);
    
    try {
      toast.info('🧠 Loading AI model and analyzing video...', { duration: 15000 });
      
      // Try to initialize with extended timeout and better error handling
      const initPromise = actionClassifier.initialize();
      const initTimeout = new Promise((_, reject) => 
        setTimeout(() => reject(new Error('AI model loading timeout - this may take a while on first use')), 120000) // 2 minutes
      );
      
      await Promise.race([initPromise, initTimeout]);
      toast.info('🎯 Model loaded! Analyzing video frames...', { duration: 5000 });
      
      const result = await actionClassifier.classifyVideo(file, {
        numFrames: 5, // Use 5 frames for better accuracy
        confidenceThreshold: 0.25 // Balanced threshold
      });
      
      if (result.detectedAction) {
        setDetectedAction(result.detectedAction);
        setDetectionConfidence(result.confidence);
        
        // Check if this action has an active market
        const hasMarket = ActionClassifier.hasActiveMarket(result.detectedAction, availableActions);
        setHasActiveMarket(hasMarket);
        
        if (hasMarket) {
          toast.success(`✨ AI Detected: ${ActionClassifier.getActionDisplayName(result.detectedAction)} (${Math.round(result.confidence * 100)}% confidence)`);
        } else {
          toast.warning(`🤖 AI Detected: ${ActionClassifier.getActionDisplayName(result.detectedAction)}, but no active market exists`);
        }
      } else {
        toast.warning('🤔 AI could not confidently detect a supported action');
        setAnalysisError('No supported action detected with sufficient confidence. Please try manual selection.');
        setShowManualSelection(true);
      }
    } catch (error) {
      console.error('Video analysis failed:', error);
      
      let errorMessage = 'AI analysis failed. ';
      const showFallback = true;
      
      if (error instanceof Error) {
        if (error.message.includes('timeout')) {
          errorMessage += 'Model loading timed out. This is normal on first use - please try again or use manual selection.';
        } else if (error.message.includes('registerBackend') || error.message.includes('WebAssembly')) {
          errorMessage += 'AI features not supported in this browser. Please use manual selection.';
        } else if (error.message.includes('fetch') || error.message.includes('network')) {
          errorMessage += 'Network error loading AI model. Please check your connection or use manual selection.';
        } else if (error.message.includes('memory')) {
          errorMessage += 'Not enough memory for AI features. Please close other tabs or use manual selection.';
        } else {
          errorMessage += `${error.message}. Please use manual selection.`;
        }
      } else {
        errorMessage += 'Unknown error. Please use manual selection.';
      }
      
      setAnalysisError(errorMessage);
      toast.error(errorMessage, { duration: 8000 });
      
      // Always show manual selection as fallback
      if (showFallback) {
        setShowManualSelection(true);
      }
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleManualSelection = (actionType: string) => {
    setManualActionType(actionType);
    setDetectedAction(actionType);
    const hasMarket = ActionClassifier.hasActiveMarket(actionType, availableActions);
    setHasActiveMarket(hasMarket);
    setShowManualSelection(false);
    toast.success(`Manual selection: ${ActionClassifier.getActionDisplayName(actionType)}`);
  };

  const handleUpload = async () => {
    if (!selectedFile) return;

    // Check if we can upload
    if (!detectedAction || !hasActiveMarket) {
      toast.error('Cannot upload: No supported action detected or no active market');
      return;
    }

    setIsUploading(true);
    setUploadProgress(0);
    setUploadError(null);

    try {
      const hash = await uploadToWalrus(selectedFile);
      setVideoHash(hash);
      onVideoUploaded(hash, detectedAction);
      toast.success(`Video uploaded successfully! Action: ${ActionClassifier.getActionDisplayName(detectedAction)}`);
    } catch (error) {
      const errorMessage = 'Failed to upload video to Walrus';
      setUploadError(errorMessage);
      toast.error(errorMessage);
      console.error('Upload error:', error);
    } finally {
      setIsUploading(false);
    }
  };

  const handleRemoveFile = () => {
    setSelectedFile(null);
    setVideoHash(null);
    setUploadProgress(0);
    setUploadError(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };


  const formatFileSize = (bytes: number): string => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  return (
    <Card className="glass card-glow">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Video className="h-5 w-5" />
          Video Upload
        </CardTitle>
        <CardDescription>
          Upload your action video and select the action type (AI detection optional)
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {!selectedFile ? (
          <div className="border-2 border-dashed border-border rounded-lg p-8 text-center hover:border-primary/50 transition-colors">
            <input
              ref={fileInputRef}
              type="file"
              accept={acceptedFormats.join(',')}
              onChange={handleFileSelect}
              className="hidden"
            />
            <div className="space-y-4">
              <Upload className="h-12 w-12 mx-auto text-muted-foreground" />
              <div>
                <Button 
                  variant="outline" 
                  onClick={() => fileInputRef.current?.click()}
                  className="mb-2"
                >
                  Choose Video File
                </Button>
                <p className="text-sm text-muted-foreground">
                  Or drag and drop your video here
                </p>
              </div>
              <div className="text-xs text-muted-foreground space-y-1">
                <p>Accepted formats: MP4, MOV, AVI, WebM</p>
                <p>Maximum size: {Math.round(maxSizeBytes / 1024 / 1024)}MB</p>
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {/* File Info */}
            <div className="p-4 border border-border/30 rounded-lg">
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <h4 className="font-medium flex items-center gap-2">
                    <Video className="h-4 w-4" />
                    {selectedFile.name}
                  </h4>
                  <div className="flex items-center gap-4 text-sm text-muted-foreground mt-1">
                    <span>{formatFileSize(selectedFile.size)}</span>
                    <span>{selectedFile.type}</span>
                  </div>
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
            <div className="relative border border-border/30 rounded-lg overflow-hidden">
              <video
                ref={videoRef}
                src={URL.createObjectURL(selectedFile)}
                className="w-full h-48 object-cover"
                controls
                preload="metadata"
                onLoadedMetadata={() => {
                  if (videoRef.current) {
                    videoRef.current.currentTime = 1; // Show first frame
                  }
                }}
              />
              <div className="absolute top-2 left-2 bg-black/50 text-white px-2 py-1 rounded text-xs">
                Video Preview
              </div>
              
              {/* AI Analysis Overlay */}
              {isAnalyzing && (
                <div className="absolute top-2 right-2 bg-primary/90 text-primary-foreground px-2 py-1 rounded text-xs flex items-center gap-1">
                  <Brain className="h-3 w-3 animate-pulse" />
                  Analyzing...
                </div>
              )}
            </div>

            {/* AI Analysis Results */}
            {detectedAction && (
              <div className={`p-3 border rounded-lg ${
                hasActiveMarket 
                  ? 'bg-success/10 border-success/20' 
                  : 'bg-warning/10 border-warning/20'
              }`}>
                <div className="flex items-center gap-2 mb-2">
                  <Zap className={`h-4 w-4 ${hasActiveMarket ? 'text-success' : 'text-warning'}`} />
                  <span className="text-sm font-medium">
                    AI Detected: {ActionClassifier.getActionDisplayName(detectedAction)}
                  </span>
                  <Badge variant="outline" className="text-xs">
                    {Math.round(detectionConfidence * 100)}% confidence
                  </Badge>
                </div>
                <p className={`text-xs ${
                  hasActiveMarket ? 'text-success' : 'text-warning'
                }`}>
                  {hasActiveMarket 
                    ? '✅ Ready to upload - this action has an active market!' 
                    : '⚠️ This action has no active market, video cannot be uploaded'
                  }
                </p>
              </div>
            )}

            {/* Analysis Error */}
            {analysisError && (
              <div className="p-3 bg-warning/10 border border-warning/20 rounded-lg">
                <div className="flex items-center gap-2 mb-1">
                  <AlertCircle className="h-4 w-4 text-warning" />
                  <span className="text-sm font-medium text-warning">Analysis Issue</span>
                </div>
                <p className="text-xs text-muted-foreground">{analysisError}</p>
              </div>
            )}

            {/* Manual Selection */}
            {showManualSelection && (
              <div className="p-3 bg-primary/10 border border-primary/20 rounded-lg space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Video className="h-4 w-4 text-primary" />
                    <span className="text-sm font-medium text-primary">Select Action Type</span>
                  </div>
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
                        Try AI Detection
                      </>
                    )}
                  </Button>
                </div>
                <p className="text-xs text-muted-foreground">
                  Please select the action shown in your video, or try AI detection (experimental):
                </p>
                <Select value={manualActionType} onValueChange={handleManualSelection}>
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="Select action type" />
                  </SelectTrigger>
                  <SelectContent>
                    {availableActions.map((action) => (
                      <SelectItem key={action.name} value={action.name}>
                        <div className="flex items-center justify-between w-full">
                          <span className="capitalize">{ActionClassifier.getActionDisplayName(action.name)}</span>
                          <Badge variant="outline" className="ml-2">
                            Available
                          </Badge>
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            {/* Upload Progress */}
            {(isAnalyzing || isUploading) && (
              <div className="space-y-2">
                <div className="flex justify-between text-sm">
                  <span>{isAnalyzing ? 'Analyzing with AI...' : 'Uploading to Walrus...'}</span>
                  <span>{isAnalyzing ? '' : `${uploadProgress}%`}</span>
                </div>
                <Progress 
                  value={isAnalyzing ? undefined : uploadProgress} 
                  className={`h-2 ${isAnalyzing ? 'animate-pulse' : ''}`} 
                />
              </div>
            )}

            {/* Error Display */}
            {uploadError && (
              <div className="p-3 bg-destructive/10 border border-destructive/20 rounded-lg flex items-center gap-2">
                <AlertCircle className="h-4 w-4 text-destructive" />
                <span className="text-sm text-destructive">{uploadError}</span>
              </div>
            )}

            {/* Success Display */}
            {videoHash && (
              <div className="p-3 bg-success/10 border border-success/20 rounded-lg">
                <div className="flex items-center gap-2 mb-2">
                  <CheckCircle className="h-4 w-4 text-success" />
                  <span className="text-sm font-medium text-success">Upload Successful!</span>
                </div>
                <div className="text-xs text-muted-foreground">
                  <p>Walrus Hash: <code className="bg-muted/20 px-1 rounded">{videoHash}</code></p>
                </div>
              </div>
            )}

            {/* Upload Button */}
            {!videoHash && (
              <Button
                onClick={handleUpload}
                disabled={isUploading || isAnalyzing || !detectedAction || !hasActiveMarket}
                className="w-full"
                variant="glow"
              >
                {isAnalyzing ? 'Analyzing...' : 
                 isUploading ? 'Uploading...' : 
                 !detectedAction ? 'Waiting for AI Analysis...' :
                 !hasActiveMarket ? 'No Active Market' :
                 `Upload ${ActionClassifier.getActionDisplayName(detectedAction)}`}
              </Button>
            )}
          </div>
        )}

        {/* Video Requirements */}
        <div className="p-4 bg-muted/20 rounded-lg border border-primary/20">
          <h5 className="font-medium text-primary mb-2 flex items-center gap-2">
            <Video className="h-4 w-4" />
            Video Requirements:
          </h5>
          <ul className="text-xs text-muted-foreground space-y-1">
            <li>• Supported actions: <strong>capping bottle</strong>, <strong>uncapping pen</strong>, <strong>using mouse</strong></li>
            <li>• Person must be clearly visible performing the action</li>
            <li>• Video should be well-lit and high quality</li>
            <li>• Duration should be between 3-30 seconds</li>
            <li>• Action should be the main focus of the video</li>
            <li>• Select the correct action type before uploading</li>
          </ul>
        </div>

        {/* Stake Warning */}
        <div className="p-4 bg-primary/10 border border-primary/20 rounded-lg">
          <div className="flex items-start gap-2">
            <AlertCircle className="h-4 w-4 text-primary mt-0.5" />
            <div className="text-xs">
              <p className="font-medium text-primary mb-1">Stake Required: 10 USDC</p>
              <p className="text-muted-foreground">
                Your stake will be returned after the 24-hour challenge period if no valid challenges are made.
                If your video is successfully challenged, you may lose part or all of your stake.
              </p>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
};