import React, { useState } from "react";
import { Routes, Route, Navigate } from "react-router-dom";
import { AppNavigation } from "@/components/ui/app-navigation";
import Creators from "./Creators";
import Companies from "./Companies";
import Admin from "./Admin";
import NotFound from "./NotFound";

const AppPage = () => {
  const [isWalletConnected, setIsWalletConnected] = useState(false);
  const [walletAddress, setWalletAddress] = useState<string | undefined>();

  // Mock wallet connection for demo
  const handleConnectWallet = () => {
    setIsWalletConnected(true);
    setWalletAddress("0x1234567890123456789012345678901234567890");
  };

  return (
    <div className="min-h-screen">
      <AppNavigation 
        onConnectWallet={handleConnectWallet}
        isWalletConnected={isWalletConnected}
        walletAddress={walletAddress}
      />
      <Routes>
        {/* Default redirect to creators */}
        <Route path="/" element={<Navigate to="/app/creators" replace />} />
        <Route path="/creators" element={<Creators />} />
        <Route path="/companies" element={<Companies />} />
        <Route path="/admin" element={<Admin />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </div>
  );
};

export default AppPage;