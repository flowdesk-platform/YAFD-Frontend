import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { lazy, Suspense, useEffect, useRef, useState, type ReactNode } from "react";
import { BrowserRouter, Navigate, Outlet, Route, Routes, useLocation } from "react-router-dom";
import { authApi, clearTokens, getAccessToken, saveTokens } from "./lib/api";
import type { Profile, TokenPair } from "./types";
import { AuthContext, useAuth } from "./lib/auth";
import AppLayout from "./components/AppLayout";
import { ThemeProvider } from "./components/ThemeProvider";
import TicketDetailPage from "./pages/TicketDetailPage";
import NotificationsPage from "./pages/NotificationsPage";
import ProfilePage from "./pages/ProfilePage";
import CategoriesPage from "./pages/CategoriesPage";
import RoleDashboardView from "./components/RoleDashboard";
import UsersPage from "./pages/UsersPage";

const TicketsPage = lazy(() => import("./pages/TicketsPage"));
const AuthPage = lazy(() => import("./pages/AuthPage"));

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: 1, refetchOnWindowFocus: false } },
});

function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);

  const previous = useRef<Profile | null>(null);
  const applyProfile = (next: Profile | null) => {
    if (previous.current?.id !== next?.id || previous.current?.version !== next?.version) {
      queryClient.clear();
    }
    previous.current = next;
    setUser(next);
  };
  const refreshUser = async () => {
    const token = getAccessToken();
    if (!token) {
      applyProfile(null);
      return;
    }
    try {
      const current = await authApi.me();
      if (token === getAccessToken()) applyProfile(current);
    } catch {
      if (token === getAccessToken()) {
        clearTokens();
        applyProfile(null);
      }
    }
  };

  useEffect(() => {
    const sync = () => {
      void refreshUser().finally(() => setLoading(false));
    };
    const storage = (event: StorageEvent) => {
      if (event.key === "flowdesk.access" || !event.key) sync();
    };
    sync();
    window.addEventListener("flowdesk:refreshed", sync);
    window.addEventListener("storage", storage);
    return () => {
      window.removeEventListener("flowdesk:refreshed", sync);
      window.removeEventListener("storage", storage);
    };
  }, []);

  const login = async (tokens: TokenPair) => {
    saveTokens(tokens);
    applyProfile(await authApi.me());
  };

  const logout = async () => {
    try {
      await authApi.logout();
    } finally {
      clearTokens();
      applyProfile(null);
    }
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, logout, refreshUser }}>
      <Suspense key={user ? `${user.id}-${user.version}` : "guest"} fallback={<div>Загрузка…</div>}>
        {children}
      </Suspense>
    </AuthContext.Provider>
  );
}

function ProtectedRoute() {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading)
    return <div className="grid min-h-screen place-items-center text-sm text-slate-500">Загрузка…</div>;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  return <Outlet />;
}

function PublicRoute() {
  const { user, loading } = useAuth();
  if (loading) return null;
  return user ? <Navigate to="/" replace /> : <Outlet />;
}

function RoleDashboard() {
  const { user } = useAuth();
  return user ? <RoleDashboardView role={user.role} /> : <Navigate to="/login" replace />;
}

function AdminRoute() {
  const { user, loading } = useAuth();
  if (loading) return null;
  return user?.role === "admin" ? <Outlet /> : <Navigate to="/" replace />;
}

function SupportRoute() {
  const { user, loading } = useAuth();
  if (loading) return null;
  return user?.role === "support" ? <Outlet /> : <Navigate to="/" replace />;
}

function TicketListRoute() {
  const { user } = useAuth();
  return user?.role === "support" ? <Navigate to="/tickets/queue" replace /> : <TicketsPage />;
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <BrowserRouter>
          <AuthProvider>
            <Routes>
              <Route element={<PublicRoute />}>
                <Route path="/login" element={<AuthPage />} />
              </Route>
              <Route element={<ProtectedRoute />}>
                <Route element={<AppLayout />}>
                  <Route index element={<RoleDashboard />} />
                  <Route path="/tickets" element={<TicketListRoute />} />
                  <Route path="/tickets/:ticketId" element={<TicketDetailPage />} />
                  <Route path="/notifications" element={<NotificationsPage />} />
                  <Route path="/profile" element={<ProfilePage />} />
                  <Route element={<SupportRoute />}>
                    <Route path="/tickets/queue" element={<TicketsPage key="queue" mode="queue" />} />
                    <Route path="/tickets/mine" element={<TicketsPage key="mine" mode="mine" />} />
                  </Route>
                  <Route element={<AdminRoute />}>
                    <Route path="/categories" element={<CategoriesPage />} />
                    <Route path="/users" element={<UsersPage />} />
                  </Route>
                </Route>
              </Route>
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </AuthProvider>
        </BrowserRouter>
      </ThemeProvider>
    </QueryClientProvider>
  );
}
