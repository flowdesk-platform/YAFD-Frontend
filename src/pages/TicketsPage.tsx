import Pagination from "../components/Pagination";
import { useEffect, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { Plus, Search } from "lucide-react";
import { Link, Navigate, useLocation, useSearchParams } from "react-router-dom";
import { z } from "zod";
import { useAuth } from "../lib/auth";
import { Badge, Button, Card, Field, Input, PageLoading, Select, Textarea } from "../components/ui";
import { errorMessage, ticketsApi } from "../lib/api";
import type { TicketPriority, TicketStatus } from "../types";

const schema = z.object({
  title: z.string().min(1, "Введите тему обращения").max(200),
  description: z.string().min(1, "Опишите проблему"),
  status: z.enum(["open", "in_progress", "closed"]).optional(),
  priority: z.enum(["low", "medium", "high"]),
  ticket_category_id: z.coerce.number().positive("Выберите категорию"),
});

const statusLabel = { open: "Новое", in_progress: "В работе", closed: "Закрыто" };
const priorityLabel = { low: "Низкий", medium: "Средний", high: "Высокий" };
const statusTone = { open: "blue", in_progress: "amber", closed: "green" } as const;
const pageSize = 30;
type TicketView = "all" | "queue" | "mine";

export default function TicketsPage({ mode = "all" }: { mode?: TicketView }) {
  const { user } = useAuth();
  const canSetInitialStatus = user?.role === "admin";
  const canCreate = user?.role === "user" || user?.role === "admin";
  const [searchParams, setSearchParams] = useSearchParams();
  const { state } = useLocation();
  const [page, setPage] = useState(0);
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  useEffect(() => {
    const timer = window.setTimeout(() => setQuery(search.trim()), 300);
    return () => window.clearTimeout(timer);
  }, [search]);
  const [statusFilter, setStatusFilter] = useState<TicketStatus | "all">("all");
  const [priorityFilter, setPriorityFilter] = useState<TicketPriority | "all">("all");
  const [creating, setCreating] = useState(() => searchParams.get("create") === "1");
  const [error, setError] = useState("");
  const queryClient = useQueryClient();
  const filters = {
    limit: pageSize + 1,
    skip: page * pageSize,
    q: query,
    ...(statusFilter === "all" ? {} : { status: statusFilter }),
    ...(priorityFilter === "all" ? {} : { priority: priorityFilter }),
  };
  const tickets = useQuery({
    queryKey: ["tickets", mode, filters],
    refetchInterval: mode === "all" ? false : 20000,
    queryFn: () =>
      mode === "queue"
        ? ticketsApi.queue(filters)
        : mode === "mine"
        ? ticketsApi.mine(filters)
        : ticketsApi.list(filters.limit, filters.skip, query),
  });
  const categories = useQuery({
    queryKey: ["categories"],
    queryFn: ticketsApi.categories,
    enabled: canCreate && creating,
  });
  const form = useForm({
    resolver: zodResolver(schema),
    defaultValues: {
      title: "",
      description: "",
      ...(canSetInitialStatus ? { status: "open" as TicketStatus } : {}),
      priority: "medium" as TicketPriority,
      ticket_category_id: 0,
    },
  });
  const create = useMutation({
    mutationFn: ticketsApi.create,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["tickets"] });
      queryClient.invalidateQueries({ queryKey: ["ticket-summary"] });
      setCreating(false);
      setSearchParams({}, { replace: true });
      form.reset();
    },
    onError: (reason) => setError(errorMessage(reason)),
  });
  const take = useMutation({
    mutationFn: ticketsApi.take,
    onSuccess: () => {
      setError("");
      if (page && tickets.data?.length === 1) setPage(page - 1);
      queryClient.invalidateQueries({ queryKey: ["tickets"] });
      queryClient.invalidateQueries({ queryKey: ["ticket-summary"] });
    },
    onError: (reason) => {
      setError(errorMessage(reason));
      queryClient.invalidateQueries({ queryKey: ["tickets"] });
    },
  });

  if (mode === "all" && user?.role === "support") {
    return <Navigate to="/tickets/queue" replace />;
  }

  const filtered = (tickets.data ?? []).slice(0, pageSize);
  const title = mode === "queue" ? "Очередь обращений" : mode === "mine" ? "Мои обращения" : "Обращения";

  return (
    <div className="space-y-6">
      <div className="flex items-center">
        <div>
          <h1 className="text-2xl font-semibold">{title}</h1>
          <p className="mt-1 text-sm text-slate-500">
            {mode === "queue"
              ? "Неназначенные обращения вашей линии"
              : mode === "mine"
              ? "Обращения, назначенные вам"
              : "Обращения службы поддержки"}
          </p>
        </div>
        {canCreate && (
          <Button className="ml-auto" onClick={() => setCreating(true)}>
            <Plus size={17} />
            Создать обращение
          </Button>
        )}
      </div>
      {state?.notice && <Card className="p-4 text-sm text-green-700">{state.notice}</Card>}
      {creating && canCreate && (
        <Card className="p-5">
          <div className="mb-4 flex items-center">
            <h2 className="font-semibold">Новое обращение</h2>
            <Button
              variant="ghost"
              className="ml-auto h-8"
              onClick={() => {
                setCreating(false);
                setSearchParams({}, { replace: true });
              }}
            >
              Отменить
            </Button>
          </div>
          <form
            onSubmit={form.handleSubmit((values) => create.mutate(values))}
            className="grid gap-4 md:grid-cols-2"
          >
            <Field label="Тема" error={form.formState.errors.title?.message}>
              <Input {...form.register("title")} placeholder="Кратко опишите вопрос" />
            </Field>
            <Field label="Категория" error={form.formState.errors.ticket_category_id?.message}>
              <Select {...form.register("ticket_category_id")}>
                <option value={0}>Выберите категорию</option>
                {categories.data?.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name}
                  </option>
                ))}
              </Select>
            </Field>
            <div className="md:col-span-2">
              <Field label="Описание" error={form.formState.errors.description?.message}>
                <Textarea
                  rows={4}
                  {...form.register("description")}
                  placeholder="Опишите проблему и шаги воспроизведения"
                />
              </Field>
            </div>
            <Field label="Приоритет" error={form.formState.errors.priority?.message}>
              <Select {...form.register("priority")}>
                <option value="low">Низкий</option>
                <option value="medium">Средний</option>
                <option value="high">Высокий</option>
              </Select>
            </Field>
            {canSetInitialStatus && (
              <Field label="Статус" error={form.formState.errors.status?.message}>
                <Select {...form.register("status")}>
                  <option value="open">Новое</option>
                  <option value="in_progress">В работе</option>
                  <option value="closed">Закрыто</option>
                </Select>
              </Field>
            )}
            {error && <div className="md:col-span-2 text-sm text-red-600">{error}</div>}
            <div className="md:col-span-2 flex justify-end">
              <Button type="submit" disabled={create.isPending}>
                {create.isPending ? "Создание…" : "Создать"}
              </Button>
            </div>
          </form>
        </Card>
      )}
      <Card>
        <div className="flex flex-wrap items-center gap-3 border-b border-slate-200 px-4 py-2 dark:border-slate-800">
          <div className="relative w-full max-w-sm">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
            <Input
              value={search}
              maxLength={200}
              onChange={(event) => {
                setPage(0);
                setSearch(event.target.value);
              }}
              className="pl-9"
              placeholder="Поиск обращений"
            />
          </div>
          {mode !== "all" && (
            <>
              <Select
                aria-label="Фильтр по статусу"
                className="w-40"
                value={statusFilter}
                onChange={(event) => {
                  setPage(0);
                  setStatusFilter(event.target.value as TicketStatus | "all");
                }}
              >
                <option value="all">Любой статус</option>
                <option value="open">Новое</option>
                <option value="in_progress">В работе</option>
                {mode === "mine" && <option value="closed">Закрыто</option>}
              </Select>
              <Select
                aria-label="Фильтр по приоритету"
                className="w-40"
                value={priorityFilter}
                onChange={(event) => {
                  setPage(0);
                  setPriorityFilter(event.target.value as TicketPriority | "all");
                }}
              >
                <option value="all">Любой приоритет</option>
                <option value="low">Низкий</option>
                <option value="medium">Средний</option>
                <option value="high">Высокий</option>
              </Select>
            </>
          )}
        </div>
        {error && <div className="border-b border-red-100 px-4 py-2 text-sm text-red-600">{error}</div>}
        {tickets.isLoading ? (
          <div className="p-4">
            <PageLoading />
          </div>
        ) : tickets.isError ? (
          <div className="p-6 text-sm text-red-600">{errorMessage(tickets.error)}</div>
        ) : filtered.length === 0 ? (
          <div className="grid h-48 place-items-center text-sm text-slate-500">Обращения не найдены</div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {filtered.map((ticket) => (
              <div
                key={ticket.id}
                className="flex items-center gap-3 px-5 py-4 hover:bg-slate-50 dark:hover:bg-slate-800/50"
              >
                <Link to={`/tickets/${ticket.id}`} className="flex min-w-0 flex-1 items-center">
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-semibold">{ticket.title}</div>
                    <div className="mt-1 flex flex-wrap gap-2 text-xs text-slate-500">
                      <span>{new Date(ticket.updated_at).toLocaleString("ru-RU")}</span>
                      <span>•</span>
                      <span>{priorityLabel[ticket.priority]}</span>
                      <span>•</span>
                      <span>Линия {ticket.support_level}</span>
                      <span>•</span>
                      <span>
                        Исполнитель:{" "}
                        {ticket.assigned_to
                          ? `${ticket.assigned_to.fname ?? ""} ${ticket.assigned_to.lname ?? ""}`.trim() ||
                            ticket.assigned_to_id
                          : "не назначен"}
                      </span>
                    </div>
                  </div>
                  <Badge tone={statusTone[ticket.status]}>{statusLabel[ticket.status]}</Badge>
                </Link>
                {mode === "queue" && ticket.status !== "closed" && !ticket.archived && (
                  <Button
                    variant="secondary"
                    disabled={take.isPending}
                    onClick={() => take.mutate(ticket.id)}
                  >
                    Взять в работу
                  </Button>
                )}
              </div>
            ))}
          </div>
        )}
      </Card>
      <Pagination
        page={page}
        setPage={setPage}
        busy={tickets.isFetching}
        hasNext={(tickets.data?.length ?? 0) > pageSize}
      />
    </div>
  );
}
