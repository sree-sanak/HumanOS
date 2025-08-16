import React, { useState, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Upload, Video, AlertCircle, CheckCircle, X, Play, Pause } from 'lucide-react';
import { toast } from 'sonner';

interface VideoUploadProps {
  onVideoUploaded: (hash: string) => void;
  actionType: string;
  maxSizeBytes?: number;
  acceptedFormats?: string[];
}

export const VideoUpload: React.FC<VideoUploadProps> = ({
  onVideoUploaded,
  actionType,
  maxSizeBytes = 100 * 1024 * 1024, // 100MB
  acceptedFormats = ['video/mp4', 'video/mov', 'video/avi', 'video/webm']
}) => {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [videoHash, setVideoHash] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  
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

  const handleFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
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

  const handleUpload = async () => {
    if (!selectedFile) return;

    setIsUploading(true);
    setUploadProgress(0);
    setUploadError(null);

    try {
      const hash = await uploadToWalrus(selectedFile);
      setVideoHash(hash);
      onVideoUploaded(hash);
      toast.success('Video uploaded successfully to Walrus!');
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

  const toggleVideoPlayback = () => {
    if (!videoRef.current) return;
    
    if (isPlaying) {
      videoRef.current.pause();
    } else {
      videoRef.current.play();
    }
    setIsPlaying(!isPlaying);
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
          Upload Video for "{actionType}"
        </CardTitle>
        <CardDescription>
          Upload your video to Walrus decentralized storage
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
                onLoadedMetadata={() => {
                  if (videoRef.current) {
                    videoRef.current.currentTime = 1; // Show first frame
                  }
                }}
              />
              <div className="absolute inset-0 bg-black/20 flex items-center justify-center">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={toggleVideoPlayback}
                  className="bg-black/50 text-white hover:bg-black/70"
                >
                  {isPlaying ? <Pause className="h-6 w-6" /> : <Play className="h-6 w-6" />}
                </Button>
              </div>
            </div>

            {/* Upload Progress */}
            {isUploading && (
              <div className="space-y-2">
                <div className="flex justify-between text-sm">
                  <span>Uploading to Walrus...</span>
                  <span>{uploadProgress}%</span>
                </div>
                <Progress value={uploadProgress} className="h-2" />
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
                disabled={isUploading}
                className="w-full"
                variant="glow"
              >
                {isUploading ? 'Uploading...' : 'Upload to Walrus'}
              </Button>
            )}
          </div>
        )}

        {/* Requirements */}
        <div className="p-4 bg-muted/20 rounded-lg border border-warning/20">
          <h5 className="font-medium text-warning mb-2">Video Requirements:</h5>
          <ul className="text-xs text-muted-foreground space-y-1">
            <li>• Video must clearly show the requested action: "{actionType}"</li>
            <li>• Person must be clearly visible throughout the action</li>
            <li>• Video should be well-lit and high quality</li>
            <li>• Duration should be between 3-30 seconds</li>
            <li>• No editing or filters that obscure the action</li>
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