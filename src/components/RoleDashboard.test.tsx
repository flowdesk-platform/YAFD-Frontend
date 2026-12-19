import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import RoleDashboard from "./RoleDashboard";

vi.mock("../pages/DashboardPage", () => ({
  default: () => <div>Общий обзор</div>,
}));

vi.mock("../pages/UserOverviewPage", () => ({
  default: () => <div>Мои обращения</div>,
}));

vi.mock("../pages/SupportOverviewPage", () => ({
  default: () => <div>Обзор поддержки</div>,
}));

describe("обзор с учётом роли", () => {
  afterEach(cleanup);

  it("показывает отдельную страницу обычному пользователю", () => {
    render(<RoleDashboard role="user" />);
    expect(screen.getByText("Мои обращения")).toBeTruthy();
    expect(screen.queryByText("Общий обзор")).toBeNull();
  });

  it("сохраняет административный обзор для администратора", () => {
    render(<RoleDashboard role="admin" />);
    expect(screen.getByText("Общий обзор")).toBeTruthy();
    expect(screen.queryByText("Мои обращения")).toBeNull();
  });

  it("показывает отдельный обзор сотруднику поддержки", () => {
    render(<RoleDashboard role="support" />);
    expect(screen.getByText("Обзор поддержки")).toBeTruthy();
    expect(screen.queryByText("Общий обзор")).toBeNull();
  });
});
