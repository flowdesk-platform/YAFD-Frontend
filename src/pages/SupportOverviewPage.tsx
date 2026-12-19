import { useQuery } from "@tanstack/react-query";
import { ArrowRight, Clock3, Inbox, TicketCheck } from "lucide-react";
import { Link } from "react-router-dom";
import { useAuth } from "../lib/auth";
import { Card, PageLoading } from "../components/ui";
import { ticketsApi } from "../lib/api";

export default function SupportOverviewPage() {
  const { user } = useAuth();
  const summary = useQuery({ queryKey: ["ticket-summary"], queryFn: ticketsApi.summary });

  if (summary.isLoading) return <PageLoading />;
  if (summary.isError || !summary.data) {
    return <Card className="p-6 text-sm text-red-600">Не удалось загрузить очередь вашей линии</Card>;
  }

  const metrics = [
    { label: "Доступно в очереди и назначено вам", value: summary.data.total, icon: TicketCheck },
    { label: "Открытые обращения", value: summary.data.open, icon: Inbox },
    { label: "В работе", value: summary.data.in_progress, icon: Clock3 },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Поддержка {user?.support_level}</h1>
        <p className="mt-1 text-sm text-slate-500">Очередь вашей линии и обращения, назначенные вам</p>
      </div>
      <div className="grid gap-4 md:grid-cols-3">
        {metrics.map((metric) => (
          <Card key={metric.label} className="p-5">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-sm text-slate-500">{metric.label}</div>
                <div className="mt-2 text-3xl font-semibold">{metric.value}</div>
              </div>
              <metric.icon className="text-indigo-600" size={22} />
            </div>
          </Card>
        ))}
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <Link to="/tickets/queue" className="block">
          <Card className="flex items-center p-5 hover:border-indigo-400">
            <div><h2 className="font-semibold">Очередь обращений</h2><p className="mt-1 text-sm text-slate-500">Неназначенные обращения вашей линии</p></div>
            <ArrowRight className="ml-auto text-indigo-600" size={18} />
          </Card>
        </Link>
        <Link to="/tickets/mine" className="block">
          <Card className="flex items-center p-5 hover:border-indigo-400">
            <div><h2 className="font-semibold">Мои обращения</h2><p className="mt-1 text-sm text-slate-500">Обращения, назначенные вам</p></div>
            <ArrowRight className="ml-auto text-indigo-600" size={18} />
          </Card>
        </Link>
      </div>
    </div>
  );
}
