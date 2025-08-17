import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Outlet } from "react-router-dom";
import { PrivyProvider } from "@privy-io/react-auth";
import { WagmiProvider } from '@privy-io/wagmi';
import { privyConfig } from "./config/privy";
import { config } from "./config/wagmi";
import { ContractProvider } from "./contexts/ContractContext";
import { Navigation } from "./components/Navigation";
import Index from "./pages/Index";
import Creators from "./pages/Creators";
import Companies from "./pages/Companies";
import Admin from "./pages/Admin";
import NotFound from "./pages/NotFound";

const queryClient = new QueryClient();

const Layout = () => (
  <div className="min-h-screen">
    <Navigation />
    <main className="pb-8">
      <Outlet />
    </main>
  </div>
);

const App = () => (
  <PrivyProvider appId={privyConfig.appId} config={privyConfig.config}>
    <QueryClientProvider client={queryClient}>
      <WagmiProvider config={config}>
        <ContractProvider>
          <TooltipProvider>
            <Toaster />
            <Sonner />
            <BrowserRouter>
              <Routes>
                <Route element={<Layout />}>
                  <Route path="/" element={<Index />} />
                  <Route path="/creators" element={<Creators />} />
                  <Route path="/companies" element={<Companies />} />
                  <Route path="/admin" element={<Admin />} />
                  {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
                  <Route path="*" element={<NotFound />} />
                </Route>
              </Routes>
            </BrowserRouter>
          </TooltipProvider>
        </ContractProvider>
      </WagmiProvider>
    </QueryClientProvider>
  </PrivyProvider>
);

export default App;
