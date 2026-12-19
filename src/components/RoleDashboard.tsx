import type { UserRole } from "../types";
import DashboardPage from "../pages/DashboardPage";
import SupportOverviewPage from "../pages/SupportOverviewPage";
import UserOverviewPage from "../pages/UserOverviewPage";

export default function RoleDashboard({ role }: { role: UserRole }) {
  if (role === "user") return <UserOverviewPage />;
  if (role === "support") return <SupportOverviewPage />;
  return <DashboardPage />;
}
