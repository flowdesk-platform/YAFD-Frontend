import { useState } from "react";
import { Bell, ChevronLeft, ChevronRight, FolderKanban, LayoutDashboard, LogOut, Moon, Sun, TicketCheck, UserRound, UsersRound } from "lucide-react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { useAuth } from "../lib/auth";
import { notificationsApi } from "../lib/api";
import { useQuery } from "@tanstack/react-query";
import { useTheme } from "./useTheme";

const nav = [
  { to: "/", label: "Обзор", icon: LayoutDashboard },
  { to: "/tickets", label: "Обращения", icon: TicketCheck, roles: ["user", "admin"] },
  { to: "/tickets/queue", label: "Очередь обращений", icon: TicketCheck, roles: ["support"] },
  { to: "/tickets/mine", label: "Мои обращения", icon: TicketCheck, roles: ["support"] },
  { to: "/notifications", label: "Уведомления", icon: Bell },
  { to: "/categories", label: "Категории", icon: FolderKanban, roles: ["admin"] },
  { to: "/users", label: "Пользователи", icon: UsersRound, roles: ["admin"] },
  { to: "/profile", label: "Профиль", icon: UserRound },
];

export default function AppLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [collapsed, setCollapsed] = useState(false);
  const { theme, toggleTheme } = useTheme();
  const dark = theme === "dark";
  const notifications = useQuery({ queryKey: ["notifications"], queryFn: notificationsApi.list });
  const unread = notifications.data?.filter((item) => !item.is_read).length ?? 0;

  const signOut = async () => {
    await logout();
    navigate("/login");
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <aside className={`fixed inset-y-0 left-0 z-20 flex flex-col border-r border-slate-200 bg-white transition-all dark:border-slate-800 dark:bg-slate-900 ${collapsed ? "w-16" : "w-64"}`}>
        <div className="flex h-16 items-center border-b border-slate-200 px-4 dark:border-slate-800">
          <div className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-indigo-600 text-sm font-bold text-white">FD</div>
          {!collapsed && <span className="ml-3 font-semibold">FlowDesk</span>}
          <button className="ml-auto rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800" onClick={() => setCollapsed((v) => !v)} aria-label={collapsed ? "Развернуть меню" : "Свернуть меню"}>
            {collapsed ? <ChevronRight size={18} /> : <ChevronLeft size={18} />}
          </button>
        </div>
        <nav className="flex-1 space-y-1 p-2">
          {nav.filter((item) => !item.roles || item.roles.includes(user?.role ?? "")).map((item) => (
            <NavLink key={item.to} to={item.to} end={item.to === "/"} className={({ isActive }) => `flex h-10 items-center rounded-lg px-3 text-sm font-medium transition ${isActive ? "bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300" : "text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"} ${collapsed ? "justify-center" : ""}`}>
              <item.icon size={18} />
              {!collapsed && <span className="ml-3">{item.label}</span>}
              {!collapsed && item.to === "/notifications" && unread > 0 && <span className="ml-auto rounded-full bg-indigo-600 px-2 py-0.5 text-xs text-white">{unread}</span>}
            </NavLink>
          ))}
        </nav>
        <div className="border-t border-slate-200 p-2 dark:border-slate-800">
          <button onClick={toggleTheme} className={`flex h-10 w-full items-center rounded-lg px-3 text-sm text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800 ${collapsed ? "justify-center" : ""}`}>
            {dark ? <Sun size={18} /> : <Moon size={18} />}
            {!collapsed && <span className="ml-3">{dark ? "Светлая тема" : "Тёмная тема"}</span>}
          </button>
          <button onClick={signOut} className={`mt-1 flex h-10 w-full items-center rounded-lg px-3 text-sm text-slate-600 hover:bg-red-50 hover:text-red-700 dark:text-slate-400 dark:hover:bg-red-950 dark:hover:text-red-300 ${collapsed ? "justify-center" : ""}`}>
            <LogOut size={18} />
            {!collapsed && <span className="ml-3">Выйти</span>}
          </button>
        </div>
      </aside>
      <main className={`min-h-screen transition-all ${collapsed ? "ml-16" : "ml-64"}`}>
        <header className="sticky top-0 z-10 flex h-16 items-center border-b border-slate-200 bg-white/90 px-6 backdrop-blur dark:border-slate-800 dark:bg-slate-900/90">
          <div>
            <div className="text-sm font-semibold">{user?.fname} {user?.lname}</div>
            <div className="text-xs text-slate-500">{user?.role === "admin" ? "Администратор" : user?.role === "support" ? `Специалист поддержки · ${user.support_level}` : "Пользователь"}</div>
          </div>
        </header>
        <div className="mx-auto max-w-7xl p-6">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
