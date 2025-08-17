import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  AlertTriangle,
  Eye,
  Clock,
  Shield,
  DollarSign,
  Video,
  User,
  Search,
  Filter,
  Flag,
  CheckCircle,
  X,
  Zap,
  Brain,
  Timer,
  Vote,
  Users
} from "lucide-react";
import { usePrivy } from "@privy-io/react-auth";
import { useHumanOS, type Submission } from "@/hooks/useHumanOS";
const Challenges = () => {
  const { authenticated } = usePrivy();
  const {
    allSubmissions,
    challengeSubmission,
    isPending,
    isConfirming
  } = useHumanOS();

  const [selectedSubmission, setSelectedSubmission] = useState<number | null>(null);
  const [challengeReason, setChallengeReason] = useState("");
  const [filterStatus, setFilterStatus] = useState("all");
  const [searchTerm, setSearchTerm] = useState("");
  const [showChallengeDialog, setShowChallengeDialog] = useState(false);
  const [showUMAChallengeDialog, setShowUMAChallengeDialog] = useState(false);
  const [showUMAAssertDialog, setShowUMAAssertDialog] = useState(false);

  // Filter submissions based on status and search term
  const filteredSubmissions = allSubmissions.filter(submission => {
    const matchesSearch = searchTerm === "" || 
      submission.actionType.toLowerCase().includes(searchTerm.toLowerCase()) ||
      submission.submitter.toLowerCase().includes(searchTerm.toLowerCase()) ||
      submission.id.toString().includes(searchTerm);

    const matchesFilter = filterStatus === "all" ||
      (filterStatus === "challengeable" && !submission.challenged && !submission.tokenMinted) ||
      (filterStatus === "challenged" && submission.challenged && !submission.resolved) ||
      (filterStatus === "resolved" && submission.challenged && submission.resolved) ||
      (filterStatus === "completed" && submission.tokenMinted) ||
      (filterStatus === "uma_pending" && submission.umaAsserted && !submission.umaResolved) ||
      (filterStatus === "uma_resolved" && submission.umaResolved);

    return matchesSearch && matchesFilter;
  });

  const handleChallenge = async () => {
    if (selectedSubmission === null) return;
    
    await challengeSubmission(selectedSubmission);
    setShowChallengeDialog(false);
    setChallengeReason("");
    setSelectedSubmission(null);
  };

  const getSubmissionStatus = (submission: Submission) => {
    if (submission.umaResolved) {
      return submission.tokenMinted 
        ? { label: "UMA Verified ✓", color: "bg-green-500", icon: <Brain className="h-3 w-3" /> }
        : { label: "UMA Rejected ✗", color: "bg-red-500", icon: <Brain className="h-3 w-3" /> };
    }
    if (submission.umaAsserted && !submission.umaResolved) {
      return { label: "UMA Pending", color: "bg-purple-500", icon: <Timer className="h-3 w-3" /> };
    }
    if (submission.tokenMinted) return { label: "Completed", color: "bg-green-500", icon: <CheckCircle className="h-3 w-3" /> };
    if (submission.challenged && submission.resolved) return { label: "Resolved", color: "bg-blue-500", icon: <CheckCircle className="h-3 w-3" /> };
    if (submission.challenged) return { label: "Challenged", color: "bg-red-500", icon: <Flag className="h-3 w-3" /> };
    if (Date.now() / 1000 > submission.challengeDeadline) return { label: "Challenge Period Expired", color: "bg-gray-500", icon: <Clock className="h-3 w-3" /> };
    return { label: "Open for Challenge", color: "bg-yellow-500", icon: <Eye className="h-3 w-3" /> };
  };

  const isChallengeable = (submission: Submission) => {
    return !submission.challenged && 
           !submission.tokenMinted && 
           Date.now() / 1000 <= submission.challengeDeadline;
  };

  const formatTimeRemaining = (deadline: number) => {
    const now = Date.now() / 1000;
    const timeLeft = deadline - now;
    
    if (timeLeft <= 0) return "Expired";
    
    const hours = Math.floor(timeLeft / 3600);
    const minutes = Math.floor((timeLeft % 3600) / 60);
    
    if (hours > 24) {
      const days = Math.floor(hours / 24);
      return `${days}d ${hours % 24}h remaining`;
    }
    
    return `${hours}h ${minutes}m remaining`;
  };

  if (!authenticated) {
    return (
      <div className="container mx-auto px-6 pt-24 pb-12">
        <div className="max-w-md mx-auto text-center space-y-6">
          <div className="p-8 glass rounded-lg">
            <Shield className="h-12 w-12 mx-auto mb-4 text-primary" />
            <h2 className="text-2xl font-bold mb-2">Connect Wallet Required</h2>
            <p className="text-muted-foreground mb-4">
              Please connect your wallet to view and challenge submissions
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="container mx-auto px-6 pt-24 pb-8 space-y-8">
      {/* Header */}
      <div className="space-y-4">
        <div className="space-y-2">
          <h1 className="text-3xl font-bold gradient-text">Challenge Submissions</h1>
          <p className="text-muted-foreground">
            Review video submissions and challenge those that don't meet the action requirements
          </p>
        </div>
        
        {/* UMA Integration Info */}
        <Card className="glass border-purple-200 dark:border-purple-800">
          <CardContent className="p-4">
            <div className="flex items-start gap-3">
              <Brain className="h-5 w-5 text-purple-500 mt-0.5" />
              <div className="space-y-1">
                <h3 className="font-medium text-purple-700 dark:text-purple-300">
                  🚀 New: UMA Optimistic Oracle Integration
                </h3>
                <p className="text-sm text-muted-foreground">
                  Now featuring decentralized video verification! Use UMA's oracle to assert video validity 
                  and let the community dispute if needed. More transparent and decentralized than manual admin reviews.
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-5 gap-6">
        <Card className="glass hover-lift">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Total Submissions</p>
                <p className="text-2xl font-bold text-primary">{allSubmissions.length}</p>
              </div>
              <Video className="h-8 w-8 text-primary" />
            </div>
          </CardContent>
        </Card>
        
        <Card className="glass hover-lift">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Open for Challenge</p>
                <p className="text-2xl font-bold text-yellow-500">
                  {allSubmissions.filter(s => isChallengeable(s)).length}
                </p>
              </div>
              <Clock className="h-8 w-8 text-yellow-500" />
            </div>
          </CardContent>
        </Card>
        
        <Card className="glass hover-lift">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Challenged</p>
                <p className="text-2xl font-bold text-red-500">
                  {allSubmissions.filter(s => s.challenged && !s.resolved).length}
                </p>
              </div>
              <AlertTriangle className="h-8 w-8 text-red-500" />
            </div>
          </CardContent>
        </Card>
        
        <Card className="glass hover-lift">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">UMA Verified</p>
                <p className="text-2xl font-bold text-purple-500">
                  {allSubmissions.filter(s => s.umaResolved && s.tokenMinted).length}
                </p>
              </div>
              <Brain className="h-8 w-8 text-purple-500" />
            </div>
          </CardContent>
        </Card>
        
        <Card className="glass hover-lift">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">UMA Bond</p>
                <p className="text-2xl font-bold text-success">50 USDC</p>
              </div>
              <DollarSign className="h-8 w-8 text-success" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Filters and Search */}
      <Card className="glass">
        <CardContent className="p-6">
          <div className="flex flex-col md:flex-row gap-4">
            <div className="flex-1">
              <Label htmlFor="search">Search Submissions</Label>
              <div className="relative">
                <Search className="h-4 w-4 absolute left-3 top-3 text-muted-foreground" />
                <Input
                  id="search"
                  placeholder="Search by submission ID, action type, or submitter..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-10"
                />
              </div>
            </div>
            <div className="md:w-64">
              <Label htmlFor="filter">Filter by Status</Label>
              <Select value={filterStatus} onValueChange={setFilterStatus}>
                <SelectTrigger>
                  <SelectValue placeholder="Filter by status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Submissions</SelectItem>
                  <SelectItem value="challengeable">Open for Challenge</SelectItem>
                  <SelectItem value="challenged">Currently Challenged</SelectItem>
                  <SelectItem value="resolved">Resolved Challenges</SelectItem>
                  <SelectItem value="completed">Completed</SelectItem>
                  <SelectItem value="uma_pending">UMA Pending</SelectItem>
                  <SelectItem value="uma_resolved">UMA Resolved</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Submissions List */}
      <div className="space-y-4">
        {filteredSubmissions.length === 0 ? (
          <Card className="glass">
            <CardContent className="p-12 text-center">
              <Filter className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
              <h3 className="text-lg font-semibold mb-2">No submissions found</h3>
              <p className="text-muted-foreground">
                Try adjusting your search or filter criteria
              </p>
            </CardContent>
          </Card>
        ) : (
          filteredSubmissions.map((submission) => {
            const status = getSubmissionStatus(submission);
            const isOpen = isChallengeable(submission);
            
            return (
              <Card key={submission.id} className="glass hover-lift">
                <CardContent className="p-6">
                  <div className="flex items-start justify-between">
                    <div className="flex-1 space-y-4">
                      {/* Header */}
                      <div className="flex items-center gap-3">
                        <h3 className="text-lg font-semibold">Submission #{submission.id}</h3>
                        <Badge className={`${status.color} text-white border-0 flex items-center gap-1`}>
                          {status.icon}
                          {status.label}
                        </Badge>
                        <span className="text-sm text-muted-foreground capitalize bg-muted/20 px-2 py-1 rounded">
                          {submission.actionType}
                        </span>
                        {submission.umaAsserted && (
                          <Badge variant="outline" className="text-purple-600 border-purple-200">
                            <Brain className="h-3 w-3 mr-1" />
                            UMA Oracle
                          </Badge>
                        )}
                      </div>

                      {/* Details Grid */}
                      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                        <div>
                          <p className="text-muted-foreground">Submitter</p>
                          <p className="font-medium">
                            {`${submission.submitter.slice(0, 6)}...${submission.submitter.slice(-4)}`}
                          </p>
                        </div>
                        <div>
                          <p className="text-muted-foreground">Stake Amount</p>
                          <p className="font-medium">{submission.stakeAmount} USDC</p>
                        </div>
                        <div>
                          <p className="text-muted-foreground">Challenge Deadline</p>
                          <p className="font-medium">
                            {isOpen ? formatTimeRemaining(submission.challengeDeadline) : "Expired"}
                          </p>
                        </div>
                        <div>
                          <p className="text-muted-foreground">Video Hash</p>
                          <p className="font-mono text-xs">
                            {`${submission.videoHash.slice(0, 8)}...${submission.videoHash.slice(-8)}`}
                          </p>
                        </div>
                      </div>

                      {/* UMA Info (if asserted) */}
                      {submission.umaAsserted && (
                        <div className="p-4 bg-purple-50 dark:bg-purple-950/20 border border-purple-200 dark:border-purple-800 rounded-lg">
                          <div className="flex items-center gap-2 mb-2">
                            <Brain className="h-4 w-4 text-purple-500" />
                            <span className="font-medium text-purple-700 dark:text-purple-300">
                              UMA Optimistic Oracle Verification
                            </span>
                          </div>
                          <div className="space-y-2 text-sm">
                            <div className="flex justify-between">
                              <span className="text-muted-foreground">Status:</span>
                              <span className="font-medium">
                                {submission.umaResolved ? 
                                  (submission.tokenMinted ? "✅ Verified Valid" : "❌ Verified Invalid") :
                                  "⏳ Pending Resolution"
                                }
                              </span>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-muted-foreground">Bond Amount:</span>
                              <span className="font-medium">50 USDC</span>
                            </div>
                            {!submission.umaResolved && (
                              <div className="flex justify-between">
                                <span className="text-muted-foreground">Time Remaining:</span>
                                <span className="font-medium">~2 hours (if not disputed)</span>
                              </div>
                            )}
                          </div>
                        </div>
                      )}

                      {/* Challenge Info (if challenged) */}
                      {submission.challenged && (
                        <div className="p-4 bg-red-50 dark:bg-red-950/20 border border-red-200 dark:border-red-800 rounded-lg">
                          <div className="flex items-center gap-2 mb-2">
                            <AlertTriangle className="h-4 w-4 text-red-500" />
                            <span className="font-medium text-red-700 dark:text-red-300">
                              This submission has been challenged
                            </span>
                          </div>
                          <div className="grid grid-cols-2 gap-4 text-sm">
                            <div>
                              <p className="text-muted-foreground">Challenger</p>
                              <p className="font-medium">
                                {submission.challenger ? 
                                  `${submission.challenger.slice(0, 6)}...${submission.challenger.slice(-4)}` : 
                                  'Unknown'
                                }
                              </p>
                            </div>
                            <div>
                              <p className="text-muted-foreground">Challenge Stake</p>
                              <p className="font-medium">{submission.challengerStake} USDC</p>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Actions */}
                    <div className="flex flex-col gap-2 ml-4">
                      <Button variant="outline" size="sm">
                        <Eye className="h-3 w-3 mr-1" />
                        View Video
                      </Button>
                      
                      {/* UMA Assert Button */}
                      {submission.tokenMinted && !submission.challenged && !submission.umaAsserted && (
                        <Dialog open={showUMAAssertDialog} onOpenChange={setShowUMAAssertDialog}>
                          <DialogTrigger asChild>
                            <Button 
                              variant="default" 
                              size="sm"
                              className="bg-purple-600 hover:bg-purple-700"
                              onClick={() => setSelectedSubmission(submission.id)}
                            >
                              <Brain className="h-3 w-3 mr-1" />
                              UMA Assert
                            </Button>
                          </DialogTrigger>
                          <DialogContent>
                            <DialogHeader>
                              <DialogTitle>Assert Video with UMA Oracle</DialogTitle>
                              <DialogDescription>
                                Use UMA's decentralized oracle to verify this video submission. 
                                This creates an on-chain assertion that can be disputed by the community.
                              </DialogDescription>
                            </DialogHeader>
                            
                            <div className="space-y-4">
                              <div className="p-4 bg-purple-50 dark:bg-purple-950/20 border border-purple-200 dark:border-purple-800 rounded-lg">
                                <div className="flex items-center gap-2 mb-2">
                                  <Brain className="h-4 w-4 text-purple-600" />
                                  <span className="font-medium text-purple-700 dark:text-purple-300">
                                    UMA Optimistic Oracle
                                  </span>
                                </div>
                                <ul className="text-sm text-purple-700 dark:text-purple-300 space-y-1">
                                  <li>• Bond: 50 USDC (refunded if assertion succeeds)</li>
                                  <li>• Resolution time: 2 hours if not disputed</li>
                                  <li>• Anyone can dispute within the challenge period</li>
                                  <li>• Community votes resolve disputes</li>
                                  <li>• More decentralized than manual admin review</li>
                                </ul>
                              </div>
                              
                              <div className="flex gap-2 justify-end">
                                <Button
                                  variant="outline"
                                  onClick={() => {
                                    setShowUMAAssertDialog(false);
                                    setSelectedSubmission(null);
                                  }}
                                >
                                  Cancel
                                </Button>
                                <Button
                                  className="bg-purple-600 hover:bg-purple-700"
                                  disabled={isPending || isConfirming}
                                >
                                  <Brain className="h-3 w-3 mr-1" />
                                  {isPending || isConfirming ? 'Processing...' : 'Assert with UMA'}
                                </Button>
                              </div>
                            </div>
                          </DialogContent>
                        </Dialog>
                      )}

                      {/* UMA Dispute Button */}
                      {submission.umaAsserted && !submission.umaResolved && !submission.challenged && (
                        <Dialog open={showUMAChallengeDialog} onOpenChange={setShowUMAChallengeDialog}>
                          <DialogTrigger asChild>
                            <Button 
                              variant="destructive" 
                              size="sm"
                              onClick={() => setSelectedSubmission(submission.id)}
                            >
                              <Vote className="h-3 w-3 mr-1" />
                              UMA Dispute
                            </Button>
                          </DialogTrigger>
                          <DialogContent>
                            <DialogHeader>
                              <DialogTitle>Dispute UMA Assertion</DialogTitle>
                              <DialogDescription>
                                Dispute this UMA assertion. This will escalate the decision to UMA's 
                                decentralized voting mechanism where token holders will decide the outcome.
                              </DialogDescription>
                            </DialogHeader>
                            
                            <div className="space-y-4">
                              <div>
                                <Label htmlFor="dispute-reason">Dispute Reason</Label>
                                <Textarea
                                  id="dispute-reason"
                                  placeholder="Explain why you believe this video assertion is incorrect..."
                                  value={challengeReason}
                                  onChange={(e) => setChallengeReason(e.target.value)}
                                  rows={3}
                                />
                              </div>
                              
                              <div className="p-4 bg-red-50 dark:bg-red-950/20 border border-red-200 dark:border-red-800 rounded-lg">
                                <div className="flex items-center gap-2 mb-2">
                                  <Vote className="h-4 w-4 text-red-600" />
                                  <span className="font-medium text-red-700 dark:text-red-300">
                                    UMA Dispute Process
                                  </span>
                                </div>
                                <ul className="text-sm text-red-700 dark:text-red-300 space-y-1">
                                  <li>• Dispute bond: 50 USDC (same as assertion bond)</li>
                                  <li>• If you're right: Get 100 USDC (both bonds)</li>
                                  <li>• If you're wrong: Lose your 50 USDC bond</li>
                                  <li>• UMA token holders vote on the outcome</li>
                                  <li>• Decision is final and executed automatically</li>
                                </ul>
                              </div>
                              
                              <div className="flex gap-2 justify-end">
                                <Button
                                  variant="outline"
                                  onClick={() => {
                                    setShowUMAChallengeDialog(false);
                                    setChallengeReason("");
                                    setSelectedSubmission(null);
                                  }}
                                >
                                  Cancel
                                </Button>
                                <Button
                                  variant="destructive"
                                  disabled={isPending || isConfirming || !challengeReason.trim()}
                                >
                                  <Vote className="h-3 w-3 mr-1" />
                                  {isPending || isConfirming ? 'Processing...' : 'Submit Dispute'}
                                </Button>
                              </div>
                            </div>
                          </DialogContent>
                        </Dialog>
                      )}
                      
                      {isOpen && (
                        <Dialog open={showChallengeDialog} onOpenChange={setShowChallengeDialog}>
                          <DialogTrigger asChild>
                            <Button 
                              variant="destructive" 
                              size="sm"
                              onClick={() => setSelectedSubmission(submission.id)}
                            >
                              <Flag className="h-3 w-3 mr-1" />
                              Challenge
                            </Button>
                          </DialogTrigger>
                          <DialogContent>
                            <DialogHeader>
                              <DialogTitle>Legacy Challenge Submission #{selectedSubmission}</DialogTitle>
                              <DialogDescription>
                                Traditional challenge method with manual admin resolution. 
                                Consider using UMA Oracle for decentralized verification instead.
                              </DialogDescription>
                            </DialogHeader>
                            
                            <div className="space-y-4">
                              <div>
                                <Label htmlFor="reason">Challenge Reason</Label>
                                <Textarea
                                  id="reason"
                                  placeholder="Explain why you believe this submission doesn't meet the action requirements..."
                                  value={challengeReason}
                                  onChange={(e) => setChallengeReason(e.target.value)}
                                  rows={3}
                                />
                              </div>
                              
                              <div className="p-4 bg-yellow-50 dark:bg-yellow-950/20 border border-yellow-200 dark:border-yellow-800 rounded-lg">
                                <div className="flex items-center gap-2 mb-2">
                                  <DollarSign className="h-4 w-4 text-yellow-600" />
                                  <span className="font-medium text-yellow-700 dark:text-yellow-300">
                                    Challenge Requirements
                                  </span>
                                </div>
                                <ul className="text-sm text-yellow-700 dark:text-yellow-300 space-y-1">
                                  <li>• Stake: 15 USDC (will be deducted from your wallet)</li>
                                  <li>• If successful: You receive 25 USDC (your stake + submitter's stake)</li>
                                  <li>• If unsuccessful: You lose your 15 USDC stake</li>
                                  <li>• Admin will review and resolve the challenge</li>
                                </ul>
                              </div>
                              
                              <div className="flex gap-2 justify-end">
                                <Button
                                  variant="outline"
                                  onClick={() => {
                                    setShowChallengeDialog(false);
                                    setChallengeReason("");
                                    setSelectedSubmission(null);
                                  }}
                                >
                                  Cancel
                                </Button>
                                <Button
                                  variant="destructive"
                                  onClick={handleChallenge}
                                  disabled={isPending || isConfirming || !challengeReason.trim()}
                                >
                                  <Flag className="h-3 w-3 mr-1" />
                                  {isPending || isConfirming ? 'Processing...' : 'Submit Challenge'}
                                </Button>
                              </div>
                            </div>
                          </DialogContent>
                        </Dialog>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })
        )}
      </div>
    </div>
  );
};

export default Challenges;