import React, { useState, useMemo, useCallback } from "react";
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
  Download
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
    
    return filtered.map(action => ({
      name: action.name,
      totalFunded: action.fundingAmount ? `${parseFloat(action.fundingAmount).toLocaleString()}` : "N/A",
      videosAvailable: action.totalVideos,
      tokenPrice: action.price ? `${parseFloat(action.price).toFixed(2)}` : "N/A",
      totalPurchased: "N/A", // Would need additional contract queries
      status: action.totalVideos === 0 ? "no_videos" : 
             action.totalVideos < 3 ? "low_supply" : "active"
    }));
  }, [actionTypes, authenticated, address, isLoadingActionTypes]);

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
    { label: "Active Actions", value: myActionTypes.length.toString(), icon: Video, color: "text-primary" },
    { label: "Total Invested", value: `$${totalInvested.toLocaleString()}`, icon: DollarSign, color: "text-success" },
    { label: "Videos Available", value: availableVideos.length.toString(), icon: ShoppingCart, color: "text-accent" },
    { label: "USDC Balance", value: `$${usdcBalance || '0'}`, icon: Wallet, color: "text-success" }
  ];

  const handleCreateActionType = async () => {
    if (!newActionType || !initialFunding) return;
    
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
                <Label htmlFor="initial-funding">Initial Funding (USDC)</Label>
                <Input
                  id="initial-funding"
                  type="number"
                  placeholder="Minimum 100 USDC"
                  value={initialFunding}
                  onChange={(e) => setInitialFunding(e.target.value)}
                />
              </div>

              <div className="p-4 bg-muted/20 rounded-lg border border-primary/20">
                <div className="text-xs text-muted-foreground space-y-2">
                  <div className="flex justify-between items-center mb-2">
                    <p className="font-medium text-primary">Transaction Steps:</p>
                    <span className="text-xs text-primary">{currentStep === 'approve' ? 'Step 1 of 2' : 'Step 2 of 2'}</span>
                  </div>
                  <div className="flex items-center gap-2 text-xs">
                    <div className={`w-2 h-2 rounded-full ${currentStep === 'approve' ? 'bg-primary' : 'bg-green-500'}`}></div>
                    <span className={currentStep === 'approve' ? 'text-primary' : 'text-green-500'}>Approve USDC spending</span>
                  </div>
                  <div className="flex items-center gap-2 text-xs">
                    <div className={`w-2 h-2 rounded-full ${currentStep === 'create' ? 'bg-primary' : 'bg-muted-foreground'}`}></div>
                    <span className={currentStep === 'create' ? 'text-primary' : 'text-muted-foreground'}>Create action type & add liquidity</span>
                  </div>
                  <div className="mt-2 pt-2 border-t border-border/30">
                    <p className="font-medium text-primary">How it works:</p>
                    <p>• 100 tokens will be minted initially</p>
                    <p>• Your USDC creates the initial liquidity pool</p>
                    <p>• Token price will increase as supply decreases</p>
                  </div>
                </div>
              </div>

              <Button
                onClick={handleCreateActionType}
                disabled={!newActionType || !initialFunding || Number(initialFunding) < 100 || isPending || isConfirming}
                className="w-full"
                variant="glow"
              >
                {isPending || isConfirming 
                  ? (currentStep === 'approve' ? 'Approving USDC...' : 'Creating Action Type...') 
                  : (currentStep === 'approve' ? 'Approve USDC Spending' : 'Create Action Type')
                }
              </Button>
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
                  My Action Types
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
                Manage your active action types and their performance
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4 max-h-96 overflow-y-auto">
                {isLoadingActionTypes ? (
                  <div className="text-center p-8 text-muted-foreground">
                    <div className="animate-spin h-8 w-8 border-2 border-primary border-t-transparent rounded-full mx-auto mb-4"></div>
                    <p>Loading your action types...</p>
                  </div>
                ) : myActionTypes.length === 0 ? (
                  <div className="text-center p-8 text-muted-foreground">
                    <BarChart3 className="h-12 w-12 mx-auto mb-4 opacity-50" />
                    <p>No action types created yet.</p>
                    <p className="text-sm">Create your first action type to get started.</p>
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
                            <span>Total Funded: ${action.totalFunded}</span>
                            <span>Videos Available: {action.videosAvailable}</span>
                            <span>Current Token Price: ${action.tokenPrice || 'N/A'}</span>
                            <span>Total Purchased: ${action.totalPurchased}</span>
                          </div>
                        </div>
                        <div className="flex gap-2">
                          <Button variant="outline" size="sm">
                            <Eye className="h-3 w-3 mr-1" />
                            View
                          </Button>
                          <Button
                            variant="default"
                            size="sm"
                            onClick={() => setSelectedActionType(action.name)}
                          >
                            <ShoppingCart className="h-3 w-3 mr-1" />
                            Buy Access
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
      <Card className="glass card-glow">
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
                <Label htmlFor="purchase-amount">Amount in USDC</Label>
                <Input
                  id="purchase-amount"
                  placeholder="Amount in USDC"
                  value={purchaseAmount}
                  onChange={(e) => setPurchaseAmount(e.target.value)}
                  className="max-w-xs"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="selected-action">Selected Action</Label>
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
                {isPending || isConfirming ? 'Purchasing...' : 'Purchase Video Access'}
              </Button>
            </div>
          </div>

          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Action Type</TableHead>
                <TableHead>Creator</TableHead>
                <TableHead>Quality</TableHead>
                <TableHead>Price</TableHead>
                <TableHead>Timestamp</TableHead>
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
                  <TableRow key={index}>
                    <TableCell className="font-medium capitalize">
                      {video.actionType.replace('_', ' ')}
                    </TableCell>
                    <TableCell className="font-mono text-sm">
                      {video.creator}
                    </TableCell>
                    <TableCell>{getQualityBadge(video.quality)}</TableCell>
                    <TableCell className="text-success">
                      ${parseFloat(video.price).toFixed(2)} USDC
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
                        <Button variant="ghost" size="sm">
                          <Eye className="h-3 w-3 mr-1" />
                          Preview
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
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
