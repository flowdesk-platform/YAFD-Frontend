import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import UsersPage from "./UsersPage";

const mocks = vi.hoisted(() => ({
  users: vi.fn(),
  updateUser: vi.fn(),
}));

vi.mock("../lib/auth", () => ({
  useAuth: () => ({ user: { id: "admin-id", role: "admin" } }),
}));

vi.mock("../lib/api", () => ({
  authApi: {
    users: mocks.users,
    updateUser: mocks.updateUser,
  },
  errorMessage: () => "Ошибка",
}));

describe("управление пользователями", () => {
  afterEach(cleanup);

  it("сохраняет роль и уровень поддержки через API администрирования", async () => {
    mocks.users.mockResolvedValue([
      {
        id: "admin-id",
        email: "admin@example.com",
        fname: "Админ",
        lname: "FlowDesk",
        role: "admin",
        support_level: null,
        is_active: true,
      },
      {
        id: "staff-id",
        version: 4,
        email: "staff@example.com",
        fname: "Иван",
        lname: "Иванов",
        role: "user",
        support_level: null,
        is_active: true,
      },
    ]);
    mocks.updateUser.mockResolvedValue({});
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    render(
      <QueryClientProvider client={queryClient}>
        <UsersPage />
      </QueryClientProvider>
    );

    fireEvent.change(await screen.findByRole("combobox", { name: "Роль: staff@example.com" }), {
      target: { value: "support" },
    });
    fireEvent.change(screen.getByRole("combobox", { name: "Линия поддержки: staff@example.com" }), {
      target: { value: "L2" },
    });
    fireEvent.click(screen.getAllByRole("button", { name: "Сохранить" })[1]);

    await waitFor(() => {
      expect(mocks.updateUser).toHaveBeenCalledWith("staff-id", {
        version: 4,
        role: "support",
        support_level: "L2",
      });
    });
  });
});

it("отправляет только изменённую линию и перезагружает сотрудника при конфликте версий", async () => {
  const user = {
    id: "agent",
    email: "staff@example.com",
    role: "support",
    support_level: "L1",
    is_active: true,
    version: 2,
  };
  mocks.users
    .mockReset()
    .mockResolvedValueOnce([user])
    .mockResolvedValue([{ ...user, is_active: false, version: 3 }]);
  mocks.updateUser.mockRejectedValueOnce({ isAxiosError: true, response: { status: 409 } });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const view = render(
    <QueryClientProvider client={client}>
      <UsersPage />
    </QueryClientProvider>
  );
  fireEvent.change(await screen.findByLabelText("Линия поддержки: staff@example.com"), {
    target: { value: "L2" },
  });
  fireEvent.click(screen.getByText("Сохранить"));
  await screen.findByText("Отключён");
  expect(mocks.updateUser).toHaveBeenLastCalledWith("agent", { version: 2, support_level: "L2" });
  expect(screen.getByText(/Данные сотрудника уже изменились/)).toBeTruthy();
  expect((screen.getByLabelText("Линия поддержки: staff@example.com") as HTMLSelectElement).value).toBe("L1");
  view.unmount();
});
