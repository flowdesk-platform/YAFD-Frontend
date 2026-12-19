import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import TicketsPage from "./TicketsPage";

const mocks = vi.hoisted(() => ({
  list: vi.fn(),
  queue: vi.fn(),
  mine: vi.fn(),
  categories: vi.fn(),
  create: vi.fn(),
  take: vi.fn(),
  role: "user" as "user" | "support" | "admin",
}));

vi.mock("../lib/auth", () => ({
  useAuth: () => ({ user: { role: mocks.role, support_level: "L1" } }),
}));

vi.mock("../lib/api", () => ({
  errorMessage: () => "Ошибка",
  ticketsApi: {
    list: mocks.list,
    queue: mocks.queue,
    mine: mocks.mine,
    categories: mocks.categories,
    create: mocks.create,
    take: mocks.take,
  },
}));

function renderPage(mode: "all" | "queue" | "mine" = "all") {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <TicketsPage mode={mode} />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("форма создания обращения", () => {
  afterEach(cleanup);

  beforeEach(() => {
    mocks.role = "user";
    mocks.list.mockClear();
    mocks.queue.mockClear();
    mocks.mine.mockClear();
    mocks.categories.mockClear();
    mocks.create.mockClear();
    mocks.take.mockClear();
    mocks.list.mockResolvedValue([]);
    mocks.queue.mockResolvedValue([]);
    mocks.mine.mockResolvedValue([]);
    mocks.categories.mockResolvedValue([
      { id: 1, name: "Доступ", description: null, created_at: "", updated_at: "" },
    ]);
    mocks.create.mockResolvedValue({
      id: "ticket-id",
      title: "Не работает вход",
      description: "Нужна помощь",
      priority: "high",
      status: "open",
      created_at: "",
      updated_at: "",
    });
    mocks.take.mockResolvedValue({});
  });

  it("показывает приоритет, скрывает статус и не отправляет статус в API", async () => {
    renderPage();
    fireEvent.click(await screen.findByRole("button", { name: "Создать обращение" }));

    expect(screen.getByRole("combobox", { name: "Приоритет" })).toBeTruthy();
    expect(screen.queryByRole("combobox", { name: "Статус" })).toBeNull();

    fireEvent.change(screen.getByRole("textbox", { name: "Тема" }), {
      target: { value: "Не работает вход" },
    });
    await screen.findByRole("option", { name: "Доступ" });
    fireEvent.change(screen.getByRole("combobox", { name: "Категория" }), {
      target: { value: "1" },
    });
    fireEvent.change(screen.getByRole("textbox", { name: "Описание" }), {
      target: { value: "Нужна помощь" },
    });
    fireEvent.change(screen.getByRole("combobox", { name: "Приоритет" }), {
      target: { value: "high" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Создать" }));

    await waitFor(() => {
      expect(mocks.create).toHaveBeenCalled();
      expect(mocks.create.mock.calls[0][0]).toEqual({
        title: "Не работает вход",
        description: "Нужна помощь",
        priority: "high",
        ticket_category_id: 1,
      });
    });
  });

  it("показывает сотруднику поддержки его очередь и действие взятия", async () => {
    mocks.role = "support";
    mocks.queue.mockResolvedValue([{
      id: "ticket-id",
      title: "Нужна диагностика",
      description: "Ошибка устройства",
      priority: "high",
      status: "open",
      support_level: "L1",
      assigned_to_id: null,
      assigned_to: null,
      created_at: "",
      updated_at: "",
    }]);
    renderPage("queue");

    expect(await screen.findByText("Очередь обращений")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Создать обращение" })).toBeNull();
    expect(screen.getByRole("combobox", { name: "Фильтр по статусу" })).toBeTruthy();
    expect(screen.getByRole("combobox", { name: "Фильтр по приоритету" })).toBeTruthy();
    fireEvent.click(await screen.findByRole("button", { name: "Взять в работу" }));
    await waitFor(() => {
      expect(mocks.take.mock.calls[0]?.[0]).toBe("ticket-id");
    });
  });
});
