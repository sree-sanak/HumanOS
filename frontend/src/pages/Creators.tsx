import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Upload, DollarSign, Clock, Play, Eye, AlertTriangle, Loader2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { WalrusVideoClient } from "@/lib/walrus-client";
import { useAccount } from "wagmi";
import { VideoPlayer } from "@/components/VideoPlayer";
import { useWalrusVideos } from "@/hooks/useWalrusVideos";
import { useActionTypes } from "@/hooks/useActionTypes";

// Mock data for submissions - this will be replaced with real data later
// Note: actionTypes are now fetched dynamically from the contract

const submissions = [
  {
    id: "SUB-001",
    actionType: "High Five",
    status: "Approved",
    timeLeft: null,
    canClaim: true,
    thumbnail: "🎥"
  },
  {
    id: "SUB-002", 
    actionType: "Jumping Jack",
    status: "Challenged",
    timeLeft: "2h 34m",
    canClaim: false,
    thumbnail: "🎥"
  },
  {
    id: "SUB-003",
    actionType: "Wave Hello", 
    status: "Pending",
    timeLeft: "5h 12m",
    canClaim: false,
    thumbnail: "🎥"
  }
];

const Creators = () => {
  const [selectedActionType, setSelectedActionType] = useState<string>("");
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const { toast } = useToast();
  const { address } = useAccount();
  const { videos: walrusVideos, refreshVideos } = useWalrusVideos();
  const { actionTypes, isLoading: actionTypesLoading, error: actionTypesError } = useActionTypes();
  const walrusClient = new WalrusVideoClient(address);

  const handleFileUpload = (file: File) => {
    if (file.type.startsWith('video/')) {
      setVideoFile(file);
      toast({
        title: "Video uploaded successfully",
        description: `${file.name} is ready for submission`,
      });
    } else {
      toast({
        title: "Invalid file type",
        description: "Please upload a video file",
        variant: "destructive",
      });
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const files = Array.from(e.dataTransfer.files);
    if (files.length > 0) {
      handleFileUpload(files[0]);
    }
  };

  const handleSubmitVideo = async () => {
    if (!selectedActionType || !videoFile) {
      toast({
        title: "Missing information",
        description: "Please select an action type and upload a video",
        variant: "destructive",
      });
      return;
    }

    if (!address) {
      toast({
        title: "Wallet not connected",
        description: "Please connect your wallet to submit videos",
        variant: "destructive",
      });
      return;
    }

    setIsUploading(true);
    
    try {
      const result = await walrusClient.upload(videoFile, {
        epochs: 5,
        walletAddress: address,
        description: `${selectedActionType} action video`
      });

      const blobId = result.newlyCreated?.blobObject.blobId || result.alreadyCertified?.blobId;
      
      toast({
        title: "Video uploaded to Walrus!",
        description: `Blob ID: ${blobId}. Your video is now pending review. Stake of 10 USDC has been locked.`,
      });
      
      setVideoFile(null);
      setSelectedActionType("");
      refreshVideos();
    } catch (error) {
      console.error("Upload failed:", error);
      toast({
        title: "Upload failed",
        description: error instanceof Error ? error.message : "An unknown error occurred",
        variant: "destructive",
      });
    } finally {
      setIsUploading(false);
    }
  };

  const getStatusBadge = (status: string) => {
    const variants: Record<string, "default" | "secondary" | "destructive" | "outline"> = {
      "Pending": "secondary",
      "Challenged": "destructive", 
      "Approved": "default",
      "Claimed": "outline"
    };
    return <Badge variant={variants[status] || "default"}>{status}</Badge>;
  };

  return (
    <div className="container mx-auto px-6 py-8 space-y-8">
      {/* Header */}
      <div className="text-center space-y-4">
        <h1 className="text-4xl font-bold gradient-text">Creator Dashboard</h1>
        <p className="text-muted-foreground text-lg">
          Submit human action videos and earn USDC rewards
        </p>
      </div>

      <div className="grid lg:grid-cols-2 gap-8">
        {/* Submit Video Section */}
        <Card className="glass card-glow hover-lift">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Upload className="h-5 w-5" />
              Submit Video
            </CardTitle>
            <CardDescription>
              Upload a video performing the selected action. Stake: 10 USDC
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            {/* Action Type Selector */}
            <div className="space-y-2">
              <label className="text-sm font-medium">Action Type</label>
              <Select value={selectedActionType} onValueChange={setSelectedActionType}>
                <SelectTrigger className="glass">
                  <SelectValue placeholder="Select an action type" />
                </SelectTrigger>
                <SelectContent className="glass border-border">
                  {actionTypes.map((action) => (
                    <SelectItem key={action.id} value={action.name}>
                      <div className="flex justify-between items-center w-full">
                        <span>{action.name}</span>
                        <span className="text-success font-medium">{action.reward}</span>
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Video Upload */}
            <div className="space-y-2">
              <label className="text-sm font-medium">Upload Video</label>
              <div
                className={`border-2 border-dashed rounded-lg p-8 text-center transition-all duration-300 cursor-pointer ${
                  isDragging 
                    ? "border-primary bg-primary/5" 
                    : "border-border hover:border-primary/50"
                } ${videoFile ? "bg-success/5 border-success" : ""}`}
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
                onClick={() => document.getElementById("video-upload")?.click()}
              >
                <input
                  id="video-upload"
                  type="file"
                  accept="video/*"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) handleFileUpload(file);
                  }}
                />
                {videoFile ? (
                  <div className="space-y-2">
                    <Play className="mx-auto h-12 w-12 text-success" />
                    <p className="text-sm font-medium text-success">{videoFile.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {(videoFile.size / (1024 * 1024)).toFixed(2)} MB
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <Upload className="mx-auto h-12 w-12 text-muted-foreground" />
                    <p className="text-sm font-medium">Drop video here or click to upload</p>
                    <p className="text-xs text-muted-foreground">MP4, WebM up to 50MB</p>
                  </div>
                )}
              </div>
            </div>

            {/* Stake Info */}
            <div className="glass p-4 rounded-lg">
              <div className="flex items-center gap-2 text-warning">
                <DollarSign className="h-4 w-4" />
                <span className="text-sm font-medium">Stake Required: 10 USDC</span>
              </div>
              <p className="text-xs text-muted-foreground mt-1">
                Your stake will be returned if video is approved, or lost if successfully challenged
              </p>
            </div>

            <Button 
              onClick={handleSubmitVideo}
              className="w-full"
              variant="glow"
              disabled={!selectedActionType || !videoFile || isUploading}
            >
              {isUploading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Uploading to Walrus...
                </>
              ) : (
                "Submit Video & Stake 10 USDC"
              )}
            </Button>
          </CardContent>
        </Card>

        {/* My Submissions */}
        <Card className="glass card-glow">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Eye className="h-5 w-5" />
              My Submissions
            </CardTitle>
            <CardDescription>
              Track your video submissions and claim rewards
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {/* Walrus Videos */}
              {walrusVideos.map((video) => (
                <div 
                  key={video.blobId}
                  className="glass p-4 rounded-lg hover-lift space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="text-2xl">🎥</div>
                      <div>
                        <p className="font-medium">{video.fileName || 'Untitled Video'}</p>
                        <p className="text-sm text-muted-foreground">
                          {video.description || `Blob ID: ${video.blobId.substring(0, 8)}...`}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          Size: {(video.size / (1024 * 1024)).toFixed(2)} MB • 
                          Uploaded: {new Date(video.timestamp).toLocaleDateString()}
                        </p>
                      </div>
                    </div>
                    <Badge variant="secondary">On Walrus</Badge>
                  </div>

                  <VideoPlayer 
                    blobId={video.blobId} 
                    title={video.fileName || 'Video'}
                    className="max-w-md"
                  />
                </div>
              ))}

              {/* Mock Submissions for Demo */}
              {submissions.map((submission) => (
                <div 
                  key={submission.id}
                  className="glass p-4 rounded-lg hover-lift space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="text-2xl">{submission.thumbnail}</div>
                      <div>
                        <p className="font-medium">{submission.actionType}</p>
                        <p className="text-sm text-muted-foreground">ID: {submission.id}</p>
                      </div>
                    </div>
                    {getStatusBadge(submission.status)}
                  </div>

                  {submission.timeLeft && (
                    <div className="flex items-center gap-2 text-warning">
                      <Clock className="h-4 w-4" />
                      <span className="text-sm">Challenge ends in {submission.timeLeft}</span>
                    </div>
                  )}

                  <div className="flex gap-2">
                    {submission.canClaim && (
                      <Button size="sm" variant="success" className="flex-1">
                        Claim Reward
                      </Button>
                    )}
                    {submission.status === "Pending" && (
                      <Button 
                        size="sm" 
                        variant="warning" 
                        className="flex-1"
                        onClick={() => toast({
                          title: "Challenge submitted",
                          description: "15 USDC stake locked for challenge",
                        })}
                      >
                        <AlertTriangle className="h-4 w-4 mr-1" />
                        Challenge (15 USDC)
                      </Button>
                    )}
                  </div>
                </div>
              ))}

              {walrusVideos.length === 0 && submissions.length === 0 && (
                <div className="text-center py-8 text-muted-foreground">
                  <Play className="h-12 w-12 mx-auto mb-4 opacity-50" />
                  <p>No submissions yet. Upload your first video!</p>
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default Creators;