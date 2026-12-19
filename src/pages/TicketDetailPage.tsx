import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Archive } from "lucide-react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useAuth } from "../lib/auth";
import { Badge, Button, Card, Field, Input, Select } from "../components/ui";
import { chatApi, errorMessage, supportEmployees, ticketsApi } from "../lib/api";
import type { SupportLevel, TicketStatus } from "../types";

const statusLabel = { open: "Новое", in_progress: "В работе", closed: "Закрыто" };
const statusTone = { open: "blue", in_progress: "amber", closed: "green" } as const;
const priorityLabel = { low: "Низкий", medium: "Средний", high: "Высокий" };
const assignmentActionLabel: Record<string, string> = {
  created: "Поступило в очередь",
  taken: "Взято в работу",
  assigned: "Назначен исполнитель",
  reassigned: "Исполнитель переназначен",
  unassigned: "Исполнитель снят",
  escalated: "Эскалировано",
  level_changed: "Изменена линия поддержки",
  migration: "Перенесено из предыдущей версии",
};

export default function TicketDetailPage() {
  const { ticketId = "" } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [escalationTarget, setEscalationTarget] = useState<SupportLevel | null>(null);
  const [escalationReason, setEscalationReason] = useState("");
  const [actionError, setActionError] = useState("");
  const bottomRef = useRef<HTMLDivElement | null>(null);

  const ticket = useQuery({
    queryKey: ["ticket", ticketId],
    queryFn: () => ticketsApi.detail(ticketId),
    enabled: !!ticketId,
  });
  const history = useQuery({
    queryKey: ["ticket-history", ticketId],
    queryFn: () => ticketsApi.history(ticketId),
    enabled: !!ticketId,
  });
  const chatHistory = useQuery({
    queryKey: ["chat", ticketId],
    queryFn: () => chatApi.history(ticketId),
    enabled: ticket.isSuccess,
    refetchInterval: (query) => (query.state.error ? false : 3000),
  });
  const messages = chatHistory.data ?? [];
  const socketError = chatHistory.isError ? "Не удалось обновить историю" : "Режим обновления истории";
  const isAdmin = user?.role === "admin";
  const isSupport = user?.role === "support";
  const assignmentHistory = useQuery({
    queryKey: ["assignment-history", ticketId],
    queryFn: () => ticketsApi.assignmentHistory(ticketId),
    enabled: !!ticketId && (isAdmin || isSupport),
  });
  const level = ticket.data?.support_level;
  const users = useQuery({
    queryKey: ["users", "support", level],
    queryFn: () => (level ? supportEmployees(level) : []),
    enabled: isAdmin && !!level,
  });

  useEffect(() => {
    if (chatHistory.data?.length) bottomRef.current?.scrollIntoView?.({ behavior: "smooth" });
  }, [chatHistory.data]);

  const setStatus = useMutation({
    mutationFn: (status: TicketStatus) => ticketsApi.setStatus(ticketId, status),
    onSuccess: () => {
      setActionError("");
      queryClient.invalidateQueries({ queryKey: ["ticket", ticketId] });
      queryClient.invalidateQueries({ queryKey: ["ticket-history", ticketId] });
      queryClient.invalidateQueries({ queryKey: ["tickets"] });
      queryClient.invalidateQueries({ queryKey: ["ticket-summary"] });
    },
    onError: (reason) => setActionError(errorMessage(reason)),
  });
  const archive = useMutation({
    mutationFn: () => ticketsApi.archive(ticketId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["tickets"] });
      queryClient.invalidateQueries({ queryKey: ["ticket-summary"] });
      navigate("/tickets");
    },
    onError: (reason) => setActionError(errorMessage(reason)),
  });
  const refreshTicket = () => {
    setActionError("");
    queryClient.invalidateQueries({ queryKey: ["ticket-history", ticketId] });
    queryClient.invalidateQueries({ queryKey: ["ticket", ticketId] });
    queryClient.invalidateQueries({ queryKey: ["tickets"] });
    queryClient.invalidateQueries({ queryKey: ["ticket-summary"] });
    queryClient.invalidateQueries({ queryKey: ["assignment-history", ticketId] });
  };
  const take = useMutation({
    mutationFn: () => ticketsApi.take(ticketId),
    onSuccess: refreshTicket,
    onError: (reason) => setActionError(errorMessage(reason)),
  });
  const assign = useMutation({
    mutationFn: (id: string | null) => ticketsApi.assign(ticketId, id),
    onSuccess: refreshTicket,
    onError: (reason) => setActionError(errorMessage(reason)),
  });
  const changeLevel = useMutation({
    mutationFn: (level: SupportLevel) => ticketsApi.setSupportLevel(ticketId, level),
    onSuccess: refreshTicket,
    onError: (reason) => setActionError(errorMessage(reason)),
  });
  const escalate = useMutation({
    mutationFn: (target: SupportLevel) => ticketsApi.escalate(ticketId, target, escalationReason.trim()),
    onSuccess: (moved) => {
      // The former assignee immediately loses access, including chat and history.
      queryClient.invalidateQueries({ queryKey: ["tickets"] });
      queryClient.invalidateQueries({ queryKey: ["ticket-summary"] });
      navigate("/tickets/mine", {
        replace: true,
        state: { notice: `Обращение передано на линию ${moved.support_level}` },
      });
    },
    onError: (reason) => setActionError(errorMessage(reason)),
  });

  if (ticket.isLoading)
    return <div className="h-64 animate-pulse rounded-xl bg-slate-100 dark:bg-slate-800" />;
  if (ticket.isError)
    return <Card className="p-8 text-center text-sm text-red-600">{errorMessage(ticket.error)}</Card>;
  const item = ticket.data;
  if (!item) return null;
  const canManage = !item.archived && (isAdmin || (isSupport && item.assigned_to_id === user?.id));
  const canTake =
    isSupport &&
    !item.archived &&
    item.status !== "closed" &&
    item.assigned_to_id === null &&
    item.support_level === user?.support_level;
  const escalationTargets: SupportLevel[] =
    user?.support_level === "L1" ? ["L2", "L3"] : user?.support_level === "L2" ? ["L3"] : [];
  const selectedEscalationTarget =
    escalationTargets.find((level) => level === escalationTarget) ?? escalationTargets[0];
  const assigneeName = item.assigned_to
    ? `${item.assigned_to.fname ?? ""} ${item.assigned_to.lname ?? ""}`.trim() || item.assigned_to_id
    : "Не назначен";

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Link
          to="/tickets"
          className="grid h-9 w-9 place-items-center rounded-lg border border-slate-200 bg-white text-slate-500 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900"
        >
          <ArrowLeft size={18} />
        </Link>
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-2xl font-semibold">{item.title}</h1>
          <p className="mt-1 text-xs text-slate-500">{item.id}</p>
        </div>
        <Badge tone={statusTone[item.status]}>{statusLabel[item.status]}</Badge>
      </div>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <Card className="flex min-h-[520px] flex-col">
          <div className="flex h-14 items-center border-b border-slate-200 px-5 dark:border-slate-800">
            <h2 className="font-semibold">Обсуждение</h2>
            <span className="ml-auto text-xs text-slate-500">{socketError || "Соединение установлено"}</span>
          </div>
          <div className="flex-1 space-y-3 overflow-y-auto p-5">
            {messages.length === 0 ? (
              <div className="grid h-full place-items-center text-sm text-slate-500">Сообщений пока нет</div>
            ) : (
              messages.map((chat) => (
                <div
                  key={chat.id}
                  className={`flex ${chat.author_id === user?.id ? "justify-end" : "justify-start"}`}
                >
                  <div
                    className={`max-w-[75%] rounded-xl px-3 py-2 text-sm ${
                      chat.author_id === user?.id
                        ? "bg-indigo-600 text-white"
                        : "bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-200"
                    }`}
                  >
                    <div className="whitespace-pre-wrap">{chat.content}</div>
                    <div
                      className={`mt-1 text-[10px] ${
                        chat.author_id === user?.id ? "text-indigo-100" : "text-slate-500"
                      }`}
                    >
                      {new Date(chat.created_at).toLocaleTimeString("ru-RU", {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </div>
                  </div>
                </div>
              ))
            )}
            <div ref={bottomRef} />
          </div>
        </Card>
        <div className="space-y-4">
          <Card className="p-5">
            <h2 className="mb-4 font-semibold">Сведения</h2>
            <dl className="space-y-3 text-sm">
              <div className="flex justify-between">
                <dt className="text-slate-500">Приоритет</dt>
                <dd>{priorityLabel[item.priority]}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-500">Исполнитель</dt>
                <dd className="max-w-40 truncate text-right">{assigneeName}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-500">Линия поддержки</dt>
                <dd>{item.support_level}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-500">Создано</dt>
                <dd>{new Date(item.created_at).toLocaleDateString("ru-RU")}</dd>
              </div>
            </dl>
            {item.archived && <p className="mt-3 text-sm text-slate-500">В архиве</p>}
            {actionError && <p className="mt-3 text-xs text-red-600">{actionError}</p>}
            {canTake && (
              <Button className="mt-4 w-full" onClick={() => take.mutate()} disabled={take.isPending}>
                Взять в работу
              </Button>
            )}
            {canManage && (
              <div className="mt-5 space-y-3 border-t border-slate-200 pt-4 dark:border-slate-800">
                <Field label="Статус">
                  <Select
                    value={item.status}
                    onChange={(e) => setStatus.mutate(e.target.value as TicketStatus)}
                    disabled={setStatus.isPending}
                  >
                    <option value="open">Новое</option>
                    <option value="in_progress">В работе</option>
                    <option value="closed">Закрыто</option>
                  </Select>
                </Field>
                {isAdmin && (
                  <>
                    <Field label="Исполнитель">
                      <Select
                        value={item.assigned_to_id ?? ""}
                        onChange={(event) => assign.mutate(event.target.value || null)}
                        disabled={assign.isPending || changeLevel.isPending || users.isLoading}
                      >
                        <option value="">Не назначен</option>
                        {users.data?.map((candidate) => (
                          <option key={candidate.id} value={candidate.id}>
                            {candidate.fname} {candidate.lname} — {candidate.support_level}
                          </option>
                        ))}
                        {item.assigned_to_id &&
                          !users.data?.some((candidate) => candidate.id === item.assigned_to_id) && (
                            <option disabled value={item.assigned_to_id}>
                              {assigneeName} (недоступен)
                            </option>
                          )}
                      </Select>
                    </Field>
                    {users.isError && (
                      <p className="text-sm text-red-600">Не удалось загрузить сотрудников линии</p>
                    )}
                    <Field label="Линия поддержки">
                      <Select
                        value={item.support_level}
                        onChange={(event) => changeLevel.mutate(event.target.value as SupportLevel)}
                        disabled={changeLevel.isPending || assign.isPending}
                      >
                        <option value="L1">L1</option>
                        <option value="L2">L2</option>
                        <option value="L3">L3</option>
                      </Select>
                    </Field>
                    <Button
                      variant="danger"
                      className="w-full"
                      onClick={() => archive.mutate()}
                      disabled={archive.isPending}
                    >
                      <Archive size={16} />
                      Архивировать
                    </Button>
                  </>
                )}
              </div>
            )}
            {isSupport && canManage && item.status !== "closed" && escalationTargets.length > 0 && (
              <div className="mt-5 space-y-3 border-t border-slate-200 pt-4 dark:border-slate-800">
                <h3 className="text-sm font-medium">Эскалация</h3>
                <Field label="Передать на линию">
                  <Select
                    value={selectedEscalationTarget}
                    onChange={(event) => setEscalationTarget(event.target.value as SupportLevel)}
                  >
                    {escalationTargets.map((level) => (
                      <option key={level} value={level}>
                        {level}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field label="Причина эскалации">
                  <Input
                    value={escalationReason}
                    onChange={(event) => setEscalationReason(event.target.value)}
                    maxLength={2000}
                  />
                </Field>
                <Button
                  className="w-full"
                  disabled={!escalationReason.trim() || escalate.isPending}
                  onClick={() => selectedEscalationTarget && escalate.mutate(selectedEscalationTarget)}
                >
                  Эскалировать
                </Button>
              </div>
            )}
          </Card>
          <Card className="p-5">
            <h2 className="mb-3 font-semibold">Описание</h2>
            <p className="whitespace-pre-wrap text-sm leading-6 text-slate-600 dark:text-slate-300">
              {item.description}
            </p>
          </Card>
          <Card className="p-5">
            <h2 className="mb-3 font-semibold">История статусов</h2>
            {history.isLoading ? (
              <div className="text-sm text-slate-500">Загрузка…</div>
            ) : (
              <div className="space-y-3">
                {history.data?.map((row) => (
                  <div key={row.id} className="text-xs">
                    <div className="font-medium">
                      {row.old_status ? `${statusLabel[row.old_status]} → ` : ""}
                      {statusLabel[row.new_status]}
                    </div>
                    <div className="mt-1 text-slate-500">
                      {new Date(row.created_at).toLocaleString("ru-RU")}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
          {(isAdmin || isSupport) && (
            <Card className="p-5">
              <h2 className="mb-3 font-semibold">История назначений и эскалаций</h2>
              {assignmentHistory.isLoading ? (
                <div className="text-sm text-slate-500">Загрузка…</div>
              ) : assignmentHistory.isError ? (
                <div className="text-sm text-red-600">{errorMessage(assignmentHistory.error)}</div>
              ) : (
                <div className="space-y-3">
                  {assignmentHistory.data?.map((row) => (
                    <div key={row.id} className="text-xs">
                      <div className="font-medium">
                        {assignmentActionLabel[row.action] ?? row.action}: {row.old_support_level ?? "—"} →{" "}
                        {row.new_support_level}
                      </div>
                      {(row.old_assigned_to_id || row.new_assigned_to_id) && (
                        <div className="mt-1 break-all text-slate-500">
                          Исполнитель: {row.old_assigned_to_id ?? "нет"} → {row.new_assigned_to_id ?? "нет"}
                        </div>
                      )}
                      {row.reason && <p className="mt-1 text-slate-600 dark:text-slate-300">{row.reason}</p>}
                      <div className="mt-1 text-slate-500">
                        {new Date(row.created_at).toLocaleString("ru-RU")}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
