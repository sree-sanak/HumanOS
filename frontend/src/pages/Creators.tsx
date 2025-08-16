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

const Creators = () => {
  const { authenticated } = usePrivy();
  const [selectedActionType, setSelectedActionType] = useState("");
  const [videoFile, setVideoFile] = useState<File | null>(null);

  // Mock data - in real app, this would come from contracts
  const actionTypes = [
    { name: "dancing", reward: "12.5", totalVideos: 47, competition: "medium" },
    { name: "handwaving", reward: "8.2", totalVideos: 23, competition: "low" },
    { name: "jumping", reward: "15.0", totalVideos: 89, competition: "high" },
    { name: "clapping", reward: "6.8", totalVideos: 34, competition: "low" },
  ];

  const userSubmissions = [
    {
      id: 1,
      actionType: "dancing",
      status: "pending",
      submitTime: "2024-01-15 14:30",
      challengeDeadline: "2024-01-16 14:30",
      staked: "10.0",
      reward: "12.5"
    },
    {
      id: 2,
      actionType: "handwaving", 
      status: "approved",
      submitTime: "2024-01-14 09:15",
      challengeDeadline: "2024-01-15 09:15",
      staked: "10.0",
      reward: "8.2"
    },
    {
      id: 3,
      actionType: "jumping",
      status: "challenged",
      submitTime: "2024-01-13 16:45",
      challengeDeadline: "2024-01-14 16:45",
      staked: "10.0",
      reward: "15.0"
    }
  ];

  const stats = [
    { label: "Total Earned", value: "$128.50", icon: DollarSign, color: "text-success" },
    { label: "Videos Submitted", value: "23", icon: Video, color: "text-primary" },
    { label: "Success Rate", value: "87%", icon: TrendingUp, color: "text-accent" },
    { label: "Pending Review", value: "3", icon: Clock, color: "text-warning" }
  ];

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

  const handleSubmitVideo = () => {
    if (!selectedActionType || !videoFile) return;
    // Handle video submission to contract
    console.log("Submitting video for action type:", selectedActionType);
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
        <h1 className="text-3xl font-bold gradient-text">Creator Dashboard</h1>
        <p className="text-muted-foreground">
          Submit videos for requested actions and earn USDC rewards
        </p>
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
                    {actionTypes.map((action) => (
                      <SelectItem key={action.name} value={action.name}>
                        <div className="flex items-center justify-between w-full">
                          <span className="capitalize">{action.name}</span>
                          <Badge variant="outline" className="ml-2">
                            ${action.reward} USDC
                          </Badge>
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="video-upload">Video File</Label>
                <div className="border-2 border-dashed border-border rounded-lg p-6 text-center hover:border-primary/50 transition-colors">
                  <input
                    id="video-upload"
                    type="file"
                    accept="video/*"
                    onChange={handleVideoUpload}
                    className="hidden"
                  />
                  <label 
                    htmlFor="video-upload" 
                    className="cursor-pointer flex flex-col items-center space-y-2"
                  >
                    <Upload className="h-8 w-8 text-muted-foreground" />
                    <div className="text-sm">
                      {videoFile ? (
                        <span className="text-primary">{videoFile.name}</span>
                      ) : (
                        <>
                          <span className="text-muted-foreground">Click to upload video</span>
                          <br />
                          <span className="text-xs text-muted-foreground">MP4, MOV, AVI up to 100MB</span>
                        </>
                      )}
                    </div>
                  </label>
                </div>
              </div>

              <div className="p-4 bg-muted/20 rounded-lg border border-warning/20">
                <div className="flex items-start gap-2">
                  <AlertTriangle className="h-4 w-4 text-warning mt-0.5" />
                  <div className="text-xs text-muted-foreground">
                    <p className="font-medium text-warning mb-1">Stake Required: 10 USDC</p>
                    <p>Your stake will be returned after the 24-hour challenge period if no valid challenges are made.</p>
                  </div>
                </div>
              </div>

              <Button 
                onClick={handleSubmitVideo}
                disabled={!selectedActionType || !videoFile}
                className="w-full"
                variant="glow"
              >
                Submit Video (Stake 10 USDC)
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
                {actionTypes.map((action, index) => (
                  <div key={index} className="p-4 border border-border/30 rounded-lg hover:border-primary/30 transition-colors">
                    <div className="flex items-center justify-between">
                      <div className="flex-1">
                        <div className="flex items-center gap-3 mb-2">
                          <h4 className="font-semibold capitalize">{action.name}</h4>
                          <Badge 
                            variant="outline" 
                            className={
                              action.competition === "high" ? "border-red-500/30 text-red-500" :
                              action.competition === "medium" ? "border-yellow-500/30 text-yellow-500" :
                              "border-green-500/30 text-green-500"
                            }
                          >
                            {action.competition} competition
                          </Badge>
                        </div>
                        <div className="flex items-center gap-4 text-sm text-muted-foreground">
                          <span className="flex items-center gap-1">
                            <DollarSign className="h-3 w-3" />
                            ${action.reward} USDC reward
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
                ))}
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
              {userSubmissions.map((submission) => (
                <TableRow key={submission.id}>
                  <TableCell className="font-medium capitalize">
                    {submission.actionType}
                  </TableCell>
                  <TableCell>{getStatusBadge(submission.status)}</TableCell>
                  <TableCell>{submission.submitTime}</TableCell>
                  <TableCell>{submission.challengeDeadline}</TableCell>
                  <TableCell>${submission.staked} USDC</TableCell>
                  <TableCell className="text-success">${submission.reward} USDC</TableCell>
                  <TableCell>
                    {submission.status === "pending" && (
                      <Button variant="outline" size="sm">
                        Claim Token
                      </Button>
                    )}
                    {submission.status === "approved" && (
                      <Badge variant="outline" className="text-green-500 border-green-500/30">
                        <CheckCircle className="h-3 w-3 mr-1" />
                        Claimed
                      </Badge>
                    )}
                    {submission.status === "challenged" && (
                      <Button variant="destructive" size="sm">
                        View Challenge
                      </Button>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
};

export default Creators;