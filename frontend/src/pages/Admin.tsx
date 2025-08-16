import React, { useState, useEffect } from "react";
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
import { useHumanOS } from "@/hooks/useHumanOS";
import { formatUnits } from "viem";
const Admin = () => {
  const { authenticated } = usePrivy();
  const [selectedChallenge, setSelectedChallenge] = useState<number | null>(null);
  const [protocolFees, setProtocolFees] = useState("0");

  const {
    allSubmissions,
    actionTypes,
    usdcBalance,
    resolveChallenge,
    withdrawProtocolFees,
    isPending,
    isConfirming
  } = useHumanOS();

  // Get pending challenges from contract data
  const pendingChallenges = allSubmissions
    .filter(submission => submission.challenged && !submission.resolved)
    .map(submission => ({
      submissionId: submission.id,
      actionType: submission.actionType,
      submitter: `${submission.submitter.slice(0, 6)}...${submission.submitter.slice(-4)}`,
      challenger: submission.challenger ? `${submission.challenger.slice(0, 6)}...${submission.challenger.slice(-4)}` : 'N/A',
      videoHash: submission.videoHash,
      reason: "Challenge submitted", // This would need to be stored in contract for more detail
      submitterStake: submission.stakeAmount,
      challengerStake: submission.challengerStake,
      timestamp: new Date(submission.challengeDeadline * 1000).toLocaleString(),
      evidence: "Evidence would be stored off-chain or in additional contract storage"
    }));

  // Calculate protocol stats from real data
  const totalVideos = allSubmissions.length;
  const challengedVideos = allSubmissions.filter(s => s.challenged).length;
  const resolvedChallenges = allSubmissions.filter(s => s.challenged && s.resolved).length;
  const uniqueUsers = new Set(allSubmissions.map(s => s.submitter)).size;

  // Calculate total value locked from action types funding amounts
  const totalValueLocked = actionTypes.reduce((total, actionType) => {
    return total + parseFloat(actionType.fundingAmount || '0');
  }, 0);

  const protocolStats = [
    { label: "Revenue", value: `$${totalValueLocked.toLocaleString()}`, icon: DollarSign, color: "text-success" },
    { label: "Active Users", value: uniqueUsers.toString(), icon: Users, color: "text-primary" },
    { label: "Videos Processed", value: totalVideos.toString(), icon: Video, color: "text-accent" },
    { label: "Challenges Resolved", value: resolvedChallenges.toString(), icon: Gavel, color: "text-warning" }
  ];

  // Generate recent actions from submissions data
  const recentActions = allSubmissions
    .slice(-4) // Get last 4 submissions
    .reverse()
    .map(submission => {
      if (submission.tokenMinted) {
        return {
          type: "token_minted",
          details: `Token minted for submission #${submission.id}`,
          timestamp: new Date().toLocaleString() // Would use actual timestamp from events
        };
      } else if (submission.challenged && submission.resolved) {
        return {
          type: "challenge_resolved",
          details: `Challenge resolved for submission #${submission.id}`,
          timestamp: new Date().toLocaleString()
        };
      } else if (submission.challenged) {
        return {
          type: "challenge_submitted",
          details: `Submission #${submission.id} challenged`,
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

  const handleResolveChallenge = async (submissionId: number, submitterWasRight: boolean) => {
    await resolveChallenge(submissionId, submitterWasRight);
  };

  const handlePauseProtocol = () => {
    // TODO: Implement protocol pause functionality in contract
    console.log("Pausing protocol");
  };

  const handleWithdrawFees = async () => {
    await withdrawProtocolFees();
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
            <Button
              variant="success"
              onClick={handleWithdrawFees}
              disabled={isPending || isConfirming}
            >
              <Download className="h-4 w-4 mr-2" />
              {isPending || isConfirming ? 'Processing...' : 'Withdraw Fees'}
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
                            disabled={isPending || isConfirming}
                            onClick={(e) => {
                              e.stopPropagation();
                              handleResolveChallenge(challenge.submissionId, true);
                            }}
                          >
                            <CheckCircle className="h-3 w-3 mr-1" />
                            {isPending || isConfirming ? 'Processing...' : 'Submitter Right'}
                          </Button>
                          <Button
                            variant="destructive"
                            size="sm"
                            disabled={isPending || isConfirming}
                            onClick={(e) => {
                              e.stopPropagation();
                              handleResolveChallenge(challenge.submissionId, false);
                            }}
                          >
                            <X className="h-3 w-3 mr-1" />
                            {isPending || isConfirming ? 'Processing...' : 'Challenger Right'}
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
                <span className="font-semibold text-success">
                  {challengedVideos > 0 ? `${Math.round((resolvedChallenges / challengedVideos) * 100)}%` : '0%'}
                </span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-sm text-muted-foreground">Pending Challenges</span>
                <span className="font-semibold">{pendingChallenges.length}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-sm text-muted-foreground">Total Challenges</span>
                <span className="font-semibold">{challengedVideos}</span>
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
