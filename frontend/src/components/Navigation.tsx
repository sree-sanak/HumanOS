import React from "react";
import { NavLink, useLocation } from "react-router-dom";
import { cn } from "@/lib/utils";
import { AuthButton } from "@/components/AuthButton";
import { NetworkSwitcher } from "@/components/NetworkSwitcher";
import { Users, Building2, Shield, Flag } from "lucide-react";

export const Navigation: React.FC = () => {
  const location = useLocation();
  const isHomePage = location.pathname === "/";
  
  const navItems = [
    { to: "/creators", label: "Creators", icon: Users },
    { to: "/companies", label: "Companies", icon: Building2 },
    { to: "/challenges", label: "Challenges", icon: Flag },
    { to: "/admin", label: "Admin", icon: Shield }
  ];

  return (
    <nav className={cn(
      "fixed top-0 left-0 right-0 z-50",
      isHomePage 
        ? "bg-background/80 backdrop-blur-md border-b" 
        : "glass border-b border-border/30 backdrop-blur-lg"
    )}>
      <div className="container mx-auto px-6 py-4">
        <div className="flex items-center justify-between">
          {/* Logo */}
          <NavLink to="/" className="flex items-center gap-2">
            <img
              src="/logo.png"
              alt="HumanOS Logo"
              className="h-8 w-8 object-contain"
            />
            <span className="text-xl font-bold gradient-text">HumanOS</span>
          </NavLink>

          {/* Navigation Links */}
          <div className="hidden md:flex items-center gap-6">
            {navItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  cn(
                    "flex items-center gap-2 px-4 py-2 rounded-lg transition-all duration-300",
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

          {/* Right side - Network Switcher and Auth */}
          <div className="flex items-center gap-4">
            <NetworkSwitcher />
            <AuthButton />
          </div>
        </div>
      </div>
    </nav>
  );
};