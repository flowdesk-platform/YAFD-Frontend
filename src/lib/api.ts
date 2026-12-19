import axios, { AxiosError } from "axios";
import type {
  AssignmentHistory,
  ChatMessage,
  Notification,
  Profile,
  SessionView,
  StatusHistory,
  Ticket,
  TicketCategory,
  TicketPriority,
  TicketStatus,
  TicketSummary,
  TokenPair,
} from "../types";

const baseURL = (import.meta.env.VITE_API_BASE_URL as string | undefined) || "";
export const api = axios.create({ baseURL, headers: { "Content-Type": "application/json" } });

export function getAccessToken() {
  return localStorage.getItem("flowdesk.access");
}

export function getRefreshToken() {
  return localStorage.getItem("flowdesk.refresh");
}

export function saveTokens(tokens: TokenPair) {
  localStorage.setItem("flowdesk.access", tokens.access_token);
  localStorage.setItem("flowdesk.refresh", tokens.refresh_token);
}

export function clearTokens() {
  localStorage.removeItem("flowdesk.access");
  localStorage.removeItem("flowdesk.refresh");
}

api.interceptors.request.use((config) => {
  const token = getAccessToken();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// A page can issue several queries at once. Rotating a refresh token twice
// revokes the whole session, so only one request may perform the rotation.
let refreshing: Promise<void> | null = null;

async function rotate(expired: string) {
  const refresh = async () => {
    const refreshToken = getRefreshToken();
    if (!refreshToken || getAccessToken() !== expired) return;
    const { data } = await axios.post<TokenPair>(`${baseURL}/auth/refresh`, { refresh_token: refreshToken });
    if (getRefreshToken() !== refreshToken) return;
    saveTokens(data);
    window.dispatchEvent(new Event("flowdesk:refreshed"));
  };
  if (navigator.locks) await navigator.locks.request("flowdesk-refresh", refresh);
  else await refresh();
}

api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const config = error.config as (typeof error.config & { _retry?: boolean }) | undefined;
    if (
      error.response?.status !== 401 ||
      !config ||
      config._retry ||
      !getRefreshToken() ||
      config.url === "/auth/login"
    )
      throw error;
    config._retry = true;
    const expired = String(config.headers.Authorization ?? "").replace(/^Bearer /, "");
    if (expired && getAccessToken() === expired) {
      try {
        refreshing ??= rotate(expired).finally(() => {
          refreshing = null;
        });
        await refreshing;
      } catch (reason) {
        if (axios.isAxiosError(reason) && reason.response?.status === 401 && getAccessToken() === expired) {
          clearTokens();
          window.location.assign("/login");
        }
        throw reason;
      }
    }
    if (!getAccessToken()) throw error;
    return api.request(config);
  }
);

export function errorMessage(error: unknown): string {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data as { detail?: unknown } | undefined;
    if (typeof data?.detail === "string") return data.detail;
  }
  return "Произошла ошибка. Повторите попытку.";
}

export type UserChanges = Pick<Profile, "version"> &
  Partial<Pick<Profile, "role" | "support_level" | "is_active">>;
type UserFilters = Partial<Pick<Profile, "role" | "support_level" | "is_active">>;
type TicketFilters = {
  status?: TicketStatus;
  priority?: TicketPriority;
  limit?: number;
  skip?: number;
  q?: string;
};

export const authApi = {
  register: (data: { email: string; password: string; fname: string; lname: string }) =>
    api.post<Profile>("/auth/register", data).then((r) => r.data),
  login: (data: { email: string; password: string }) =>
    api.post<TokenPair>("/auth/login", data).then((r) => r.data),
  me: () => api.get<Profile>("/auth/me").then((r) => r.data),
  logout: () => {
    const refreshToken = getRefreshToken();
    return api.post("/auth/logout", refreshToken ? { refresh_token: refreshToken } : {}).finally(clearTokens);
  },
  sessions: () => api.get<SessionView[]>("/auth/sessions").then((r) => r.data),
  revokeSession: (id: string) => api.delete(`/auth/sessions/${id}`),
  users: (limit = 100, skip = 0, filters: UserFilters = {}) =>
    api.get<Profile[]>("/users", { params: { limit, skip, ...filters } }).then((r) => r.data),
  updateUser: (id: string, data: UserChanges) => api.patch<Profile>(`/users/${id}`, data).then((r) => r.data),
};

