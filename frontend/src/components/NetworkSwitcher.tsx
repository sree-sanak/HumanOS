import React from "react";
import { useAccount, useChainId, useSwitchChain } from "wagmi";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Badge } from "@/components/ui/badge";
import { ChevronDown, Network } from "lucide-react";
import { SUPPORTED_NETWORKS, getNetworkDisplayName } from "@/config/networks";

export const NetworkSwitcher: React.FC = () => {
  const { isConnected } = useAccount();
  const chainId = useChainId();
  const { switchChain, isPending } = useSwitchChain();

  const currentNetwork = SUPPORTED_NETWORKS.find(network => network.id === chainId);
  const currentNetworkName = getNetworkDisplayName(chainId);

  const handleNetworkSwitch = (networkChainId: number) => {
    if (networkChainId !== chainId && switchChain) {
      switchChain({ chainId: networkChainId });
    }
  };

  if (!isConnected) {
    return null; // Don't show network switcher if wallet not connected
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button 
          variant="outline" 
          className="flex items-center space-x-2 border-border/30 hover:border-primary/50"
          disabled={isPending}
        >
          <Network className="h-4 w-4" />
          <span className="hidden sm:inline">{currentNetworkName}</span>
          <Badge 
            variant="outline" 
            className={`ml-2 ${
              currentNetwork?.id === 31337 ? 'border-yellow-500 text-yellow-500' :
              currentNetwork?.id === 84532 ? 'border-blue-500 text-blue-500' :
              currentNetwork?.id === 545 ? 'border-green-500 text-green-500' :
              'border-gray-500 text-gray-500'
            }`}
          >
            {chainId}
          </Badge>
          <ChevronDown className="h-3 w-3" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56 glass border-border/30">
        {SUPPORTED_NETWORKS.map((network) => (
          <DropdownMenuItem
            key={network.id}
            onClick={() => handleNetworkSwitch(network.id)}
            className={`flex items-center justify-between p-3 cursor-pointer ${
              network.id === chainId 
                ? 'bg-primary/10 text-primary' 
                : 'hover:bg-muted/50'
            }`}
            disabled={isPending}
          >
            <div className="flex flex-col">
              <span className="font-medium">{getNetworkDisplayName(network.id)}</span>
              <span className="text-xs text-muted-foreground">
                Chain ID: {network.id}
              </span>
            </div>
            {network.id === chainId && (
              <Badge 
                variant="outline" 
                className="border-primary/50 text-primary text-xs"
              >
                Current
              </Badge>
            )}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
};