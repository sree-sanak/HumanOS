import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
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
  Play
} from "lucide-react";
import { usePrivy } from "@privy-io/react-auth";
import { useHumanOS } from "@/hooks/useHumanOS";
import { VideoUpload } from "@/components/VideoUpload";

const Creators = () => {
  const { authenticated } = usePrivy();
  const [selectedActionType, setSelectedActionType] = useState("");
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [videoHash, setVideoHash] = useState("");
  
  const {
    actionTypes,
    usdcBalance,
    userSubmissions,
    submitVideo,
    claimToken,
    challengeSubmission,
    isPending,
    isConfirming,
    isConfirmed,
    error
  } = useHumanOS();


  // Calculate stats from real data
  const calculateStats = () => {
    const totalSubmissions = userSubmissions.length;
    const approvedSubmissions = userSubmissions.filter(s => s.tokenMinted).length;
    const pendingSubmissions = userSubmissions.filter(s => !s.challenged && !s.tokenMinted && Date.now() / 1000 < s.challengeDeadline).length;
    const successRate = totalSubmissions > 0 ? Math.round((approvedSubmissions / totalSubmissions) * 100) : 0;
    
    // Calculate total earned (1 token per approved submission, roughly equivalent to token price)
    const totalEarned = approvedSubmissions > 0 ? (approvedSubmissions * 10).toFixed(2) : "0.00"; // Rough estimate
    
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
        return <Badge variant="outline" className="text-yellow-500 border-yellow-500/30">Pending</Badge>;
      case "approved":
        return <Badge variant="outline" className="text-green-500 border-green-500/30">Approved</Badge>;
      case "challenged":
        return <Badge variant="outline" className="text-red-500 border-red-500/30">Challenged</Badge>;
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

  const handleSubmitVideo = async () => {
    if (!selectedActionType || !videoFile || !videoHash) return;
    await submitVideo(selectedActionType, videoHash);
    // Clear form on success
    if (isConfirmed) {
      setSelectedActionType("");
      setVideoFile(null);
      setVideoHash("");
    }
  };

  if (!authenticated) {
    return (
      <div className="container mx-auto px-6 py-12">
        <div className="max-w-md mx-auto text-center space-y-6">
          <div className="p-8 glass rounded-lg">
            <Wallet className="h-12 w-12 mx-auto mb-4 text-primary" />
            <h2 className="text-2xl font-bold mb-2">Connect Your Wallet</h2>
            <p className="text-muted-foreground mb-4">
              Please connect your wallet to start earning USDC by creating videos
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
            <h1 className="text-3xl font-bold gradient-text">Creator Dashboard</h1>
            <p className="text-muted-foreground">
              Submit videos for requested actions and earn USDC rewards
            </p>
          </div>
          <div className="text-right">
            <p className="text-sm text-muted-foreground">USDC Balance</p>
            <p className="text-2xl font-bold text-success">${usdcBalance}</p>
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
                Submit a video for verification and earn tokens
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="action-type">Action Type</Label>
                <Select value={selectedActionType} onValueChange={setSelectedActionType}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select action type" />
                  </SelectTrigger>
                  <SelectContent>
                    {actionTypes.map((action) => {
                      const rewardEstimate = parseFloat(action.price) > 0 ? parseFloat(action.price).toFixed(2) : "10.00";
                      return (
                        <SelectItem key={action.name} value={action.name}>
                          <div className="flex items-center justify-between w-full">
                            <span className="capitalize">{action.name.replace('_', ' ')}</span>
                            <Badge variant="outline" className="ml-2">
                              ~${rewardEstimate} USDC
                            </Badge>
                          </div>
                        </SelectItem>
                      );
                    })}
                  </SelectContent>
                </Select>
              </div>

              {selectedActionType && (
                <VideoUpload
                  actionType={selectedActionType}
                  onVideoUploaded={(hash) => setVideoHash(hash)}
                />
              )}

              <Button 
                onClick={handleSubmitVideo}
                disabled={!selectedActionType || !videoHash || isPending || isConfirming}
                className="w-full"
                variant="glow"
              >
                {isPending || isConfirming ? 'Submitting...' : 'Submit Video (Stake 10 USDC)'}
              </Button>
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
              <div className="space-y-4">
                {actionTypes.length === 0 ? (
                  <div className="text-center p-8 text-muted-foreground">
                    <Video className="h-12 w-12 mx-auto mb-4 opacity-50" />
                    <p>No action types available yet.</p>
                    <p className="text-sm">Check back after the system has been deployed and seeded.</p>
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
                                ~${rewardEstimate} USDC reward
                              </span>
                              <span className="flex items-center gap-1">
                                <Video className="h-3 w-3" />
                                {action.totalVideos} videos submitted
                              </span>
                            </div>
                          </div>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setSelectedActionType(action.name)}
                          >
                            Select
                          </Button>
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
                <TableHead>Action Type</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Submit Time</TableHead>
                <TableHead>Challenge Deadline</TableHead>
                <TableHead>Staked</TableHead>
                <TableHead>Potential Reward</TableHead>
                <TableHead>Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {userSubmissions.map((submission) => {
                const canClaim = !submission.challenged && 
                               !submission.tokenMinted && 
                               Date.now() / 1000 >= submission.challengeDeadline;
                const status = submission.tokenMinted ? "approved" : 
                              submission.challenged ? "challenged" : "pending";
                
                return (
                  <TableRow key={submission.id}>
                    <TableCell className="font-medium capitalize">
                      {submission.actionType}
                    </TableCell>
                    <TableCell>{getStatusBadge(status)}</TableCell>
                    <TableCell>{new Date(submission.challengeDeadline * 1000 - 24 * 60 * 60 * 1000).toLocaleString()}</TableCell>
                    <TableCell>{new Date(submission.challengeDeadline * 1000).toLocaleString()}</TableCell>
                    <TableCell>${submission.stakeAmount} USDC</TableCell>
                    <TableCell className="text-success">1 Token</TableCell>
                    <TableCell>
                      {canClaim && (
                        <Button 
                          variant="outline" 
                          size="sm"
                          onClick={() => claimToken(submission.id)}
                          disabled={isPending || isConfirming}
                        >
                          {isPending || isConfirming ? 'Claiming...' : 'Claim Token'}
                        </Button>
                      )}
                      {submission.tokenMinted && (
                        <Badge variant="outline" className="text-green-500 border-green-500/30">
                          <CheckCircle className="h-3 w-3 mr-1" />
                          Claimed
                        </Badge>
                      )}
                      {submission.challenged && (
                        <Button variant="destructive" size="sm">
                          View Challenge
                        </Button>
                      )}
                      {!canClaim && !submission.tokenMinted && !submission.challenged && (
                        <Badge variant="outline" className="text-yellow-500 border-yellow-500/30">
                          <Clock className="h-3 w-3 mr-1" />
                          Waiting
                        </Badge>
                      )}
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