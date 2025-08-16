import React from "react";
import { NavLink } from "react-router-dom";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Wallet, Users, Building2, Shield } from "lucide-react";

interface AppNavigationProps {
  onConnectWallet?: () => void;
  isWalletConnected?: boolean;
  walletAddress?: string;
}

export const AppNavigation: React.FC<AppNavigationProps> = ({
  onConnectWallet,
  isWalletConnected,
  walletAddress
}) => {
  const navItems = [
    { to: "/app/creators", label: "Creators", icon: Users },
    { to: "/app/companies", label: "Companies", icon: Building2 },
    { to: "/app/admin", label: "Admin", icon: Shield }
  ];

  const formatAddress = (address: string) => 
    `${address.slice(0, 6)}...${address.slice(-4)}`;

  return (
    <nav className="glass border-b border-border/30 sticky top-0 z-50 backdrop-blur-lg">
      <div className="container mx-auto px-6 py-4">
        <div className="flex items-center justify-between">
          {/* Logo - goes to homepage */}
          <NavLink to="/" className="flex items-center space-x-2">
            <div className="w-8 h-8 bg-gradient-primary rounded-lg flex items-center justify-center">
              <Wallet className="h-4 w-4 text-primary-foreground" />
            </div>
            <span className="text-xl font-bold gradient-text">HumanOS</span>
          </NavLink>

          {/* Navigation Links */}
          <div className="hidden md:flex items-center space-x-8">
            {navItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  cn(
                    "flex items-center space-x-2 px-4 py-2 rounded-lg transition-all duration-300",
                    isActive
                      ? "bg-primary/10 text-primary border border-primary/20"
                      : "text-muted-foreground hover:text-foreground hover:bg-muted/50"
                  )
                }
              >
                <item.icon className="h-4 w-4" />
                <span>{item.label}</span>
              </NavLink>
            ))}
          </div>

          {/* Wallet Connection */}
          <div className="flex items-center space-x-4">
            {isWalletConnected && walletAddress ? (
              <div className="flex items-center space-x-2 glass px-4 py-2 rounded-lg">
                <div className="w-2 h-2 bg-success rounded-full animate-pulse" />
                <span className="text-sm font-mono">{formatAddress(walletAddress)}</span>
              </div>
            ) : (
              <Button 
                variant="connect" 
                onClick={onConnectWallet}
                className="hover:shadow-glow"
              >
                Connect Wallet
              </Button>
            )}
          </div>
        </div>
      </div>
    </nav>
  );
};