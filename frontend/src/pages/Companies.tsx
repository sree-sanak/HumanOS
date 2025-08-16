import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Building2, Plus, ShoppingCart, TrendingUp, Video, DollarSign } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useContracts } from "@/hooks/useContracts";
import { useActionTypes } from "@/hooks/useActionTypes";
import { useUSDCApproval } from "@/hooks/useUSDCApproval";
import { useAccount, useWriteContract } from 'wagmi';
import { parseUnits, formatUnits } from 'viem';
import { STAKE_AMOUNTS, ERROR_MESSAGES } from "@/config/constants";

// All data is now fetched dynamically from the blockchain

const Companies = () => {
  const [newActionName, setNewActionName] = useState("");
  const [selectedActionType, setSelectedActionType] = useState("");
  const [purchaseAmount, setPurchaseAmount] = useState("");
  const { toast } = useToast();

  const { addresses, abis } = useContracts();
  const { address, isConnected } = useAccount();
  const { writeContract } = useWriteContract();
  const { actionTypes, isLoading: actionTypesLoading } = useActionTypes();
  const { usdcAllowance, usdcBalance, checkAndApprove } = useUSDCApproval();

  const handleCreateActionType = async () => {
    if (!newActionName) {
      toast({
        title: "Missing information",
        description: ERROR_MESSAGES.MISSING_INFORMATION,
        variant: "destructive",
      });
      return;
    }

    try {
      const approved = await checkAndApprove(STAKE_AMOUNTS.ACTION_TYPE_FUNDING);
      if (!approved) return;

      // Create the action type
      await writeContract({
        address: addresses.HumanOS,
        abi: abis.HumanOS,
        functionName: 'requestNewActionType',
        args: [newActionName, STAKE_AMOUNTS.ACTION_TYPE_FUNDING],
      });

      toast({
        title: "Action type creation initiated!",
        description: `"${newActionName}" with 100 USDC funding`,
      });

      setNewActionName("");
    } catch (error) {
      console.error('Error creating action type:', error);
      toast({
        title: "Transaction failed",
        description: ERROR_MESSAGES.TRANSACTION_FAILED,
        variant: "destructive",
      });
    }
  };

  const handlePurchaseAccess = async () => {
    if (!selectedActionType || !purchaseAmount) {
      toast({
        title: "Missing information",
        description: "Please select action type and purchase amount",
        variant: "destructive",
      });
      return;
    }

    try {
      const amountWei = parseUnits(purchaseAmount, 18);
      const approved = await checkAndApprove(amountWei);
      if (!approved) return;

      // Purchase video access
      await writeContract({
        address: addresses.HumanOS,
        abi: abis.HumanOS,
        functionName: 'purchaseVideoAccess',
        args: [selectedActionType, 1, amountWei], // numVideos=1 for simplicity
      });

      toast({
        title: "Purchase initiated!",
        description: `Video access purchase for ${purchaseAmount} USDC`,
      });

      setSelectedActionType("");
      setPurchaseAmount("");
    } catch (error) {
      console.error('Error purchasing access:', error);
      toast({
        title: "Transaction failed",
        description: ERROR_MESSAGES.TRANSACTION_FAILED,
        variant: "destructive",
      });
    }
  };

  return (
    <div className="container mx-auto px-6 py-8 space-y-8">
      {/* Header */}
      <div className="text-center space-y-4">
        <h1 className="text-4xl font-bold gradient-text">Company Dashboard</h1>
        <p className="text-muted-foreground text-lg">
          Create action requests and purchase video access tokens
        </p>
        {isConnected && (
          <div className="flex justify-center gap-4">
            <Badge variant="outline" className="px-3 py-1">
              Connected: {address?.slice(0, 6)}...{address?.slice(-4)}
            </Badge>
            {usdcBalance && (
              <Badge variant="secondary" className="px-3 py-1">
                USDC Balance: {formatUnits(usdcBalance as bigint, 18)}
              </Badge>
            )}
          </div>
        )}
        {!isConnected && (
          <Badge variant="destructive" className="px-3 py-1">
            Please connect your wallet to use this dashboard
          </Badge>
        )}
      </div>

      <div className="grid lg:grid-cols-2 gap-8">
        {/* Request New Action Type */}
        <Card className="glass card-glow hover-lift">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Plus className="h-5 w-5" />
              Request New Action Type
            </CardTitle>
            <CardDescription>
              Create a new human action category with 100 USDC funding
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="space-y-2">
              <Label htmlFor="actionName">Action Type Name</Label>
              <Input
                id="actionName"
                value={newActionName}
                onChange={(e) => setNewActionName(e.target.value)}
                placeholder="e.g., Jumping Jack, Wave Hello"
                className="glass"
              />
            </div>

            <div className="glass p-4 rounded-lg">
              <div className="flex items-center justify-between">
                <Label className="text-sm font-medium">Funding Amount</Label>
                <Badge variant="secondary" className="px-3 py-1">
                  <DollarSign className="h-3 w-3 mr-1" />
                  100 USDC
                </Badge>
              </div>
              <p className="text-xs text-muted-foreground mt-2">
                Fixed funding amount to kickstart action type creation
              </p>
            </div>

            <div className="glass p-4 rounded-lg">
              <div className="flex items-center gap-2 text-info">
                <Building2 className="h-4 w-4" />
                <span className="text-sm font-medium">How it works:</span>
              </div>
              <ul className="text-xs text-muted-foreground mt-2 space-y-1 pl-6">
                <li>• Your funding creates a reward pool for creators</li>
                <li>• Creators earn tokens by submitting valid videos</li>
                <li>• You can purchase these tokens to access videos</li>
                <li>• Token prices increase with demand</li>
              </ul>
            </div>

            <Button
              onClick={handleCreateActionType}
              className="w-full"
              variant="glow"
              disabled={!isConnected}
            >
              {isConnected ? 'Create Action Type' : 'Connect Wallet to Create'}
            </Button>
          </CardContent>
        </Card>

        {/* Purchase Video Access */}
        <Card className="glass card-glow hover-lift">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ShoppingCart className="h-5 w-5" />
              Purchase Video Access
            </CardTitle>
            <CardDescription>
              Buy tokens to access human action videos
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="space-y-2">
              <Label htmlFor="actionSelect">Action Type</Label>
              <Select value={selectedActionType} onValueChange={setSelectedActionType}>
                <SelectTrigger className="glass">
                  <SelectValue placeholder="Select action type" />
                </SelectTrigger>
                <SelectContent className="glass border-border">
                  {actionTypesLoading ? (
                    <SelectItem value="loading" disabled>Loading action types...</SelectItem>
                  ) : actionTypes.length === 0 ? (
                    <SelectItem value="empty" disabled>No action types available</SelectItem>
                  ) : (
                    actionTypes.map((action) => (
                      <SelectItem key={action.name} value={action.name}>
                        <div className="flex justify-between items-center w-full">
                          <span>{action.name}</span>
                          <Badge variant="outline">{action.tokenPrice}</Badge>
                        </div>
                      </SelectItem>
                    ))
                  )}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="purchaseAmount">Purchase Amount (USDC)</Label>
              <Input
                id="purchaseAmount"
                type="number"
                min="1"
                value={purchaseAmount}
                onChange={(e) => setPurchaseAmount(e.target.value)}
                placeholder="Amount to spend"
                className="glass"
              />
            </div>

            {selectedActionType && purchaseAmount && (
              <div className="glass p-4 rounded-lg">
                <div className="flex items-center justify-between">
                  <span className="text-sm">Selected Action:</span>
                  <span className="font-bold text-primary">{selectedActionType}</span>
                </div>
                <div className="flex items-center justify-between mt-1">
                  <span className="text-sm">Token Price:</span>
                  <span className="text-success">
                    {actionTypes.find(a => a.name === selectedActionType)?.tokenPrice || "Loading..."}
                  </span>
                </div>
                <div className="flex items-center justify-between mt-1">
                  <span className="text-sm">Purchase Amount:</span>
                  <span className="text-warning">{purchaseAmount} USDC</span>
                </div>
              </div>
            )}

            <Button
              onClick={handlePurchaseAccess}
              className="w-full"
              variant="success"
              disabled={!isConnected || !selectedActionType || !purchaseAmount}
            >
              {isConnected ? 'Purchase Video Access' : 'Connect Wallet to Purchase'}
            </Button>
          </CardContent>
        </Card>
      </div>

      {/* All Action Types */}
      <Card className="glass card-glow">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <TrendingUp className="h-5 w-5" />
            Available Action Types
          </CardTitle>
          <CardDescription>
            All action types currently available in the marketplace
          </CardDescription>
        </CardHeader>
        <CardContent>
          {actionTypesLoading ? (
            <div className="text-center py-8 text-muted-foreground">
              <div className="animate-spin h-8 w-8 border-2 border-primary border-t-transparent rounded-full mx-auto mb-4"></div>
              <p>Loading action types...</p>
            </div>
          ) : actionTypes.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <Video className="h-12 w-12 mx-auto mb-4 opacity-50" />
              <p>No action types created yet. Be the first to request one!</p>
            </div>
          ) : (
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
              {actionTypes.map((action) => (
                <div key={action.name} className="glass p-4 rounded-lg hover-lift space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="font-semibold">{action.name}</h3>
                    <Video className="h-4 w-4 text-primary" />
                  </div>

                  <div className="space-y-2">
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">Token Price:</span>
                      <span className="text-primary font-medium">{action.tokenPrice}</span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">Token Address:</span>
                      <span className="text-xs text-muted-foreground font-mono">
                        {action.tokenAddress.slice(0, 6)}...{action.tokenAddress.slice(-4)}
                      </span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">Requester:</span>
                      <span className="text-xs text-muted-foreground font-mono">
                        {action.requester.slice(0, 6)}...{action.requester.slice(-4)}
                      </span>
                    </div>
                  </div>

                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      className="flex-1"
                      onClick={() => {
                        setSelectedActionType(action.name);
                        toast({
                          title: "Action type selected",
                          description: `Selected ${action.name} for purchase`,
                        });
                      }}
                    >
                      Select for Purchase
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default Companies;
