import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ThemeProvider } from "@/components/theme-provider";
import { Background } from "@/components/Background";
import { IdleLogout } from "@/components/IdleLogout";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import Index from "./pages/Index";
import Admin from "./pages/Admin";
import RequestPage from "./pages/Request";
import RequesterPage from "./pages/Requester";
import RequesterAccountsPage from "./pages/RequesterAccounts";
import ProfilePage from "./pages/Profile";
import NotFound from "./pages/NotFound";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <ThemeProvider defaultTheme="light" storageKey="multimedia-request-theme">
      <Background>
        <TooltipProvider>
          <Toaster />
          <Sonner />
          <BrowserRouter>
            <IdleLogout />
            <Routes>
              <Route path="/" element={<Index />} />
              <Route path="/admin" element={<Admin />} />
              <Route path="/request" element={<RequestPage />} />
              <Route path="/requester" element={<RequesterPage />} />
              <Route path="/requester-accounts" element={<RequesterAccountsPage />} />
              <Route path="/profile" element={<ProfilePage />} />
              {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
              <Route path="*" element={<NotFound />} />
            </Routes>
          </BrowserRouter>
        </TooltipProvider>
      </Background>
    </ThemeProvider>
  </QueryClientProvider>
);

export default App;
