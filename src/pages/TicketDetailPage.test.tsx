import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import TicketDetailPage from "./TicketDetailPage";

const mocks = vi.hoisted(() => ({
  user: { id: "agent", role: "support", support_level: "L1" },
  detail: vi.fn(),
  assignments: vi.fn(),
  escalate: vi.fn(),
  employees: vi.fn(),
  assign: vi.fn(),
}));

vi.mock("../lib/auth", () => ({ useAuth: () => ({ user: mocks.user }) }));
vi.mock("../lib/api", () => ({
  errorMessage: () => "Ошибка",
  ticketsApi: {
    detail: mocks.detail,
    history: async () => [],
    assignmentHistory: mocks.assignments,
    escalate: mocks.escalate,
    assign: mocks.assign,
  },
  chatApi: { history: async () => [] },
  supportEmployees: mocks.employees,
}));

const ticket = {
  id: "ticket",
  title: "Обращение",
  status: "in_progress",
  priority: "medium",
  support_level: "L1",
  assigned_to_id: "agent",
  assigned_to: { fname: "Иван", lname: "Иванов" },
  archived: false,
  created_at: "2026-01-01",
};

function Destination() {
  const { state } = useLocation();
  return <div>{state.notice}</div>;
}

function openTicket() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={["/tickets/ticket"]}>
        <Routes>
          <Route path="/tickets/:ticketId" element={<TicketDetailPage />} />
          <Route path="/tickets/mine" element={<Destination />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.user.role = "support";
  mocks.detail.mockResolvedValue(ticket);
  mocks.assignments.mockResolvedValue([]);
});
afterEach(cleanup);

it("после эскалации уходит из карточки без повторного запроса закрытых данных", async () => {
  mocks.escalate.mockResolvedValue({ ...ticket, support_level: "L2", assigned_to_id: null });
  openTicket();
  fireEvent.change(await screen.findByLabelText("Причина эскалации"), { target: { value: "  Проверка  " } });
  fireEvent.click(screen.getByText("Эскалировать"));
  expect(await screen.findByText("Обращение передано на линию L2")).toBeTruthy();
  expect(mocks.escalate).toHaveBeenCalledWith("ticket", "L2", "Проверка");
  expect(mocks.detail).toHaveBeenCalledTimes(1);
  expect(mocks.assignments).toHaveBeenCalledTimes(1);
});

it("показывает недоступного исполнителя и позволяет снять его", async () => {
  mocks.user.role = "admin";
  mocks.employees.mockResolvedValue([]);
  mocks.assign.mockResolvedValue({});
  openTicket();
  const select = (await screen.findByRole("combobox", { name: "Исполнитель" })) as HTMLSelectElement;
  await waitFor(() => expect(select.disabled).toBe(false));
  expect(mocks.employees).toHaveBeenCalledWith("L1");
  expect(select.value).toBe("agent");
  fireEvent.change(select, { target: { value: "" } });
  await waitFor(() => expect(mocks.assign).toHaveBeenCalledWith("ticket", null));
});

it("не предлагает эскалацию закрытого обращения", async () => {
  mocks.detail.mockResolvedValue({ ...ticket, status: "closed" });
  openTicket();
  await screen.findByText("Сведения");
  expect(screen.queryByText("Эскалировать")).toBeNull();
});
