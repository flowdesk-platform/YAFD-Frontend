import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bell, Check } from "lucide-react";
import { Link } from "react-router-dom";
import { Badge, Button, Card, PageLoading } from "../components/ui";
import { notificationsApi } from "../lib/api";

const typeLabel = {
  ticket_created: "Обращение создано",
  ticket_updated: "Обращение изменено",
  ticket_status_changed: "Статус изменён",
  ticket_assigned: "Назначение изменено",
  chat_message: "Новое сообщение",
};

export default function NotificationsPage() {
  const queryClient = useQueryClient();
  const notifications = useQuery({ queryKey: ["notifications"], queryFn: notificationsApi.list });
  const markRead = useMutation({
    mutationFn: notificationsApi.markRead,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["notifications"] }),
  });

  return (
    <div className="space-y-6">
      <div><h1 className="text-2xl font-semibold">Уведомления</h1><p className="mt-1 text-sm text-slate-500">События по вашим обращениям</p></div>
      <Card>
        {notifications.isLoading ? <div className="p-4"><PageLoading /></div> : notifications.data?.length === 0 ? (
          <div className="grid h-64 place-items-center text-sm text-slate-500"><div className="text-center"><Bell className="mx-auto mb-2" />Уведомлений нет</div></div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {notifications.data?.map((item) => (
              <div key={item.id} className={`flex items-start gap-4 px-5 py-4 ${item.is_read ? "" : "bg-indigo-50/40 dark:bg-indigo-950/20"}`}>
                <div className={`mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-lg ${item.is_read ? "bg-slate-100 text-slate-500 dark:bg-slate-800" : "bg-indigo-100 text-indigo-600 dark:bg-indigo-950 dark:text-indigo-300"}`}><Bell size={17} /></div>
                <div className="min-w-0 flex-1">{item.ticket_id ? <Link to={`/tickets/${item.ticket_id}`} className="text-sm font-semibold hover:text-indigo-600">{item.title}</Link> : <div className="text-sm font-semibold">{item.title}</div>}<p className="mt-1 text-sm text-slate-600 dark:text-slate-300">{item.message}</p><div className="mt-2 flex items-center gap-2"><Badge>{typeLabel[item.type]}</Badge><span className="text-xs text-slate-500">{new Date(item.created_at).toLocaleString("ru-RU")}</span></div></div>
                {!item.is_read && <Button variant="ghost" className="h-8 px-2" onClick={() => markRead.mutate(item.id)} disabled={markRead.isPending}><Check size={16} />Прочитано</Button>}
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
