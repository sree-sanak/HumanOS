import React, { useState } from "react";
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
  Download
} from "lucide-react";
import { usePrivy } from "@privy-io/react-auth";

const Admin = () => {
  const { authenticated } = usePrivy();
  const [selectedChallenge, setSelectedChallenge] = useState<number | null>(null);

  // Mock data - in real app, this would come from contracts
  const pendingChallenges = [
    {
      submissionId: 15,
      actionType: "dancing",
      submitter: "0x123...456",
      challenger: "0x789...012",
      videoHash: "QmXx...abc123",
      reason: "Motion appears unnatural, potential deepfake",
      submitterStake: "10.0",
      challengerStake: "15.0",
      timestamp: "2024-01-15 14:30",
      evidence: "Video analysis shows inconsistent lighting"
    },
    {
      submissionId: 18,
      actionType: "product_demo", 
      submitter: "0x345...678",
      challenger: "0x901...234",
      videoHash: "QmYy...def456",
      reason: "Product not clearly visible in video",
      submitterStake: "10.0",
      challengerStake: "15.0", 
      timestamp: "2024-01-15 12:15",
      evidence: "Product shown for less than required 5 seconds"
    },
    {
      submissionId: 22,
      actionType: "handwaving",
      submitter: "0x567...890",
      challenger: "0x123...456", 
      videoHash: "QmZz...ghi789",
      reason: "Action not performed as specified",
      submitterStake: "10.0",
      challengerStake: "15.0",
      timestamp: "2024-01-15 09:45",
      evidence: "Wave direction incorrect according to requirements"
    }
  ];

  const protocolStats = [
    { label: "Total Value Locked", value: "$125,000", icon: DollarSign, color: "text-success" },
    { label: "Active Users", value: "1,247", icon: Users, color: "text-primary" },
    { label: "Videos Processed", value: "3,891", icon: Video, color: "text-accent" },
    { label: "Challenges Resolved", value: "127", icon: Gavel, color: "text-warning" }
  ];

  const recentActions = [
    { type: "challenge_resolved", details: "Submission #12 - Challenger was right", timestamp: "2024-01-15 16:30" },
    { type: "token_minted", details: "1 token minted to 0x123...456", timestamp: "2024-01-15 16:15" },
    { type: "action_created", details: "New action type 'testimonial' created", timestamp: "2024-01-15 15:45" },
    { type: "protocol_fee", details: "Protocol fee collected: $50 USDC", timestamp: "2024-01-15 15:30" }
  ];

  const handleResolveChallenge = (submissionId: number, submitterWasRight: boolean) => {
    // Handle challenge resolution via contract
    console.log("Resolving challenge", submissionId, "submitter was right:", submitterWasRight);
  };

  const handlePauseProtocol = () => {
    // Handle protocol pause via contract
    console.log("Pausing protocol");
  };

  const handleWithdrawFees = () => {
    // Handle protocol fee withdrawal via contract
    console.log("Withdrawing protocol fees");
  };

  if (!authenticated) {
    return (
      <div className="container mx-auto px-6 py-12">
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
    <div className="container mx-auto px-6 py-8 space-y-8">
      {/* Header */}
      <div className="space-y-2">
        <h1 className="text-3xl font-bold gradient-text">Protocol Admin</h1>
        <p className="text-muted-foreground">
          Manage challenges, resolve disputes, and monitor protocol health
        </p>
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
            <Button variant="success" onClick={handleWithdrawFees}>
              <Download className="h-4 w-4 mr-2" />
              Withdraw Fees ($2,340)
            </Button>
            <Button variant="outline">
              <TrendingUp className="h-4 w-4 mr-2" />
              View Analytics
            </Button>
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Pending Challenges */}
        <div className="lg:col-span-2">
          <Card className="glass card-glow">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <AlertTriangle className="h-5 w-5" />
                Pending Challenges ({pendingChallenges.length})
              </CardTitle>
              <CardDescription>
                Review and resolve video submission challenges
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {pendingChallenges.map((challenge, index) => (
                  <div 
                    key={index} 
                    className={`p-4 border rounded-lg cursor-pointer transition-colors ${
                      selectedChallenge === challenge.submissionId 
                        ? 'border-primary/50 bg-primary/5' 
                        : 'border-border/30 hover:border-primary/30'
                    }`}
                    onClick={() => setSelectedChallenge(
                      selectedChallenge === challenge.submissionId ? null : challenge.submissionId
                    )}
                  >
                    <div className="flex items-start justify-between mb-3">
                      <div className="flex-1">
                        <div className="flex items-center gap-3 mb-2">
                          <h4 className="font-semibold">Submission #{challenge.submissionId}</h4>
                          <Badge variant="outline" className="text-red-500 border-red-500/30">
                            Challenged
                          </Badge>
                          <span className="text-sm text-muted-foreground capitalize">
                            {challenge.actionType}
                          </span>
                        </div>
                        <p className="text-sm text-muted-foreground mb-2">
                          {challenge.reason}
                        </p>
                        <div className="grid grid-cols-2 gap-4 text-xs text-muted-foreground">
                          <span>Submitter: {challenge.submitter}</span>
                          <span>Challenger: {challenge.challenger}</span>
                          <span>Stakes: ${challenge.submitterStake} / ${challenge.challengerStake}</span>
                          <span>{challenge.timestamp}</span>
                        </div>
                      </div>
                      <Button variant="ghost" size="sm">
                        <Eye className="h-3 w-3" />
                      </Button>
                    </div>

                    {selectedChallenge === challenge.submissionId && (
                      <div className="mt-4 pt-4 border-t border-border/20">
                        <div className="mb-4">
                          <h5 className="font-medium mb-2">Evidence:</h5>
                          <p className="text-sm text-muted-foreground bg-muted/20 p-3 rounded">
                            {challenge.evidence}
                          </p>
                        </div>
                        <div className="mb-4">
                          <h5 className="font-medium mb-2">Video Hash:</h5>
                          <code className="text-xs bg-muted/20 p-2 rounded block">
                            {challenge.videoHash}
                          </code>
                        </div>
                        <div className="flex gap-2">
                          <Button 
                            variant="success" 
                            size="sm"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleResolveChallenge(challenge.submissionId, true);
                            }}
                          >
                            <CheckCircle className="h-3 w-3 mr-1" />
                            Submitter Right
                          </Button>
                          <Button 
                            variant="destructive" 
                            size="sm"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleResolveChallenge(challenge.submissionId, false);
                            }}
                          >
                            <X className="h-3 w-3 mr-1" />
                            Challenger Right
                          </Button>
                          <Button variant="outline" size="sm">
                            <Eye className="h-3 w-3 mr-1" />
                            Review Video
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
                        action.type === 'challenge_resolved' ? 'bg-success' :
                        action.type === 'token_minted' ? 'bg-primary' :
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
                <span className="text-sm text-muted-foreground">Challenge Success Rate</span>
                <span className="font-semibold text-success">12%</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-sm text-muted-foreground">Average Resolution Time</span>
                <span className="font-semibold">2.3 hours</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-sm text-muted-foreground">Protocol Uptime</span>
                <span className="font-semibold text-success">99.9%</span>
              </div>
              <Separator />
              <div className="flex justify-between items-center">
                <span className="text-sm text-muted-foreground">Active Action Types</span>
                <span className="font-semibold">18</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-sm text-muted-foreground">Total Liquidity</span>
                <span className="font-semibold">$125,000 USDC</span>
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
                <span className="text-sm text-muted-foreground">Protocol Fees (24h)</span>
                <span className="font-semibold text-success">$234.50</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-sm text-muted-foreground">Transaction Volume</span>
                <span className="font-semibold">$12,400</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-sm text-muted-foreground">Fee Rate</span>
                <span className="font-semibold">10%</span>
              </div>
              <Separator />
              <div className="flex justify-between items-center">
                <span className="text-sm text-muted-foreground">Total Revenue</span>
                <span className="font-semibold text-success">$8,750</span>
              </div>
              <Button variant="outline" className="w-full">
                <Download className="h-4 w-4 mr-2" />
                Export Report
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default Admin;