import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { 
  Shield, 
  AlertTriangle, 
  TrendingUp, 
  DollarSign, 
  Play, 
  Pause, 
  Download,
  Users,
  Building2,
  Video
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";

// Mock data
const challengedSubmissions = [
  {
    id: "SUB-002",
    actionType: "Jumping Jack",
    submitter: "0x1234...5678",
    challenger: "0xabcd...ef01",
    timeLeft: "1h 23m",
    videoUrl: "#",
    stake: "25 USDC"
  },
  {
    id: "SUB-005", 
    actionType: "High Five",
    submitter: "0x9876...5432",
    challenger: "0x1111...2222",
    timeLeft: "45m",
    videoUrl: "#",
    stake: "25 USDC"
  }
];

const protocolStats = {
  totalFees: "1,245.50 USDC",
  activeActionTypes: 12,
  totalSubmissions: 847,
  pendingChallenges: 2,
  protocolTVL: "15,680 USDC"
};

const Admin = () => {
  const [isPaused, setIsPaused] = useState(false);
  const { toast } = useToast();

  const handleResolveChallenge = (submissionId: string, winner: 'submitter' | 'challenger') => {
    toast({
      title: "Challenge resolved",
      description: `${winner === 'submitter' ? 'Submitter' : 'Challenger'} approved for ${submissionId}`,
    });
  };

  const handlePauseProtocol = () => {
    setIsPaused(!isPaused);
    toast({
      title: isPaused ? "Protocol resumed" : "Protocol paused",
      description: isPaused 
        ? "All functions are now active" 
        : "New submissions and challenges are paused",
      variant: isPaused ? "default" : "destructive",
    });
  };

  const handleWithdrawFees = () => {
    toast({
      title: "Fees withdrawn",
      description: `${protocolStats.totalFees} transferred to treasury`,
    });
  };

  return (
    <div className="container mx-auto px-6 py-8 space-y-8">
      {/* Header */}
      <div className="text-center space-y-4">
        <h1 className="text-4xl font-bold gradient-text">Protocol Admin</h1>
        <p className="text-muted-foreground text-lg">
          Manage challenges, monitor statistics, and control protocol functions
        </p>
      </div>

      {/* Protocol Status */}
      <Card className="glass card-glow">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Shield className="h-5 w-5" />
            Protocol Status
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className={`w-3 h-3 rounded-full ${isPaused ? 'bg-destructive' : 'bg-success'} animate-pulse`} />
              <span className="font-medium">
                Protocol is {isPaused ? 'PAUSED' : 'ACTIVE'}
              </span>
            </div>
            <div className="flex gap-2">
              <Button
                variant={isPaused ? "success" : "destructive"}
                size="sm"
                onClick={handlePauseProtocol}
              >
                {isPaused ? <Play className="h-4 w-4 mr-2" /> : <Pause className="h-4 w-4 mr-2" />}
                {isPaused ? 'Resume' : 'Pause'} Protocol
              </Button>
              <Button variant="warning" size="sm" onClick={handleWithdrawFees}>
                <Download className="h-4 w-4 mr-2" />
                Withdraw Fees
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="grid lg:grid-cols-3 gap-8">
        {/* Challenge Resolution */}
        <div className="lg:col-span-2 space-y-6">
          <Card className="glass card-glow">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <AlertTriangle className="h-5 w-5" />
                Challenge Resolution
              </CardTitle>
              <CardDescription>
                Review and resolve disputed video submissions
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {challengedSubmissions.map((challenge) => (
                <div key={challenge.id} className="glass p-4 rounded-lg space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="font-semibold">{challenge.actionType}</h3>
                      <p className="text-sm text-muted-foreground">ID: {challenge.id}</p>
                    </div>
                    <Badge variant="destructive">Challenged</Badge>
                  </div>

                  <div className="grid grid-cols-2 gap-4 text-sm">
                    <div>
                      <span className="text-muted-foreground">Submitter:</span>
                      <p className="font-mono">{challenge.submitter}</p>
                    </div>
                    <div>
                      <span className="text-muted-foreground">Challenger:</span>
                      <p className="font-mono">{challenge.challenger}</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 text-warning">
                    <AlertTriangle className="h-4 w-4" />
                    <span className="text-sm">Resolution due in {challenge.timeLeft}</span>
                  </div>

                  <div className="glass p-3 rounded-lg">
                    <div className="flex items-center gap-2 mb-2">
                      <Video className="h-4 w-4" />
                      <span className="text-sm font-medium">Video Preview</span>
                    </div>
                    <div className="bg-muted rounded-lg h-32 flex items-center justify-center">
                      <Play className="h-8 w-8 text-muted-foreground" />
                    </div>
                  </div>

                  <div className="flex gap-2">
                    <Button 
                      variant="success" 
                      size="sm" 
                      className="flex-1"
                      onClick={() => handleResolveChallenge(challenge.id, 'submitter')}
                    >
                      Approve Submitter
                    </Button>
                    <Button 
                      variant="destructive" 
                      size="sm" 
                      className="flex-1"
                      onClick={() => handleResolveChallenge(challenge.id, 'challenger')}
                    >
                      Approve Challenger
                    </Button>
                  </div>
                </div>
              ))}

              {challengedSubmissions.length === 0 && (
                <div className="text-center py-8 text-muted-foreground">
                  <AlertTriangle className="mx-auto h-12 w-12 mb-4" />
                  <p>No pending challenges to resolve</p>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Statistics & Controls */}
        <div className="space-y-6">
          {/* Protocol Statistics */}
          <Card className="glass card-glow">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <TrendingUp className="h-5 w-5" />
                Protocol Statistics
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-3">
                <div className="flex justify-between items-center">
                  <span className="text-sm text-muted-foreground">Total TVL</span>
                  <span className="font-bold text-primary">{protocolStats.protocolTVL}</span>
                </div>
                <Separator />
                <div className="flex justify-between items-center">
                  <span className="text-sm text-muted-foreground">Fees Collected</span>
                  <span className="font-bold text-success">{protocolStats.totalFees}</span>
                </div>
                <Separator />
                <div className="flex justify-between items-center">
                  <span className="text-sm text-muted-foreground">Active Actions</span>
                  <span className="font-bold">{protocolStats.activeActionTypes}</span>
                </div>
                <Separator />
                <div className="flex justify-between items-center">
                  <span className="text-sm text-muted-foreground">Total Submissions</span>
                  <span className="font-bold">{protocolStats.totalSubmissions}</span>
                </div>
                <Separator />
                <div className="flex justify-between items-center">
                  <span className="text-sm text-muted-foreground">Pending Challenges</span>
                  <Badge variant="destructive">{protocolStats.pendingChallenges}</Badge>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Quick Stats Cards */}
          <div className="grid grid-cols-2 gap-4">
            <Card className="glass p-4 hover-lift">
              <div className="flex items-center gap-2">
                <Users className="h-4 w-4 text-primary" />
                <div>
                  <p className="text-sm text-muted-foreground">Creators</p>
                  <p className="text-lg font-bold">234</p>
                </div>
              </div>
            </Card>
            
            <Card className="glass p-4 hover-lift">
              <div className="flex items-center gap-2">
                <Building2 className="h-4 w-4 text-secondary" />
                <div>
                  <p className="text-sm text-muted-foreground">Companies</p>
                  <p className="text-lg font-bold">18</p>
                </div>
              </div>
            </Card>
          </div>

          {/* Emergency Controls */}
          <Card className="glass card-glow border-destructive/20">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-destructive">
                <AlertTriangle className="h-5 w-5" />
                Emergency Controls
              </CardTitle>
              <CardDescription>
                Use with extreme caution
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              <Button variant="destructive" size="sm" className="w-full">
                Emergency Stop
              </Button>
              <Button variant="outline" size="sm" className="w-full">
                Force Resolution
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
};

export default Admin;