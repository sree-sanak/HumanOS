import React, { useState } from "react";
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
import { useHumanOS } from "@/hooks/useHumanOS";

const Companies = () => {
  const { authenticated } = usePrivy();
  const [newActionType, setNewActionType] = useState("");
  const [initialFunding, setInitialFunding] = useState("");
  const [purchaseAmount, setPurchaseAmount] = useState("");
  const [selectedActionType, setSelectedActionType] = useState("");
  
  const {
    actionTypes,
    usdcBalance,
    requestNewActionType,
    purchaseVideoAccess,
    isPending,
    isConfirming,
    isConfirmed,
    error
  } = useHumanOS();

  // Transform contract action types for company view
  const myActionTypes = actionTypes.map(action => ({
    name: action.name,
    totalFunded: action.fundingAmount ? `$${parseFloat(action.fundingAmount).toLocaleString()}` : "N/A",
    videosAvailable: action.totalVideos,
    tokenPrice: action.price,
    totalPurchased: "N/A", // Would need additional contract queries
    status: action.totalVideos > 5 ? "active" : action.totalVideos > 0 ? "low_supply" : "paused"
  }));

  const availableVideos = [
    {
      actionType: "dancing",
      videoHash: "QmXx4vB2Kc8Nw9aS7",
      creator: "0x1a2b3c...4d5e6f",
      price: "15.25",
      quality: "verified",
      timestamp: "2025-08-16 10:15"
    },
    {
      actionType: "waving", 
      videoHash: "QmYy8mT5Jq3Pz1R4",
      creator: "0x7g8h9i...0j1k2l",
      price: "12.50",
      quality: "verified",
      timestamp: "2025-08-16 09:42"
    },
    {
      actionType: "product_demo",
      videoHash: "QmZz2pE7Nx6Qy3M9", 
      creator: "0x3m4n5o...6p7q8r",
      price: "28.75",
      quality: "premium",
      timestamp: "2025-08-16 08:33"
    },
    {
      actionType: "greeting",
      videoHash: "QmAa9qL4Bx2Cy8N1",
      creator: "0x9s0t1u...2v3w4x",
      price: "18.00",
      quality: "standard",
      timestamp: "2025-08-16 07:20"
    }
  ];

  // Calculate total invested from actual funding amounts
  const totalInvested = actionTypes.reduce((sum, action) => {
    const funding = parseFloat(action.fundingAmount || '0');
    return sum + funding;
  }, 0);

  const stats = [
    { label: "Active Actions", value: myActionTypes.length.toString(), icon: Video, color: "text-primary" },
    { label: "Total Invested", value: `$${totalInvested.toLocaleString()}`, icon: DollarSign, color: "text-success" },
    { label: "Videos Purchased", value: availableVideos.length.toString(), icon: ShoppingCart, color: "text-accent" },
    { label: "USDC Balance", value: `$${usdcBalance || '0'}`, icon: Wallet, color: "text-success" }
  ];

  const handleCreateActionType = async () => {
    if (!newActionType || !initialFunding) return;
    await requestNewActionType(newActionType, initialFunding);
    if (isConfirmed) {
      setNewActionType("");
      setInitialFunding("");
    }
  };

  const handlePurchaseAccess = async (actionType: string) => {
    if (!purchaseAmount) return;
    const numVideos = 1; // For now, purchasing 1 video worth of access
    await purchaseVideoAccess(actionType, numVideos, purchaseAmount);
    if (isConfirmed) {
      setPurchaseAmount("");
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "active":
        return <Badge variant="outline" className="text-green-500 border-green-500/30">Active</Badge>;
      case "low_supply":
        return <Badge variant="outline" className="text-yellow-500 border-yellow-500/30">Low Supply</Badge>;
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
      <div className="container mx-auto px-6 py-12">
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
    <div className="container mx-auto px-6 py-8 space-y-8">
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
                <div className="text-xs text-muted-foreground space-y-1">
                  <p className="font-medium text-primary">How it works:</p>
                  <p>• 100 tokens will be minted initially</p>
                  <p>• Your USDC creates the initial liquidity pool</p>
                  <p>• Token price will increase as supply decreases</p>
                  <p>• You can purchase video access anytime</p>
                </div>
              </div>

              <Button 
                onClick={handleCreateActionType}
                disabled={!newActionType || !initialFunding || Number(initialFunding) < 100 || isPending || isConfirming}
                className="w-full"
                variant="glow"
              >
                {isPending || isConfirming ? 'Creating...' : 'Create Action Type'}
              </Button>
            </CardContent>
          </Card>
        </div>

        {/* My Action Types */}
        <div className="lg:col-span-2">
          <Card className="glass card-glow">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <BarChart3 className="h-5 w-5" />
                My Action Types
              </CardTitle>
              <CardDescription>
                Manage your active action types and their performance
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {myActionTypes.length === 0 ? (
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
          <div className="mb-4 flex gap-4">
            <Input
              placeholder="Amount in USDC"
              value={purchaseAmount}
              onChange={(e) => setPurchaseAmount(e.target.value)}
              className="max-w-xs"
            />
            <Button 
              variant="default" 
              disabled={!purchaseAmount || isPending || isConfirming}
              onClick={() => selectedActionType && handlePurchaseAccess(selectedActionType)}
            >
              {isPending || isConfirming ? 'Purchasing...' : 'Purchase Video Access'}
            </Button>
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
              {availableVideos.map((video, index) => (
                <TableRow key={index}>
                  <TableCell className="font-medium capitalize">
                    {video.actionType}
                  </TableCell>
                  <TableCell className="font-mono text-sm">
                    {video.creator}
                  </TableCell>
                  <TableCell>{getQualityBadge(video.quality)}</TableCell>
                  <TableCell className="text-success">${video.price} USDC</TableCell>
                  <TableCell>{video.timestamp}</TableCell>
                  <TableCell>
                    <div className="flex gap-2">
                      <Button 
                        variant="outline" 
                        size="sm"
                        onClick={() => {
                          setSelectedActionType(video.actionType);
                          handlePurchaseAccess(video.actionType);
                        }}
                        disabled={isPending || isConfirming}
                      >
                        <ShoppingCart className="h-3 w-3 mr-1" />
                        {isPending || isConfirming ? 'Buying...' : 'Buy'}
                      </Button>
                      <Button variant="ghost" size="sm">
                        <Eye className="h-3 w-3 mr-1" />
                        Preview
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Purchase Analytics */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <Card className="glass card-glow">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <TrendingUp className="h-5 w-5" />
              Purchase Analytics
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div className="flex justify-between items-center">
                <span className="text-sm text-muted-foreground">This Month</span>
                <span className="font-semibold">${(availableVideos.reduce((sum, video) => sum + parseFloat(video.price), 0) * 0.8).toFixed(2)} USDC</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-sm text-muted-foreground">Videos Purchased</span>
                <span className="font-semibold">{availableVideos.length} videos</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-sm text-muted-foreground">Avg. Cost per Video</span>
                <span className="font-semibold">${(availableVideos.reduce((sum, video) => sum + parseFloat(video.price), 0) / availableVideos.length).toFixed(2)}</span>
              </div>
              <Separator />
            </div>
          </CardContent>
        </Card>

        <Card className="glass card-glow">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Download className="h-5 w-5" />
              Recent Downloads
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {availableVideos.slice(0, 3).map((video, index) => (
                <div key={index} className="flex items-center justify-between p-2 border border-border/20 rounded">
                  <div>
                    <p className="font-medium capitalize">{video.actionType}</p>
                    <p className="text-xs text-muted-foreground">{video.videoHash}</p>
                  </div>
                  <Button variant="ghost" size="sm">
                    <Download className="h-3 w-3" />
                  </Button>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default Companies;