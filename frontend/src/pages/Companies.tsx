<<<<<<< Updated upstream
import React, { useState, useMemo, useCallback, useRef, useEffect } from "react";
=======
<<<<<<< Updated upstream
import React, { useState, useMemo, useCallback } from "react";
=======
import React, { useState, useMemo, useEffect } from "react";
>>>>>>> Stashed changes
>>>>>>> Stashed changes
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Separator } from "@/components/ui/separator";
import {
  Building2,
  Plus,
  TrendingUp,
  Wallet,
  DollarSign,
  Video,
  Users,
  ShoppingCart,
  BarChart3,
  Eye,
  Download,
  X,
  AlertTriangle
} from "lucide-react";
import { usePrivy } from "@privy-io/react-auth";
import { useAccount } from "wagmi";
import { useHumanOS } from "@/hooks/useHumanOS";
const Companies = () => {
  const { authenticated } = usePrivy();
  const { address } = useAccount();
  const [newActionType, setNewActionType] = useState("");
  const [initialFunding, setInitialFunding] = useState("");
  const [purchaseAmount, setPurchaseAmount] = useState("");
  const [selectedActionType, setSelectedActionType] = useState("");
  const [currentStep, setCurrentStep] = useState<'approve' | 'create'>('approve');
  const [transactionProcessed, setTransactionProcessed] = useState(false);
  const [selectedVideo, setSelectedVideo] = useState<string | null>(null);
  const [videoUrls, setVideoUrls] = useState<Record<string, string>>({});
  const [loadingVideos, setLoadingVideos] = useState<Record<string, boolean>>({});
  const videoRefs = useRef<Record<string, HTMLVideoElement | null>>({});
  const availableVideosRef = useRef<HTMLDivElement>(null);

  const {
    actionTypes,
    allSubmissions,
    usdcBalance,
    approveUSDCForActionType,
    requestNewActionType,
    purchaseVideoAccess,
    isPending,
    isConfirming,
    isConfirmed,
    isLoadingActionTypes,
    isLoadingSubmissions,
    loadActionTypes,
    loadUserSubmissions,
    loadAllSubmissions
  } = useHumanOS();

  // Transform contract action types for company view - filter to only show user's own action types
  const myActionTypes = useMemo(() => {
    if (isLoadingActionTypes || !authenticated || !address) return [];

    console.log('All action types:', actionTypes);
    console.log('Current address:', address);

    const filtered = actionTypes.filter(action => {
      console.log(`Action ${action.name}: requester=${action.requester}, matches=${action.requester.toLowerCase() === address.toLowerCase()}`);
      return action.requester.toLowerCase() === address.toLowerCase();
    });

    console.log('Filtered action types for user:', filtered);

    return filtered.map(action => {
      // Count actual available videos for this action type
      const videosForAction = allSubmissions.filter(submission =>
        submission.actionType === action.name &&
        submission.tokenMinted &&
        !submission.challenged
      ).length;

      return {
        name: action.name,
        totalFunded: action.fundingAmount ? `${parseFloat(action.fundingAmount).toLocaleString()}` : "N/A",
        videosAvailable: videosForAction,
        tokenPrice: action.price ? `${parseFloat(action.price).toFixed(2)}` : "N/A",
        status: videosForAction === 0 ? "no_videos" :
               videosForAction < 3 ? "low_supply" : "active"
      };
    });
  }, [actionTypes, authenticated, address, isLoadingActionTypes, allSubmissions]);

  // Comprehensive data refresh function
  const refreshAllData = useCallback(async () => {
    console.log('🔄 Refreshing all Companies page data...');
    try {
      await Promise.all([
        loadActionTypes(),
        loadUserSubmissions(),
        loadAllSubmissions()
      ]);
      console.log('✅ Companies page data refresh completed');
    } catch (error) {
      console.error('❌ Error refreshing Companies page data:', error);
    }
  }, [loadActionTypes, loadUserSubmissions, loadAllSubmissions]);

  // Transform submissions to available videos format
  const availableVideos = useMemo(() => {
    if (isLoadingSubmissions) return [];

    return allSubmissions
      .filter(submission => submission.tokenMinted && !submission.challenged) // Only show successful, unchallenged submissions
      .map(submission => {
        // Find the corresponding action type to get price info
        const actionType = actionTypes.find(at => at.name === submission.actionType);

        return {
          actionType: submission.actionType,
          videoHash: submission.videoHash,
          creator: `${submission.submitter.slice(0, 6)}...${submission.submitter.slice(-6)}`,
          price: actionType?.price || submission.stakeAmount, // Use action type price or stake amount
          quality: submission.stakeAmount && parseFloat(submission.stakeAmount) > 20 ? "premium" :
                  submission.stakeAmount && parseFloat(submission.stakeAmount) > 10 ? "verified" : "standard",
          timestamp: new Date(submission.challengeDeadline * 1000).toLocaleString() // Convert from Unix timestamp
        };
      });
  }, [allSubmissions, actionTypes, isLoadingSubmissions]);

  // Calculate total invested from user's own action types only
  const totalInvested = useMemo(() => {
    return myActionTypes.reduce((sum, action) => {
      const funding = parseFloat(action.totalFunded.replace(/,/g, '') || '0');
      return sum + funding;
    }, 0);
  }, [myActionTypes]);

  const stats = [
    { label: "Active Campaigns", value: myActionTypes.length.toString(), icon: Video, color: "text-primary" },
    { label: "Total Invested", value: `$${totalInvested.toLocaleString()}`, icon: DollarSign, color: "text-success" },
    { label: "Videos Available", value: availableVideos.length.toString(), icon: ShoppingCart, color: "text-accent" },
    { label: "Account Balance", value: `$${usdcBalance || '0'}`, icon: Wallet, color: "text-success" }
  ];

  const [approvalStep, setApprovalStep] = useState<'approve' | 'create' | 'completed'>('approve');

  const handleApproveUSDC = async () => {
    if (!initialFunding) return;
    await approveUSDCForActionType(initialFunding);
  };

  const handleCreateActionType = async () => {
    if (!newActionType || !initialFunding) return;
<<<<<<< Updated upstream

    setTransactionProcessed(false); // Reset the flag when starting a new transaction

    if (currentStep === 'approve') {
      await approveUSDCForActionType(initialFunding);
    } else {
      await requestNewActionType(newActionType, initialFunding);
    }
  };

  // Handle transaction confirmations
  React.useEffect(() => {
    if (isConfirmed && !transactionProcessed) {
      setTransactionProcessed(true); // Mark transaction as processed to prevent re-triggering

      if (currentStep === 'approve') {
        // Move to create step after approval is confirmed
        setTimeout(() => {
          setCurrentStep('create');
          // Refresh data after approval
          refreshAllData();
        }, 500);
      } else if (currentStep === 'create') {
        // Reset form and refresh data after successful creation
        setTimeout(() => {
          setNewActionType("");
          setInitialFunding("");
          setCurrentStep('approve');
          // Comprehensive refresh after action type creation
          refreshAllData();
        }, 1000);
      }
    }
  }, [isConfirmed, currentStep, transactionProcessed, refreshAllData]);
=======
    await requestNewActionType(newActionType, initialFunding);
  };

  // Handle transaction confirmation to advance steps
  useEffect(() => {
    if (isConfirmed) {
      if (approvalStep === 'approve') {
        setApprovalStep('create');
      } else if (approvalStep === 'create') {
        setApprovalStep('completed');
        setNewActionType("");
        setInitialFunding("");
        // Reset to approval step for next action type
        setTimeout(() => setApprovalStep('approve'), 2000);
      }
    }
  }, [isConfirmed, approvalStep]);
