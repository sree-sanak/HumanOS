import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Building2, Plus, ShoppingCart, TrendingUp, Video, DollarSign } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

// Mock data
const myActionTypes = [
  { id: 1, name: "High Five", tokenPrice: "2.50 USDC", videosAvailable: 24, funded: "500 USDC" },
  { id: 2, name: "Thumbs Up", tokenPrice: "1.80 USDC", videosAvailable: 18, funded: "300 USDC" },
  { id: 3, name: "Wave Hello", tokenPrice: "1.20 USDC", videosAvailable: 32, funded: "400 USDC" },
];

const availableActionTypes = [
  { id: 4, name: "Jumping Jack", tokenPrice: "3.20 USDC", videosAvailable: 15 },
  { id: 5, name: "Peace Sign", tokenPrice: "2.10 USDC", videosAvailable: 28 },
  { id: 6, name: "Clapping", tokenPrice: "1.90 USDC", videosAvailable: 22 },
];

const Companies = () => {
  const [newActionName, setNewActionName] = useState("");
  const [fundingAmount, setFundingAmount] = useState("");
  const [selectedActionType, setSelectedActionType] = useState("");
  const [purchaseAmount, setPurchaseAmount] = useState("");
  const { toast } = useToast();

  const handleCreateActionType = () => {
    if (!newActionName || !fundingAmount) {
      toast({
        title: "Missing information",
        description: "Please provide action name and funding amount",
        variant: "destructive",
      });
      return;
    }

    const amount = parseFloat(fundingAmount);
    if (amount < 100) {
      toast({
        title: "Insufficient funding",
        description: "Minimum funding amount is 100 USDC",
        variant: "destructive",
      });
      return;
    }

    toast({
      title: "Action type created!",
      description: `"${newActionName}" funded with ${fundingAmount} USDC`,
    });

    setNewActionName("");
    setFundingAmount("");
  };

  const handlePurchaseAccess = () => {
    if (!selectedActionType || !purchaseAmount) {
      toast({
        title: "Missing information", 
        description: "Please select action type and purchase amount",
        variant: "destructive",
      });
      return;
    }

    toast({
      title: "Purchase successful!",
      description: `Purchased video access for ${purchaseAmount} USDC`,
    });

    setSelectedActionType("");
    setPurchaseAmount("");
  };

  return (
    <div className="container mx-auto px-6 py-8 space-y-8">
      {/* Header */}
      <div className="text-center space-y-4">
        <h1 className="text-4xl font-bold gradient-text">Company Dashboard</h1>
        <p className="text-muted-foreground text-lg">
          Create action requests and purchase video access tokens
        </p>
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
              Create a new human action category with USDC funding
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

            <div className="space-y-2">
              <Label htmlFor="funding">Funding Amount (USDC)</Label>
              <Input
                id="funding"
                type="number"
                min="100"
                value={fundingAmount}
                onChange={(e) => setFundingAmount(e.target.value)}
                placeholder="Minimum 100 USDC"
                className="glass"
              />
              <p className="text-xs text-muted-foreground">
                Higher funding = higher token rewards for creators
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

            <Button onClick={handleCreateActionType} className="w-full" variant="glow">
              Create Action Type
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
                  {availableActionTypes.map((action) => (
                    <SelectItem key={action.id} value={action.name}>
                      <div className="flex justify-between items-center w-full">
                        <span>{action.name}</span>
                        <Badge variant="outline">{action.tokenPrice}</Badge>
                      </div>
                    </SelectItem>
                  ))}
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
                  <span className="text-sm">Estimated tokens:</span>
                  <span className="font-bold text-primary">
                    {Math.floor(parseFloat(purchaseAmount) / 2.5)} tokens
                  </span>
                </div>
                <div className="flex items-center justify-between mt-1">
                  <span className="text-sm">Available videos:</span>
                  <span className="text-success">
                    {availableActionTypes.find(a => a.name === selectedActionType)?.videosAvailable || 0}
                  </span>
                </div>
              </div>
            )}

            <Button 
              onClick={handlePurchaseAccess}
              className="w-full"
              variant="success"
              disabled={!selectedActionType || !purchaseAmount}
            >
              Purchase Video Access
            </Button>
          </CardContent>
        </Card>
      </div>

      {/* My Action Types */}
      <Card className="glass card-glow">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <TrendingUp className="h-5 w-5" />
            My Action Types
          </CardTitle>
          <CardDescription>
            Monitor your funded action types and their performance
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
            {myActionTypes.map((action) => (
              <div key={action.id} className="glass p-4 rounded-lg hover-lift space-y-3">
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
                    <span className="text-muted-foreground">Available Videos:</span>
                    <span className="text-success">{action.videosAvailable}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Funded:</span>
                    <span className="text-warning">{action.funded}</span>
                  </div>
                </div>

                <div className="flex gap-2">
                  <Button size="sm" variant="outline" className="flex-1">
                    View Details
                  </Button>
                  <Button size="sm" variant="ghost" className="flex-1">
                    Add Funding
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default Companies;