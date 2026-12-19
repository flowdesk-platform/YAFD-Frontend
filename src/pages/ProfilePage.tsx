import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { LogOut, Smartphone } from "lucide-react";
import { useAuth } from "../lib/auth";
import { Badge, Button, Card } from "../components/ui";
import { authApi } from "../lib/api";
import { useNavigate } from "react-router-dom";

export default function ProfilePage() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const sessions = useQuery({ queryKey: ["sessions"], queryFn: authApi.sessions });
  const revoke = useMutation({
    mutationFn: authApi.revokeSession,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["sessions"] }),
  });
  const signOut = async () => { await logout(); navigate("/login"); };

  return (
    <div className="space-y-6">
      <div><h1 className="text-2xl font-semibold">Профиль</h1><p className="mt-1 text-sm text-slate-500">Данные аккаунта и активные сеансы</p></div>
      <Card className="p-5">
        <div className="flex items-center gap-4"><div className="grid h-14 w-14 place-items-center rounded-full bg-indigo-100 text-lg font-semibold text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">{user?.fname?.[0]}{user?.lname?.[0]}</div><div><h2 className="font-semibold">{user?.fname} {user?.lname}</h2><p className="text-sm text-slate-500">{user?.email}</p></div><Badge tone={user?.is_active ? "green" : "red"}>{user?.is_active ? "Активен" : "Отключён"}</Badge></div>
        <dl className="mt-6 grid gap-4 border-t border-slate-200 pt-5 text-sm dark:border-slate-800 sm:grid-cols-2"><div><dt className="text-slate-500">Роль</dt><dd className="mt-1 font-medium">{user?.role === "admin" ? "Администратор" : user?.role === "support" ? "Специалист поддержки" : "Пользователь"}</dd></div>{user?.role === "support" && <div><dt className="text-slate-500">Линия поддержки</dt><dd className="mt-1 font-medium">{user.support_level}</dd></div>}<div><dt className="text-slate-500">Идентификатор</dt><dd className="mt-1 break-all font-medium">{user?.id}</dd></div></dl>
      </Card>
      <Card>
        <div className="flex h-14 items-center border-b border-slate-200 px-5 dark:border-slate-800"><h2 className="font-semibold">Активные сеансы</h2><Button variant="danger" className="ml-auto h-9" onClick={signOut}><LogOut size={16} />Выйти</Button></div>
        <div className="divide-y divide-slate-100 dark:divide-slate-800">{sessions.data?.map((session) => <div key={session.id} className="flex items-center px-5 py-4"><div className="grid h-9 w-9 place-items-center rounded-lg bg-slate-100 text-slate-600 dark:bg-slate-800"><Smartphone size={17} /></div><div className="ml-3 min-w-0 flex-1"><div className="text-sm font-medium">Сеанс входа</div><div className="mt-1 text-xs text-slate-500">Последняя активность: {new Date(session.last_used_at).toLocaleString("ru-RU")}</div></div><Button variant="secondary" className="h-9" onClick={() => revoke.mutate(session.id)} disabled={revoke.isPending}>Завершить</Button></div>)}</div>
      </Card>
    </div>
  );
}
