import { useQuery } from "@tanstack/react-query";
import { ArrowRight, CheckCircle2, CircleDot, Clock3, Plus, TicketCheck } from "lucide-react";
import { Link } from "react-router-dom";
import { Badge, Card, PageLoading } from "../components/ui";
import { ticketsApi } from "../lib/api";

const statusLabel = { open: "Новое", in_progress: "В работе", closed: "Завершено" };
const statusTone = { open: "blue", in_progress: "amber", closed: "green" } as const;

export default function UserOverviewPage() {
  const summary = useQuery({ queryKey: ["ticket-summary"], queryFn: ticketsApi.summary });

  if (summary.isLoading) return <PageLoading />;
  if (summary.isError) return <Card className="p-6 text-sm text-red-600">Не удалось загрузить ваши обращения</Card>;
  if (!summary.data) return <Card className="p-6 text-sm text-red-600">Сводка обращений недоступна</Card>;

  const data = summary.data;
  const metrics = [
    { label: "Всего обращений", value: data.total, icon: TicketCheck, color: "text-indigo-600 bg-indigo-50 dark:bg-indigo-950" },
    { label: "Новые", value: data.open, icon: CircleDot, color: "text-blue-600 bg-blue-50 dark:bg-blue-950" },
    { label: "В работе", value: data.in_progress, icon: Clock3, color: "text-amber-600 bg-amber-50 dark:bg-amber-950" },
    { label: "Завершённые", value: data.closed, icon: CheckCircle2, color: "text-emerald-600 bg-emerald-50 dark:bg-emerald-950" },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <div><h1 className="text-2xl font-semibold">Мои обращения</h1><p className="mt-1 text-sm text-slate-500">Состояние и последние обновления ваших заявок</p></div>
        <Link to="/tickets?create=1" className="ml-auto inline-flex h-10 items-center gap-2 rounded-lg bg-indigo-600 px-4 text-sm font-medium text-white shadow-sm hover:bg-indigo-700"><Plus size={17} />Создать обращение</Link>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {metrics.map((metric) => <Card key={metric.label} className="p-5"><div className="flex items-center justify-between"><div><div className="text-sm text-slate-500">{metric.label}</div><div className="mt-2 text-3xl font-semibold">{metric.value}</div></div><div className={`grid h-11 w-11 place-items-center rounded-lg ${metric.color}`}><metric.icon size={20} /></div></div></Card>)}
      </div>
      <Card>
        <div className="flex h-14 items-center border-b border-slate-200 px-5 dark:border-slate-800"><h2 className="font-semibold">Недавние обращения</h2><Link to="/tickets" className="ml-auto flex items-center text-sm font-medium text-indigo-600">Все обращения <ArrowRight className="ml-1" size={16} /></Link></div>
        {data.recent.length === 0 ? (
          <div className="grid h-48 place-items-center text-sm text-slate-500"><div className="text-center"><CheckCircle2 className="mx-auto mb-2 text-slate-400" /><p>У вас пока нет обращений</p></div></div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {data.recent.map((ticket) => <Link key={ticket.id} to={`/tickets/${ticket.id}`} className="flex items-center px-5 py-4 hover:bg-slate-50 dark:hover:bg-slate-800/50"><div className="min-w-0 flex-1"><div className="truncate text-sm font-medium">{ticket.title}</div><div className="mt-1 text-xs text-slate-500">{new Date(ticket.created_at).toLocaleString("ru-RU")}</div></div><Badge tone={statusTone[ticket.status]}>{statusLabel[ticket.status]}</Badge></Link>)}
          </div>
        )}
      </Card>
    </div>
  );
}
