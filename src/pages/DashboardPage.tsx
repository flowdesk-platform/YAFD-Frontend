import { useQuery } from "@tanstack/react-query";
import { ArrowRight, Bell, CheckCircle2, Clock3, TicketCheck } from "lucide-react";
import { Link } from "react-router-dom";
import { Card, PageLoading, Badge } from "../components/ui";
import { notificationsApi, ticketsApi } from "../lib/api";

const statusLabel = { open: "Новое", in_progress: "В работе", closed: "Закрыто" };
const statusTone = { open: "blue", in_progress: "amber", closed: "green" } as const;

export default function DashboardPage() {
  const tickets = useQuery({ queryKey: ["ticket-summary"], queryFn: ticketsApi.summary });
  const notifications = useQuery({ queryKey: ["notifications"], queryFn: notificationsApi.list });

  if (tickets.isLoading) return <PageLoading />;
  if (tickets.isError) return <Card className="p-6 text-sm text-red-600">Не удалось загрузить сводку обращений</Card>;
  if (!tickets.data) return <Card className="p-6 text-sm text-red-600">Сводка обращений недоступна</Card>;
  const items = tickets.data.recent;
  const unread = notifications.data?.filter((n) => !n.is_read).length ?? 0;
  const open = tickets.data.open;
  const progress = tickets.data.in_progress;

  return (
    <div className="space-y-6">
      <div><h1 className="text-2xl font-semibold">Обзор</h1><p className="mt-1 text-sm text-slate-500">Сводка по обращениям и уведомлениям</p></div>
      <div className="grid gap-4 md:grid-cols-3">
        <Card className="p-5"><div className="flex items-center justify-between"><div><div className="text-sm text-slate-500">Новые обращения</div><div className="mt-2 text-3xl font-semibold">{open}</div></div><div className="grid h-11 w-11 place-items-center rounded-lg bg-blue-50 text-blue-600 dark:bg-blue-950"><TicketCheck /></div></div></Card>
        <Card className="p-5"><div className="flex items-center justify-between"><div><div className="text-sm text-slate-500">В работе</div><div className="mt-2 text-3xl font-semibold">{progress}</div></div><div className="grid h-11 w-11 place-items-center rounded-lg bg-amber-50 text-amber-600 dark:bg-amber-950"><Clock3 /></div></div></Card>
        <Card className="p-5"><div className="flex items-center justify-between"><div><div className="text-sm text-slate-500">Непрочитанные</div><div className="mt-2 text-3xl font-semibold">{unread}</div></div><div className="grid h-11 w-11 place-items-center rounded-lg bg-indigo-50 text-indigo-600 dark:bg-indigo-950"><Bell /></div></div></Card>
      </div>
      <Card>
        <div className="flex h-14 items-center border-b border-slate-200 px-5 dark:border-slate-800"><h2 className="font-semibold">Последние обращения</h2><Link to="/tickets" className="ml-auto flex items-center text-sm font-medium text-indigo-600">Все обращения <ArrowRight className="ml-1" size={16} /></Link></div>
        {items.length === 0 ? (
          <div className="grid h-48 place-items-center text-sm text-slate-500"><div className="text-center"><CheckCircle2 className="mx-auto mb-2 text-slate-400" /><p>Обращений пока нет</p></div></div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {items.slice(0, 6).map((ticket) => (
              <Link key={ticket.id} to={`/tickets/${ticket.id}`} className="flex items-center px-5 py-4 hover:bg-slate-50 dark:hover:bg-slate-800/50">
                <div className="min-w-0 flex-1"><div className="truncate text-sm font-medium">{ticket.title}</div><div className="mt-1 text-xs text-slate-500">{new Date(ticket.updated_at).toLocaleString("ru-RU")}</div></div>
                <Badge tone={statusTone[ticket.status]}>{statusLabel[ticket.status]}</Badge>
              </Link>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
