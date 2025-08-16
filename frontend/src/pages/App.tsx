import React from "react";
import { Routes, Route, Navigate } from "react-router-dom";
import { AppNavigation } from "@/components/ui/app-navigation";
import Creators from "./Creators";
import Companies from "./Companies";
import Admin from "./Admin";
import NotFound from "./NotFound";

const AppPage = () => {
  return (
    <div className="min-h-screen">
      <AppNavigation />
      <main className="pb-8">
        <Routes>
          {/* Default redirect to creators */}
          <Route path="/" element={<Navigate to="/app/creators" replace />} />
          <Route path="/creators" element={<Creators />} />
          <Route path="/companies" element={<Companies />} />
          <Route path="/admin" element={<Admin />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </main>
    </div>
  );
};

export default AppPage;