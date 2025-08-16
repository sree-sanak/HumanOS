import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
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
  Video,
  Network
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useContracts } from "@/hooks/useContracts";
import { NETWORK_CONFIG, getNetworkDisplayName, getNetworkName } from "@/config/networks";
import { useAccount, useReadContract, useWriteContract, useChainId, useSwitchChain } from 'wagmi';
import { formatUnits } from 'viem';

// All data is now fetched dynamically from the blockchain

const Admin = () => {
  const [isPaused, setIsPaused] = useState(false);
  const { toast } = useToast();
  
  const { addresses, abis, chainId } = useContracts();
  const { address, isConnected } = useAccount();
  const { writeContract } = useWriteContract();
  const currentChainId = useChainId();
  const { switchChain } = useSwitchChain();

  const networkOptions = Object.values(NETWORK_CONFIG).map(config => ({
    chainId: config.chain.id,
    name: config.name,
    chain: config.chain
  }));

  const currentNetworkName = getNetworkName(currentChainId);
  const currentNetwork = networkOptions.find(n => n.chainId === currentChainId);

  const handleNetworkSwitch = async (chainIdStr: string) => {
    const targetChainId = parseInt(chainIdStr);
    if (targetChainId === currentChainId) return;

    try {
      await switchChain({ chainId: targetChainId });
      toast({
        title: "Network switched",
        description: `Switched to ${networkOptions.find(n => n.chainId === targetChainId)?.name}`,
      });
    } catch (error) {
      console.error('Error switching network:', error);
      toast({
        title: "Network switch failed",
        description: "Failed to switch network. Please try again.",
        variant: "destructive",
      });
    }
  };

  // Read protocol fees (USDC balance of HumanOS contract)
  const { data: protocolFees } = useReadContract({
    address: addresses.MockUSDC,
    abi: abis.MockUSDC,
    functionName: 'balanceOf',
    args: [addresses.HumanOS],
  });

  const handleResolveChallenge = async (submissionId: string, winner: 'submitter' | 'challenger') => {
    if (!isConnected) {
      toast({
        title: "Wallet not connected",
        description: "Please connect your wallet first",
        variant: "destructive",
      });
      return;
    }

    try {
      await writeContract({
        address: addresses.HumanOS,
        abi: abis.HumanOS,
        functionName: 'resolveChallenge',
        args: [parseInt(submissionId.replace('SUB-', '')), winner === 'submitter'],
      });

      toast({
        title: "Challenge resolution initiated",
        description: `${winner === 'submitter' ? 'Submitter' : 'Challenger'} approved for ${submissionId}`,
      });
    } catch (error) {
      console.error('Error resolving challenge:', error);
      toast({
        title: "Transaction failed",
        description: "Failed to resolve challenge. Please try again.",
        variant: "destructive",
      });
    }
  };

  const handlePauseProtocol = async () => {
    if (!isConnected) {
      toast({
        title: "Wallet not connected",
        description: "Please connect your wallet first",
        variant: "destructive",
      });
      return;
    }

    try {
      await writeContract({
        address: addresses.HumanOS,
        abi: abis.HumanOS,
        functionName: isPaused ? 'unpause' : 'pause',
        args: [],
      });

      setIsPaused(!isPaused);
      toast({
        title: isPaused ? "Protocol resume initiated" : "Protocol pause initiated",
        description: isPaused 
          ? "All functions will be active" 
          : "New submissions and challenges will be paused",
        variant: isPaused ? "default" : "destructive",
      });
    } catch (error) {
      console.error('Error pausing/unpausing protocol:', error);
      toast({
        title: "Transaction failed",
        description: "Failed to pause/unpause protocol. Please try again.",
        variant: "destructive",
      });
    }
  };

  const handleWithdrawFees = async () => {
    if (!isConnected) {
      toast({
        title: "Wallet not connected",
        description: "Please connect your wallet first",
        variant: "destructive",
      });
      return;
    }

    try {
      await writeContract({
        address: addresses.HumanOS,
        abi: abis.HumanOS,
        functionName: 'withdrawProtocolFees',
        args: [],
      });

      toast({
        title: "Fee withdrawal initiated",
        description: `Protocol fees will be transferred to treasury`,
      });
    } catch (error) {
      console.error('Error withdrawing fees:', error);
      toast({
        title: "Transaction failed",
        description: "Failed to withdraw fees. Please try again.",
        variant: "destructive",
      });
    }
  };

  return (
    <div className="container mx-auto px-6 py-8 space-y-8">
      {/* Header */}
      <div className="text-center space-y-4">
        <h1 className="text-4xl font-bold gradient-text">Protocol Admin</h1>
        <p className="text-muted-foreground text-lg">
          Manage challenges, monitor statistics, and control protocol functions
        </p>
        
        {/* Network Selector */}
        <div className="flex items-center justify-center gap-4 flex-wrap">
          <div className="flex items-center gap-2">
            <Network className="h-4 w-4" />
            <span className="text-sm font-medium">Network:</span>
            <Select value={currentChainId?.toString()} onValueChange={handleNetworkSwitch}>
              <SelectTrigger className="w-48">
                <SelectValue placeholder="Select network" />
              </SelectTrigger>
              <SelectContent>
                {networkOptions.map((network) => (
                  <SelectItem key={network.chainId} value={network.chainId.toString()}>
                    {network.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="flex items-center justify-center gap-4 flex-wrap">
          {isConnected && (
            <Badge variant="outline" className="px-3 py-1">
              Connected: {address?.slice(0, 6)}...{address?.slice(-4)}
            </Badge>
          )}
          {!isConnected && (
            <Badge variant="destructive" className="px-3 py-1">
              Please connect your wallet to use admin functions
            </Badge>
          )}
          <Badge variant="secondary" className="px-3 py-1">
            {currentNetwork?.name || 'Unknown Network'}
          </Badge>
        </div>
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
                disabled={!isConnected}
              >
                {isPaused ? <Play className="h-4 w-4 mr-2" /> : <Pause className="h-4 w-4 mr-2" />}
                {isPaused ? 'Resume' : 'Pause'} Protocol
              </Button>
              <Button 
                variant="warning" 
                size="sm" 
                onClick={handleWithdrawFees}
                disabled={!isConnected}
              >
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
              <div className="text-center py-8 text-muted-foreground">
                <AlertTriangle className="mx-auto h-12 w-12 mb-4" />
                <p>No pending challenges to resolve</p>
                <p className="text-sm mt-2">Challenge resolution will be implemented with real blockchain data</p>
              </div>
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
                  <span className="text-sm text-muted-foreground">Fees Collected</span>
                  <span className="font-bold text-success">
                    {protocolFees ? formatUnits(protocolFees as bigint, 18) : '0'} USDC
                  </span>
                </div>
                <Separator />
                <div className="flex justify-between items-center">
                  <span className="text-sm text-muted-foreground">Contract Address</span>
                  <span className="text-xs font-mono">
                    {addresses.HumanOS.slice(0, 6)}...{addresses.HumanOS.slice(-4)}
                  </span>
                </div>
                <Separator />
                <div className="flex justify-between items-center">
                  <span className="text-sm text-muted-foreground">Status</span>
                  <Badge variant="default">Dynamic Data</Badge>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Quick Stats Cards */}
          <div className="grid grid-cols-2 gap-4">
            <Card className="glass p-4 hover-lift">
              <div className="flex items-center gap-2">
                <Network className="h-4 w-4 text-primary" />
                <div>
                  <p className="text-sm text-muted-foreground">Network</p>
                  <p className="text-lg font-bold">{currentNetworkName}</p>
                </div>
              </div>
            </Card>
            
            <Card className="glass p-4 hover-lift">
              <div className="flex items-center gap-2">
                <Building2 className="h-4 w-4 text-secondary" />
                <div>
                  <p className="text-sm text-muted-foreground">Chain ID</p>
                  <p className="text-lg font-bold">{currentChainId}</p>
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