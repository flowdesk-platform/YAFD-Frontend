import axios from "axios";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  api,
  authApi,
  supportEmployees,
  clearTokens,
  getAccessToken,
  getRefreshToken,
  saveTokens,
} from "./api";

describe("Хранилище токенов", () => {
  beforeEach(() => clearTokens());

  it("сохраняет и очищает токены аутентификации", () => {
    saveTokens({
      access_token: "access",
      refresh_token: "refresh",
      token_type: "bearer",
      expires_in: 3600,
    });

    expect(getAccessToken()).toBe("access");
    expect(getRefreshToken()).toBe("refresh");

    clearTokens();
    expect(getAccessToken()).toBeNull();
    expect(getRefreshToken()).toBeNull();
  });
});

it("объединяет одновременные запросы на обновление сессии", async () => {
  saveTokens({ access_token: "initial", refresh_token: "once", expires_in: 3600, token_type: "bearer" });
  const refresh = vi.spyOn(axios, "post").mockResolvedValue({
    data: { access_token: "next", refresh_token: "new", expires_in: 3600, token_type: "bearer" },
  });
  const adapter = api.defaults.adapter;
  try {
    api.defaults.adapter = async (config) => {
      if (config.headers.Authorization === "Bearer initial") {
        throw { config, response: { status: 401 } };
      }
      return { data: config.headers.Authorization, status: 200, statusText: "OK", headers: {}, config };
    };
    const results = await Promise.all([api.get("/tickets"), api.get("/notifications/")]);
    expect(results.map((r) => r.data)).toEqual(["Bearer next", "Bearer next"]);
    expect(refresh).toHaveBeenCalledTimes(1);
    expect(getRefreshToken()).toBe("new");
  } finally {
    refresh.mockRestore();
    api.defaults.adapter = adapter;
    clearTokens();
  }
});

it("выбирает сотрудников нужной линии со всех страниц", async () => {
  const agent = {
    id: "employee",
    fname: "Support",
    lname: "Test",
    version: 1,
    email: "staff@example.com",
    role: "support",
    support_level: "L2",
    is_active: true,
  } as const;
  const users = vi
    .spyOn(authApi, "users")
    .mockResolvedValueOnce(Array.from({ length: 100 }, (_, i) => ({ ...agent, id: String(i) })))
    .mockResolvedValueOnce([agent]);
  try {
    const staff = await supportEmployees("L2");
    expect(staff).toHaveLength(101);
    expect(staff.at(-1)).toEqual(agent);
    expect(users).toHaveBeenLastCalledWith(100, 100, {
      role: "support",
      support_level: "L2",
      is_active: true,
    });
  } finally {
    users.mockRestore();
  }
});
