import React, { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Separator } from "@/components/ui/separator";
import { 
  Upload, 
  Camera, 
  TrendingUp, 
  Wallet, 
  Clock, 
  AlertTriangle,
  CheckCircle,
  Video,
  DollarSign,
  Users,
  Play,
  X
} from "lucide-react";
import { usePrivy } from "@privy-io/react-auth";
import { useHumanOS } from "@/hooks/useHumanOS";
import { VideoUpload } from "@/components/VideoUpload";
const Creators = () => {
  const { authenticated } = usePrivy();
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [videoHash, setVideoHash] = useState("");
  const [detectedActionType, setDetectedActionType] = useState("");
  
  const {
    actionTypes,
    usdcBalance,
    userSubmissions,
    userTokenBalances,
    pendingWithdraw,
    getTokenPrice,
    approveUSDCForVideo,
    submitVideo,
    claimToken,
    challengeSubmission,
    sellTokensForActionType,
    loadUserSubmissions,
    loadActionTypes,
    loadUserTokenBalances,
    isPending,
    isConfirming,
    isConfirmed,
    error
  } = useHumanOS();


  // Calculate stats from real data
  const calculateStats = () => {
    const totalSubmissions = userSubmissions.length;
    const approvedSubmissions = userSubmissions.filter(s => s.approved && s.processed).length;
    const pendingSubmissions = userSubmissions.filter(s => !s.processed).length;
    const successRate = totalSubmissions > 0 ? Math.round((approvedSubmissions / totalSubmissions) * 100) : 0;
    
    // Calculate total earned based on actual token balances and current market prices
    const calculateTotalEarned = () => {
      let totalValue = 0;
      
      // For each action type, multiply the user's token balance by the current token price
      actionTypes.forEach(actionType => {
        const balance = parseFloat(userTokenBalances[actionType.name] || '0');
        const price = parseFloat(actionType.price || '0');
        
        if (balance > 0 && price > 0) {
          totalValue += balance * price;
        }
      });
      
      return totalValue.toFixed(2);
    };
    
    const totalEarned = calculateTotalEarned();
    
    return [
      { label: "Total Earned", value: `$${totalEarned}`, icon: DollarSign, color: "text-success" },
      { label: "Videos Submitted", value: totalSubmissions.toString(), icon: Video, color: "text-primary" },
      { label: "Success Rate", value: `${successRate}%`, icon: TrendingUp, color: "text-accent" },
      { label: "Pending Review", value: pendingSubmissions.toString(), icon: Clock, color: "text-warning" }
    ];
  };

  const stats = calculateStats();

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "pending":
        return <Badge variant="outline" className="text-yellow-500 border-yellow-500/30">Under Review</Badge>;
      case "approved":
        return <Badge variant="outline" className="text-green-500 border-green-500/30">Approved</Badge>;
      case "denied":
        return <Badge variant="outline" className="text-red-500 border-red-500/30">Denied</Badge>;
      default:
        return <Badge variant="outline">Unknown</Badge>;
    }
  };

  const handleVideoUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      setVideoFile(file);
    }
  };

  const handleVideoUploaded = (hash: string, detectedAction?: string) => {
    setVideoHash(hash);
    if (detectedAction) {
      setDetectedActionType(detectedAction);
    }
  };

  // Reset form when transaction is confirmed
  const handleVideoSubmissionComplete = () => {
    setDetectedActionType("");
    setVideoFile(null);
    setVideoHash("");
    // Refresh all relevant data after successful submission
    loadUserSubmissions();
    loadActionTypes(); 
    loadUserTokenBalances();
  };

  const handleSubmitVideo = async () => {
    if (!detectedActionType || !videoHash) return;
    await submitVideo(detectedActionType, videoHash);
  };

  // Note: Reset logic is handled by VideoUpload component
  // to avoid conflicts with multi-step transaction flow

  if (!authenticated) {
    return (
      <div className="container mx-auto px-6 pt-24 pb-12">
        <div className="max-w-md mx-auto text-center space-y-6">
          <div className="p-8 glass rounded-lg">
            <Wallet className="h-12 w-12 mx-auto mb-4 text-primary" />
            <h2 className="text-2xl font-bold mb-2">Connect Your Account</h2>
            <p className="text-muted-foreground mb-4">
              Please connect your account to start earning money by creating videos
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="container mx-auto px-6 pt-24 pb-8 space-y-8">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="space-y-2">
          <div>
            <h1 className="text-3xl font-bold gradient-text">Creator Dashboard</h1>
            <p className="text-muted-foreground">
              Submit videos for requested actions and earn cash rewards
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
        {/* Submit New Video */}
        <div className="lg:col-span-1">
          <Card className="glass card-glow">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Camera className="h-5 w-5" />
                Submit Video
              </CardTitle>
              <CardDescription>
                Upload your action video and submit for verification to earn money
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <VideoUpload
                availableActions={actionTypes}
                onVideoUploaded={handleVideoUploaded}
                approveUSDCForVideo={approveUSDCForVideo}
                submitVideo={submitVideo}
                isPending={isPending}
                isConfirmed={isConfirmed}
                isSubmitting={isPending || isConfirming}
                onSubmissionComplete={handleVideoSubmissionComplete}
              />
            </CardContent>
          </Card>
        </div>

        {/* Available Actions & Opportunities */}
        <div className="lg:col-span-2">
          <Card className="glass card-glow">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <TrendingUp className="h-5 w-5" />
                Available Opportunities
              </CardTitle>
              <CardDescription>
                Choose from action types with the best rewards
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4 max-h-96 overflow-y-auto">
                {actionTypes.length === 0 ? (
                  <div className="text-center p-8 text-muted-foreground">
                    <Video className="h-12 w-12 mx-auto mb-4 opacity-50" />
                    <p>No campaigns available yet.</p>
                    <p className="text-sm">Check back later for new video opportunities.</p>
                  </div>
                ) : (
                  actionTypes.map((action, index) => {
                    const getCompetitionLevel = (totalVideos: number) => {
                      if (totalVideos >= 10) return { level: "high", color: "border-red-500/30 text-red-500" };
                      if (totalVideos >= 5) return { level: "medium", color: "border-yellow-500/30 text-yellow-500" };
                      return { level: "low", color: "border-green-500/30 text-green-500" };
                    };

                    const competition = getCompetitionLevel(action.totalVideos);
                    const rewardEstimate = parseFloat(action.price) > 0 ? parseFloat(action.price).toFixed(2) : "10.00";

                    return (
                      <div key={index} className="p-4 border border-border/30 rounded-lg hover:border-primary/30 transition-colors">
                        <div className="flex items-center justify-between">
                          <div className="flex-1">
                            <div className="flex items-center gap-3 mb-2">
                              <h4 className="font-semibold capitalize">{action.name.replace('_', ' ')}</h4>
                              <Badge 
                                variant="outline" 
                                className={competition.color}
                              >
                                {competition.level} competition
                              </Badge>
                            </div>
                            <div className="flex items-center gap-4 text-sm text-muted-foreground">
                              <span className="flex items-center gap-1">
                                <DollarSign className="h-3 w-3" />
                                ~${rewardEstimate} reward
                              </span>
                              <span className="flex items-center gap-1">
                                <Video className="h-3 w-3" />
                                {action.totalVideos} videos submitted
                              </span>
                            </div>
                          </div>
                          <Badge variant="outline" className="text-primary">
                            AI Detectable
                          </Badge>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* My Submissions */}
      <Card className="glass card-glow">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Play className="h-5 w-5" />
            My Submissions
          </CardTitle>
          <CardDescription>
            Track your video submissions and their status
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Campaign</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Submit Time</TableHead>
                <TableHead>Approval Deadline</TableHead>
                <TableHead>Deposit</TableHead>
                <TableHead>Token Balance</TableHead>
                <TableHead>Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {userSubmissions.map((submission) => {
                const canClaim = !submission.processed && 
                               Date.now() / 1000 >= submission.submissionTime + 24 * 60 * 60; // 24 hours after submission
                const status = submission.processed 
                  ? (submission.approved ? "approved" : "denied")
                  : "pending";
                
                return (
                  <TableRow key={submission.id}>
                    <TableCell className="font-medium capitalize">
                      {submission.actionType}
                    </TableCell>
                    <TableCell>{getStatusBadge(status)}</TableCell>
                    <TableCell>
                      {submission.submissionTime > 0 
                        ? new Date(submission.submissionTime * 1000).toLocaleString() 
                        : 'Invalid Date'}
                    </TableCell>
                    <TableCell>
                      {submission.submissionTime > 0 
                        ? new Date((submission.submissionTime + 24 * 60 * 60) * 1000).toLocaleString() 
                        : 'Invalid Date'}
                    </TableCell>
                    <TableCell>
                      ${parseFloat(submission.stakeAmount || '0').toFixed(2)} USDC
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-col">
                        <span className="font-medium">
                          {parseFloat(userTokenBalances[submission.actionType] || '0').toFixed(2)} tokens
                        </span>
                        <span className="text-sm text-muted-foreground">
                          ≈ ${(parseFloat(userTokenBalances[submission.actionType] || '0') * 
                               parseFloat(actionTypes.find(a => a.name === submission.actionType)?.price || '0')).toFixed(2)}
                        </span>
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex gap-2 flex-wrap">
                        {/* Withdraw Tokens Button */}
                        {submission.processed && submission.approved && parseFloat(userTokenBalances[submission.actionType] || '0') > 0 && (
                          <Button 
                            variant="outline" 
                            size="sm"
                            onClick={() => sellTokensForActionType(submission.actionType)}
                            disabled={isPending || isConfirming}
                            className="text-success border-success/30 hover:bg-success/10"
                          >
                            <DollarSign className="h-3 w-3 mr-1" />
                            {isPending || isConfirming 
                              ? 'Processing...' 
                              : pendingWithdraw && pendingWithdraw.actionType === submission.actionType
                                ? 'Complete Swap' 
                                : 'Withdraw'
                            }
                          </Button>
                        )}
                        
                        {/* Claim Auto-Approval Button */}
                        {canClaim && (
                          <Button 
                            variant="outline" 
                            size="sm"
                            onClick={() => claimToken(submission.id)}
                            disabled={isPending || isConfirming}
                          >
                            {isPending || isConfirming ? 'Processing...' : 'Claim Auto-Approval'}
                          </Button>
                        )}
                        
                        {/* Status Badges */}
                        {submission.processed && submission.approved && (
                          <Badge variant="outline" className="text-green-500 border-green-500/30">
                            <CheckCircle className="h-3 w-3 mr-1" />
                            Paid
                          </Badge>
                        )}
                        {submission.processed && !submission.approved && (
                          <Badge variant="outline" className="text-red-500 border-red-500/30">
                            <X className="h-3 w-3 mr-1" />
                            Denied
                          </Badge>
                        )}
                        {!canClaim && !submission.processed && (
                          <Badge variant="outline" className="text-yellow-500 border-yellow-500/30">
                            <Clock className="h-3 w-3 mr-1" />
                            Under Review
                          </Badge>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
};

export default Creators;