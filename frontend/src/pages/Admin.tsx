import React, { useState, useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Separator } from "@/components/ui/separator";
import {
  Shield,
  AlertTriangle,
  CheckCircle,
  X,
  Eye,
  Pause,
  Play,
  TrendingUp,
  DollarSign,
  Users,
  Video,
  Gavel,
  Settings,
  Download,
  Clock
} from "lucide-react";
import { usePrivy } from "@privy-io/react-auth";
import { useContract } from "@/contexts/ContractContext";
import { formatUnits } from "viem";
import { NetworkSwitcher } from "@/components/NetworkSwitcher";
const Admin = () => {
  const { authenticated } = usePrivy();
  const [selectedSubmission, setSelectedSubmission] = useState<number | null>(null);
  const [protocolFees, setProtocolFees] = useState("0");
  const [videoUrls, setVideoUrls] = useState<Record<string, string>>({});
  const [loadingVideos, setLoadingVideos] = useState<Record<string, boolean>>({});
  const videoRefs = useRef<Record<number, HTMLVideoElement | null>>({});

  const {
    allSubmissions,
    actionTypes,
    usdcBalance,
    approveSubmission,
    denySubmission,
    withdrawProtocolFees,
    isPending,
    isConfirming
  } = useContract();

  // Get pending approvals from contract data
  const pendingApprovals = allSubmissions
    .filter(submission => !submission.processed && submission.submissionTime > 0)
    .map(submission => ({
      submissionId: submission.id,
      actionType: submission.actionType,
      submitter: `${submission.submitter.slice(0, 6)}...${submission.submitter.slice(-4)}`,
      videoHash: submission.videoHash,
      submitterStake: submission.stakeAmount,
      timestamp: submission.submissionTime > 0 ? new Date(submission.submissionTime * 1000).toLocaleString() : 'Invalid Date',
      approvalDeadline: submission.submissionTime > 0 ? new Date((submission.submissionTime + 24 * 60 * 60) * 1000).toLocaleString() : 'Invalid Date',
      hoursRemaining: submission.submissionTime > 0 ? Math.max(0, 24 - Math.floor((Date.now() / 1000 - submission.submissionTime) / 3600)) : 0
    }));

  // Calculate protocol stats from real data
  const totalVideos = allSubmissions.length;
  const approvedVideos = allSubmissions.filter(s => s.processed && s.approved).length;
  const deniedVideos = allSubmissions.filter(s => s.processed && !s.approved).length;
  const uniqueUsers = new Set(allSubmissions.map(s => s.submitter)).size;

  // Calculate total value locked from action types funding amounts
  const totalValueLocked = actionTypes.reduce((total, actionType) => {
    return total + parseFloat(actionType.fundingAmount || '0');
  }, 0);

  const protocolStats = [
    { label: "Revenue", value: `$${totalValueLocked.toLocaleString()}`, icon: DollarSign, color: "text-success" },
    { label: "Active Users", value: uniqueUsers.toString(), icon: Users, color: "text-primary" },
    { label: "Videos Processed", value: totalVideos.toString(), icon: Video, color: "text-accent" },
    { label: "Pending Approvals", value: pendingApprovals.length.toString(), icon: Clock, color: "text-warning" }
  ];

  // Generate recent actions from submissions data
  const recentActions = allSubmissions
    .slice(-4) // Get last 4 submissions
    .reverse()
    .map(submission => {
      if (submission.processed && submission.approved) {
        return {
          type: "video_approved",
          details: `Video approved for submission #${submission.id}`,
          timestamp: new Date().toLocaleString() // Would use actual timestamp from events
        };
      } else if (submission.processed && !submission.approved) {
        return {
          type: "video_denied",
          details: `Video denied for submission #${submission.id}`,
          timestamp: new Date().toLocaleString()
        };
      } else {
        return {
          type: "video_submitted",
          details: `Video submitted for ${submission.actionType}`,
          timestamp: new Date().toLocaleString()
        };
      }
    });

  const handleApproveSubmission = async (submissionId: number) => {
    await approveSubmission(submissionId);
  };

  const handleDenySubmission = async (submissionId: number) => {
    await denySubmission(submissionId);
  };

  const handlePauseProtocol = () => {
    // TODO: Implement protocol pause functionality in contract
    console.log("Pausing protocol");
  };

  const handleWithdrawFees = async () => {
    await withdrawProtocolFees();
  };

  // Cleanup video URLs on unmount
  useEffect(() => {
    return () => {
      // Revoke all object URLs when component unmounts
      Object.values(videoUrls).forEach(url => {
        URL.revokeObjectURL(url);
      });
    };
  }, [videoUrls]);

  const loadVideoUrl = async (videoHash: string): Promise<string | null> => {
    try {
      // Check if we already have this video URL
      if (videoUrls[videoHash]) {
        return videoUrls[videoHash];
      }

      // Set loading state
      setLoadingVideos(prev => ({ ...prev, [videoHash]: true }));

      const response = await fetch(`https://aggregator.walrus-testnet.walrus.space/v1/blobs/${videoHash}`);
      
      if (!response.ok) {
        console.error(`Failed to fetch video: ${response.status}`);
        return null;
      }

      const contentType = response.headers.get('content-type');
      let videoBytes: Uint8Array;

      if (contentType?.includes('text') || contentType?.includes('json')) {
        // If it's text, it might be base64 encoded
        const textData = await response.text();
        try {
          // Try to decode as base64
          const binaryString = atob(textData.trim());
          videoBytes = new Uint8Array(binaryString.length);
          for (let i = 0; i < binaryString.length; i++) {
            videoBytes[i] = binaryString.charCodeAt(i);
          }
        } catch (base64Error) {
          console.error('Failed to decode as base64:', base64Error);
          // If base64 decoding fails, treat as raw bytes
          const encoder = new TextEncoder();
          videoBytes = encoder.encode(textData);
        }
      } else {
        // If it's binary data, use it directly
        const arrayBuffer = await response.arrayBuffer();
        videoBytes = new Uint8Array(arrayBuffer);
      }

      // Create blob URL for video player
      const videoBlob = new Blob([videoBytes], { type: 'video/mp4' });
      const url = URL.createObjectURL(videoBlob);
      
      // Store the URL for reuse
      setVideoUrls(prev => ({ ...prev, [videoHash]: url }));
      
      return url;
    } catch (error) {
      console.error('Error loading video:', error);
      return null;
    } finally {
      // Clear loading state
      setLoadingVideos(prev => ({ ...prev, [videoHash]: false }));
    }
  };

  const handleDownloadVideo = async (videoHash: string, submissionId: number) => {
    try {
      // Fetch directly to check content type and handle potential Base64 encoding
      const response = await fetch(`https://aggregator.walrus-testnet.walrus.space/v1/blobs/${videoHash}`);

      if (!response.ok) {
        throw new Error(`Failed to fetch video: ${response.status}`);
      }

      const contentType = response.headers.get('content-type');
      let videoBytes: Uint8Array;

      if (contentType?.includes('text') || contentType?.includes('json')) {
        // If it's text, it might be base64 encoded
        const textData = await response.text();
        try {
          // Try to decode as base64
          const binaryString = atob(textData.trim());
          videoBytes = new Uint8Array(binaryString.length);
          for (let i = 0; i < binaryString.length; i++) {
            videoBytes[i] = binaryString.charCodeAt(i);
          }
        } catch (base64Error) {
          console.error('Failed to decode as base64:', base64Error);
          // If base64 decoding fails, treat as raw bytes
          const encoder = new TextEncoder();
          videoBytes = encoder.encode(textData);
        }
      } else {
        // If it's binary data, use it directly
        const arrayBuffer = await response.arrayBuffer();
        videoBytes = new Uint8Array(arrayBuffer);
      }

      // Create blob and download
      const videoBlob = new Blob([videoBytes], { type: 'video/mp4' });
      const url = URL.createObjectURL(videoBlob);

      const link = document.createElement('a');
      link.href = url;
      link.download = `submission-${submissionId}-video.mp4`;

      // Trigger download
      document.body.appendChild(link);
      link.click();

      // Cleanup
      document.body.removeChild(link);
      URL.revokeObjectURL(url);

      // Success notification
      const toast = (await import('sonner')).toast;
      toast.success('Video download started successfully!');

    } catch (error) {
      console.error('Error downloading video:', error);
      const toast = (await import('sonner')).toast;
      toast.error('Failed to download video. Please try again.');
    }
  };

  if (!authenticated) {
    return (
      <div className="container mx-auto px-6 pt-24 pb-12">
        <div className="max-w-md mx-auto text-center space-y-6">
          <div className="p-8 glass rounded-lg">
            <Shield className="h-12 w-12 mx-auto mb-4 text-primary" />
            <h2 className="text-2xl font-bold mb-2">Admin Access Required</h2>
            <p className="text-muted-foreground mb-4">
              Please connect as an authorized administrator
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="container mx-auto px-6 pt-24 pb-8 space-y-8">
      {/* Header */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold gradient-text">Protocol Admin</h1>
            <p className="text-muted-foreground">
              Review video submissions, approve or deny content, and monitor protocol health
            </p>
          </div>
          <NetworkSwitcher />
        </div>
      </div>

      {/* Stats Overview */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        {protocolStats.map((stat, index) => (
          <Card key={index} className="glass hover-lift">
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">{stat.label}</p>
                  <p className={`text-2xl font-bold ${stat.color}`}>{stat.value}</p>
                </div>
                <stat.icon className={`h-8 w-8 ${stat.color}`} />
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Quick Actions */}
      <Card className="glass card-glow">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Settings className="h-5 w-5" />
            Protocol Controls
          </CardTitle>
          <CardDescription>
            Emergency controls and fee management
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-4">
            <Button variant="warning" onClick={handlePauseProtocol}>
              <Pause className="h-4 w-4 mr-2" />
              Pause Protocol
            </Button>
            <Button
              variant="success"
              onClick={handleWithdrawFees}
              disabled={isPending || isConfirming}
            >
              <Download className="h-4 w-4 mr-2" />
              {isPending || isConfirming ? 'Processing...' : 'Withdraw Fees'}
            </Button>
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Pending Approvals */}
        <div className="lg:col-span-2">
          <Card className="glass card-glow">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Clock className="h-5 w-5" />
                Pending Approvals ({pendingApprovals.length})
              </CardTitle>
              <CardDescription>
                Review and approve or deny video submissions. In production, this will be handled by UMA network's decentralized dispute resolution.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {pendingApprovals.map((submission, index) => (
                  <div
                    key={index}
                    className={`p-4 border rounded-lg cursor-pointer transition-colors ${
                      selectedSubmission === submission.submissionId
                        ? 'border-primary/50 bg-primary/5'
                        : 'border-border/30 hover:border-primary/30'
                    }`}
                    onClick={async () => {
                      const newSelection = selectedSubmission === submission.submissionId ? null : submission.submissionId;
                      setSelectedSubmission(newSelection);
                      
                      // Load video URL when submission is selected
                      if (newSelection !== null && submission.videoHash) {
                        await loadVideoUrl(submission.videoHash);
                      }
                    }}
                  >
                    <div className="flex items-start justify-between mb-3">
                      <div className="flex-1">
                        <div className="flex items-center gap-3 mb-2">
                          <h4 className="font-semibold">Submission #{submission.submissionId}</h4>
                          <Badge variant="outline" className="text-yellow-500 border-yellow-500/30">
                            Pending Review
                          </Badge>
                          <span className="text-sm text-muted-foreground capitalize">
                            {submission.actionType}
                          </span>
                        </div>
                        <div className="grid grid-cols-2 gap-4 text-xs text-muted-foreground">
                          <span>Submitter: {submission.submitter}</span>
                          <span>Stake: ${submission.submitterStake} USDC</span>
                          <span>Submitted: {submission.timestamp}</span>
                          <span className="text-warning font-medium">
                            Auto-approve in: {submission.hoursRemaining}h
                          </span>
                        </div>
                      </div>
                      <Button variant="ghost" size="sm">
                        <Eye className="h-3 w-3" />
                      </Button>
                    </div>

                    {selectedSubmission === submission.submissionId && (
                      <div className="mt-4 pt-4 border-t border-border/20">
                        {/* Video Player */}
                        <div className="mb-4">
                          <h5 className="font-medium mb-2">Video Preview:</h5>
                          {loadingVideos[submission.videoHash] ? (
                            <div className="border border-border/30 rounded-lg bg-black h-48 flex items-center justify-center">
                              <div className="text-center">
                                <Video className="h-8 w-8 mx-auto mb-2 text-muted-foreground animate-pulse" />
                                <p className="text-sm text-muted-foreground">Loading video...</p>
                              </div>
                            </div>
                          ) : videoUrls[submission.videoHash] ? (
                            <div className="relative border border-border/30 rounded-lg overflow-hidden bg-black">
                              <video
                                ref={(el) => { videoRefs.current[submission.submissionId] = el; }}
                                src={videoUrls[submission.videoHash]}
                                className="w-full h-48 object-contain"
                                controls
                                preload="metadata"
                                onLoadedMetadata={() => {
                                  const videoEl = videoRefs.current[submission.submissionId];
                                  if (videoEl) {
                                    videoEl.currentTime = 1; // Show first frame
                                  }
                                }}
                              />
                              <div className="absolute top-2 left-2 bg-black/70 text-white px-2 py-1 rounded text-xs">
                                Action: {submission.actionType}
                              </div>
                            </div>
                          ) : (
                            <div className="border border-border/30 rounded-lg bg-black h-48 flex items-center justify-center">
                              <div className="text-center">
                                <AlertTriangle className="h-8 w-8 mx-auto mb-2 text-warning" />
                                <p className="text-sm text-muted-foreground">Failed to load video</p>
                                <p className="text-xs text-muted-foreground mt-1">Click "Download Video" to try alternative method</p>
                              </div>
                            </div>
                          )}
                        </div>
                        
                        <div className="mb-4">
                          <h5 className="font-medium mb-2">Video Hash:</h5>
                          <code className="text-xs bg-muted/20 p-2 rounded block">
                            {submission.videoHash}
                          </code>
                        </div>
                        <div className="mb-4">
                          <h5 className="font-medium mb-2">Approval Deadline:</h5>
                          <p className="text-sm text-muted-foreground">
                            {submission.approvalDeadline}
                          </p>
                        </div>
                        <div className="flex gap-2">
                          <Button
                            variant="success"
                            size="sm"
                            disabled={isPending || isConfirming}
                            onClick={(e) => {
                              e.stopPropagation();
                              handleApproveSubmission(submission.submissionId);
                            }}
                          >
                            <CheckCircle className="h-3 w-3 mr-1" />
                            {isPending || isConfirming ? 'Processing...' : 'Approve'}
                          </Button>
                          <Button
                            variant="destructive"
                            size="sm"
                            disabled={isPending || isConfirming}
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDenySubmission(submission.submissionId);
                            }}
                          >
                            <X className="h-3 w-3 mr-1" />
                            {isPending || isConfirming ? 'Processing...' : 'Deny'}
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDownloadVideo(submission.videoHash, submission.submissionId);
                            }}
                          >
                            <Download className="h-3 w-3 mr-1" />
                            Download Video
                          </Button>
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Recent Activity */}
        <div className="lg:col-span-1">
          <Card className="glass card-glow">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <TrendingUp className="h-5 w-5" />
                Recent Activity
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {recentActions.map((action, index) => (
                  <div key={index} className="p-3 border border-border/20 rounded-lg">
                    <div className="flex items-start gap-2">
                      <div className={`w-2 h-2 rounded-full mt-2 ${
                        action.type === 'video_approved' ? 'bg-success' :
                        action.type === 'video_denied' ? 'bg-red-500' :
                        action.type === 'action_created' ? 'bg-accent' :
                        'bg-warning'
                      }`} />
                      <div className="flex-1">
                        <p className="text-sm font-medium">{action.details}</p>
                        <p className="text-xs text-muted-foreground">{action.timestamp}</p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Protocol Health */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <Card className="glass card-glow">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Shield className="h-5 w-5" />
              Protocol Health
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div className="flex justify-between items-center">
                <span className="text-sm text-muted-foreground">Approval Rate</span>
                <span className="font-semibold text-success">
                  {totalVideos > 0 ? `${Math.round((approvedVideos / (approvedVideos + deniedVideos)) * 100)}%` : '0%'}
                </span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-sm text-muted-foreground">Pending Approvals</span>
                <span className="font-semibold">{pendingApprovals.length}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-sm text-muted-foreground">Videos Denied</span>
                <span className="font-semibold">{deniedVideos}</span>
              </div>
              <Separator />
              <div className="flex justify-between items-center">
                <span className="text-sm text-muted-foreground">Active Action Types</span>
                <span className="font-semibold">{actionTypes.length}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-sm text-muted-foreground">Total Revenue</span>
                <span className="font-semibold">${totalValueLocked.toLocaleString()} USDC</span>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="glass card-glow">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <DollarSign className="h-5 w-5" />
              Revenue Analytics
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div className="flex justify-between items-center">
                <span className="text-sm text-muted-foreground">Revenue</span>
                <span className="font-semibold text-success">${totalValueLocked.toLocaleString()}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-sm text-muted-foreground">Total Submissions</span>
                <span className="font-semibold">{totalVideos}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-sm text-muted-foreground">Fee Rate</span>
                <span className="font-semibold">10%</span>
              </div>
              <Button
                variant="outline"
                className="w-full"
                onClick={handleWithdrawFees}
                disabled={isPending || isConfirming}
              >
                <Download className="h-4 w-4 mr-2" />
                {isPending || isConfirming ? 'Processing...' : 'Withdraw Protocol Fees'}
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default Admin;