export async function supportEmployees(level: Ticket["support_level"]) {
  const staff: Profile[] = [];
  const limit = 100;
  for (;;) {
    const page = await authApi.users(limit, staff.length, {
      role: "support",
      support_level: level,
      is_active: true,
    });
    staff.push(...page);
    if (page.length < limit) return staff;
  }
}

export const ticketsApi = {
  list: (limit = 100, skip = 0, q = "") =>
    api.get<Ticket[]>("/tickets", { params: { limit, skip, q } }).then((r) => r.data),
  queue: (filters: TicketFilters) =>
    api.get<Ticket[]>("/tickets/queue", { params: filters }).then((r) => r.data),
  mine: (filters: TicketFilters) =>
    api.get<Ticket[]>("/tickets/mine", { params: filters }).then((r) => r.data),
  summary: () => api.get<TicketSummary>("/tickets/summary").then((r) => r.data),
  detail: (id: string) => api.get<Ticket>(`/tickets/${id}`).then((r) => r.data),
  create: (data: {
    title: string;
    description: string;
    status?: TicketStatus;
    priority: TicketPriority;
    ticket_category_id: number;
  }) => api.post<Ticket>("/tickets", data).then((r) => r.data),
  update: (
    id: string,
    data: { title?: string; description?: string; priority?: TicketPriority; ticket_category_id?: number }
  ) => api.patch<Ticket>(`/tickets/${id}`, data).then((r) => r.data),
  archive: (id: string) => api.delete(`/tickets/${id}`),
  setStatus: (id: string, status: TicketStatus) =>
    api.patch<StatusHistory>(`/tickets/${id}/status`, { status }).then((r) => r.data),
  take: (id: string) => api.post<Ticket>(`/tickets/${id}/take`).then((r) => r.data),
  assign: (id: string, assigned_to_id: string | null) =>
    api.patch<Ticket>(`/tickets/${id}/assignment`, { assigned_to_id }).then((r) => r.data),
  setSupportLevel: (id: string, support_level: Ticket["support_level"]) =>
    api.patch<Ticket>(`/tickets/${id}/support-level`, { support_level }).then((r) => r.data),
  escalate: (id: string, support_level: Ticket["support_level"], reason: string) =>
    api.post<Ticket>(`/tickets/${id}/escalate`, { support_level, reason }).then((r) => r.data),
  history: (id: string) => api.get<StatusHistory[]>(`/tickets/${id}/status-history`).then((r) => r.data),
  assignmentHistory: (id: string) =>
    api.get<AssignmentHistory[]>(`/tickets/${id}/assignment-history`).then((r) => r.data),
  categories: () => api.get<TicketCategory[]>("/ticket-categories").then((r) => r.data),
  createCategory: (data: { name: string; description?: string }) =>
    api.post<TicketCategory>("/ticket-categories", data).then((r) => r.data),
  updateCategory: (id: number, data: { name?: string; description?: string | null }) =>
    api.patch<TicketCategory>(`/ticket-categories/${id}`, data).then((r) => r.data),
  deleteCategory: (id: number) => api.delete(`/ticket-categories/${id}`),
};

export const chatApi = {
  history: (ticketId: string, limit = 100, skip = 0) =>
    api.get<ChatMessage[]>(`/tickets/${ticketId}/messages`, { params: { limit, skip } }).then((r) => r.data),
};

export const notificationsApi = {
  list: () => api.get<Notification[]>("/notifications/").then((r) => r.data),
  markRead: (id: string) => api.patch(`/notifications/${id}/read`).then((r) => r.data),
};