>>>>>>> Stashed changes

  const handlePurchaseAccess = async (actionType: string) => {
    if (!purchaseAmount) return;
    const numVideos = 1; // For now, purchasing 1 video worth of access
    await purchaseVideoAccess(actionType, numVideos, purchaseAmount);
  };

  // Refresh data after video purchase transactions
  React.useEffect(() => {
    if (isConfirmed && selectedActionType && purchaseAmount) {
      // This indicates a video purchase transaction just completed
      setTimeout(() => {
        setPurchaseAmount("");
        setSelectedActionType("");
        refreshAllData();
      }, 1000);
    }
  }, [isConfirmed, selectedActionType, purchaseAmount, refreshAllData]);

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "active":
        return <Badge variant="outline" className="text-green-500 border-green-500/30">Active</Badge>;
      case "low_supply":
        return <Badge variant="outline" className="text-yellow-500 border-yellow-500/30">Low Supply</Badge>;
      case "no_videos":
        return <Badge variant="outline" className="text-gray-500 border-gray-500/30">No Videos</Badge>;
      case "paused":
        return <Badge variant="outline" className="text-red-500 border-red-500/30">Paused</Badge>;
      default:
        return <Badge variant="outline">Unknown</Badge>;
    }
  };

  const getQualityBadge = (quality: string) => {
    switch (quality) {
      case "premium":
        return <Badge variant="outline" className="text-purple-500 border-purple-500/30">Premium</Badge>;
      case "verified":
        return <Badge variant="outline" className="text-green-500 border-green-500/30">Verified</Badge>;
      case "standard":
        return <Badge variant="outline" className="text-blue-500 border-blue-500/30">Standard</Badge>;
      default:
        return <Badge variant="outline">Unknown</Badge>;
    }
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

  if (!authenticated) {
    return (
      <div className="container mx-auto px-6 pt-24 pb-12">
        <div className="max-w-md mx-auto text-center space-y-6">
          <div className="p-8 glass rounded-lg">
            <Building2 className="h-12 w-12 mx-auto mb-4 text-primary" />
            <h2 className="text-2xl font-bold mb-2">Connect Your Wallet</h2>
            <p className="text-muted-foreground mb-4">
              Please connect your wallet to access company features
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
        <div className="flex justify-between items-center">
          <div>
            <h1 className="text-3xl font-bold gradient-text">Company Dashboard</h1>
            <p className="text-muted-foreground">
              Request action types and purchase video access for your projects
            </p>
          </div>
        </div>
      </div>

      {/* Stats Overview */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        {stats.map((stat, index) => (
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

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Create New Action Type */}
        <div className="lg:col-span-1">
          <Card className="glass card-glow">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Plus className="h-5 w-5" />
                Request New Action
              </CardTitle>
              <CardDescription>
                Create a new action type and fund the reward pool
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="action-name">Action Type Name</Label>
                <Input
                  id="action-name"
                  placeholder="e.g., dancing, waving, product_demo"
                  value={newActionType}
                  onChange={(e) => setNewActionType(e.target.value)}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="initial-funding">Initial Funding ($)</Label>
                <Input
                  id="initial-funding"
                  type="number"
                  placeholder="Minimum $100"
                  value={initialFunding}
                  onChange={(e) => setInitialFunding(e.target.value)}
                />
              </div>

              <div className="p-4 bg-muted/20 rounded-lg border border-primary/20">
                <div className="text-xs text-muted-foreground space-y-1">
                  <p className="font-medium text-primary">How it works:</p>
                  <p>• Your funding creates a reward pool for creators</p>
                  <p>• Video prices increase as more creators participate</p>
                  <p>• You can purchase video access anytime</p>
                  <p>• Higher demand = better quality submissions</p>
                </div>
              </div>

<<<<<<< Updated upstream
              <Button
                onClick={handleCreateActionType}
                disabled={!newActionType || !initialFunding || Number(initialFunding) < 100 || isPending || isConfirming}
                className="w-full"
                variant="glow"
              >
                {isPending || isConfirming ? 'Processing...' : 'Create Action Request'}
              </Button>
=======
              {approvalStep === 'approve' && (
                <Button
                  onClick={handleApproveUSDC}
                  disabled={!initialFunding || Number(initialFunding) < 100 || isPending || isConfirming}
                  className="w-full"
                  variant="glow"
                >
                  {isPending || isConfirming ? 'Approving...' : 'Step 1: Approve USDC'}
                </Button>
              )}
              
              {approvalStep === 'create' && (
                <Button
                  onClick={handleCreateActionType}
                  disabled={!newActionType || !initialFunding || Number(initialFunding) < 100 || isPending || isConfirming}
                  className="w-full"
                  variant="glow"
                >
                  {isPending || isConfirming ? 'Creating...' : 'Step 2: Create Action Type'}
                </Button>
              )}
              
              {approvalStep === 'completed' && (
                <Button
                  disabled={true}
                  className="w-full"
                  variant="outline"
                >
                  ✅ Action Type Created Successfully!
                </Button>
              )}
>>>>>>> Stashed changes
            </CardContent>
          </Card>
        </div>

        {/* My Action Types */}
        <div className="lg:col-span-2">
          <Card className="glass card-glow">
            <CardHeader>
              <CardTitle className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <BarChart3 className="h-5 w-5" />
                  My Campaigns
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={refreshAllData}
                  disabled={isLoadingActionTypes || isLoadingSubmissions}
                >
                  {(isLoadingActionTypes || isLoadingSubmissions) ? 'Refreshing...' : 'Refresh All'}
                </Button>
              </CardTitle>
              <CardDescription>
                Manage your active video campaigns and their performance
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4 max-h-96 overflow-y-auto">
                {isLoadingActionTypes ? (
                  <div className="text-center p-8 text-muted-foreground">
                    <div className="animate-spin h-8 w-8 border-2 border-primary border-t-transparent rounded-full mx-auto mb-4"></div>
                    <p>Loading your campaigns...</p>
                  </div>
                ) : myActionTypes.length === 0 ? (
                  <div className="text-center p-8 text-muted-foreground">
                    <BarChart3 className="h-12 w-12 mx-auto mb-4 opacity-50" />
                    <p>No campaigns created yet.</p>
                    <p className="text-sm">Create your first campaign to get started.</p>
                  </div>
                ) : (
                  myActionTypes.map((action, index) => (
                    <div key={index} className="p-4 border border-border/30 rounded-lg hover:border-primary/30 transition-colors">
                      <div className="flex items-start justify-between mb-3">
                        <div className="flex-1">
                          <div className="flex items-center gap-3 mb-2">
                            <h4 className="font-semibold capitalize">{action.name.replace('_', ' ')}</h4>
                            {getStatusBadge(action.status)}
                          </div>
                          <div className="grid grid-cols-2 gap-4 text-sm text-muted-foreground">
                            <span>Total Invested: ${action.totalFunded}</span>
                            <span>Videos Available: {action.videosAvailable}</span>
                            <span>Current Video Price: ${action.tokenPrice || 'N/A'}</span>
                          </div>
                        </div>
                        <div className="flex gap-2">

                          <Button
                            variant="default"
                            size="sm"
                            onClick={() => {
                              setSelectedActionType(action.name);
                              // Scroll to available videos section
                              availableVideosRef.current?.scrollIntoView({ 
                                behavior: 'smooth', 
                                block: 'start' 
                              });
                            }}
                          >
                            <ShoppingCart className="h-3 w-3 mr-1" />
                            Purchase Videos
                          </Button>
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Available Videos for Purchase */}
      <Card ref={availableVideosRef} className="glass card-glow">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Video className="h-5 w-5" />
            Available Videos
          </CardTitle>
          <CardDescription>
            Browse and purchase access to verified videos
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="mb-4 space-y-4">
            <div className="flex gap-4 items-end">
              <div className="space-y-2">
                <Label htmlFor="purchase-amount">Purchase Amount ($)</Label>
                <Input
                  id="purchase-amount"
                  placeholder="Amount in dollars"
                  value={purchaseAmount}
                  onChange={(e) => setPurchaseAmount(e.target.value)}
                  className="max-w-xs"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="selected-action">Selected Campaign</Label>
                <div className="max-w-xs p-2 bg-muted/20 rounded border">
                  {selectedActionType ? (
                    <span className="capitalize text-sm">{selectedActionType.replace('_', ' ')}</span>
                  ) : (
                    <span className="text-muted-foreground text-sm">Select a video below</span>
                  )}
                </div>
              </div>
              <Button
                variant="default"
                disabled={!purchaseAmount || !selectedActionType || isPending || isConfirming}
                onClick={() => selectedActionType && handlePurchaseAccess(selectedActionType)}
              >
                {isPending || isConfirming ? 'Processing...' : 'Purchase Videos'}
              </Button>
            </div>
          </div>

          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Campaign</TableHead>
                <TableHead>Creator</TableHead>
                <TableHead>Quality</TableHead>
                <TableHead>Price</TableHead>
                <TableHead>Date</TableHead>
                <TableHead>Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoadingSubmissions ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-center p-8 text-muted-foreground">
                    <div className="animate-spin h-8 w-8 border-2 border-primary border-t-transparent rounded-full mx-auto mb-4"></div>
                    <p>Loading available videos...</p>
                  </TableCell>
                </TableRow>
              ) : availableVideos.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-center p-8 text-muted-foreground">
                    <Video className="h-12 w-12 mx-auto mb-4 opacity-50" />
                    <p>No videos available yet.</p>
                    <p className="text-sm">Check back later for new video submissions.</p>
                  </TableCell>
                </TableRow>
              ) : (
                availableVideos.map((video, index) => (
                  <React.Fragment key={index}>
                  <TableRow>
                    <TableCell className="font-medium capitalize">
                      {video.actionType && typeof video.actionType === 'string' ? video.actionType.replace('_', ' ') : 'Unknown'}
                    </TableCell>
                    <TableCell className="font-mono text-sm">
                      {video.creator}
                    </TableCell>
                    <TableCell>{getQualityBadge(video.quality)}</TableCell>
                    <TableCell className="text-success">
                      ${parseFloat(video.price).toFixed(2)}
                    </TableCell>
                    <TableCell className="text-sm">{video.timestamp}</TableCell>
                    <TableCell>
                      <div className="flex gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setSelectedActionType(video.actionType);
                            setPurchaseAmount(video.price);
                          }}
                          disabled={isPending || isConfirming}
                        >
                          <ShoppingCart className="h-3 w-3 mr-1" />
                          Select
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={async () => {
                            if (selectedVideo === video.videoHash) {
                              setSelectedVideo(null);
                            } else {
                              setSelectedVideo(video.videoHash);
                              await loadVideoUrl(video.videoHash);
                            }
                          }}
                        >
                          <Eye className="h-3 w-3 mr-1" />
                          {selectedVideo === video.videoHash ? 'Hide' : 'Preview'}
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                  {selectedVideo === video.videoHash && (
                    <TableRow>
                      <TableCell colSpan={6} className="p-4 bg-muted/5">
                        <div className="space-y-4">
                          <div className="flex items-center justify-between">
                            <h5 className="font-medium">Video Preview</h5>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => setSelectedVideo(null)}
                            >
                              <X className="h-4 w-4" />
                            </Button>
                          </div>
                          {loadingVideos[video.videoHash] ? (
                            <div className="border border-border/30 rounded-lg bg-black h-48 flex items-center justify-center">
                              <div className="text-center">
                                <Video className="h-8 w-8 mx-auto mb-2 text-muted-foreground animate-pulse" />
                                <p className="text-sm text-muted-foreground">Loading video...</p>
                              </div>
                            </div>
                          ) : videoUrls[video.videoHash] ? (
                            <div className="relative border border-border/30 rounded-lg overflow-hidden bg-black max-w-2xl mx-auto">
                              <video
                                ref={(el) => { videoRefs.current[video.videoHash] = el; }}
                                src={videoUrls[video.videoHash]}
                                className="w-full h-48 object-contain"
                                controls
                                preload="metadata"
                                onLoadedMetadata={() => {
                                  const videoEl = videoRefs.current[video.videoHash];
                                  if (videoEl) {
                                    videoEl.currentTime = 1; // Show first frame
                                  }
                                }}
                              />
                              <div className="absolute top-2 left-2 bg-black/70 text-white px-2 py-1 rounded text-xs">
                                Action: {video.actionType}
                              </div>
                            </div>
                          ) : (
                            <div className="border border-border/30 rounded-lg bg-black h-48 flex items-center justify-center">
                              <div className="text-center">
                                <AlertTriangle className="h-8 w-8 mx-auto mb-2 text-warning" />
                                <p className="text-sm text-muted-foreground">Failed to load video</p>
                              </div>
                            </div>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  )}
                </React.Fragment>
              ))
            )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

    </div>
  );
};

export default Companies;
