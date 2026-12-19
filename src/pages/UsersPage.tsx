import Pagination from "../components/Pagination";
import { useState } from "react";
import { isAxiosError } from "axios";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Save } from "lucide-react";
import { useAuth } from "../lib/auth";
import { Badge, Button, Card, Select } from "../components/ui";
import { authApi, errorMessage, type UserChanges } from "../lib/api";
import type { Profile, SupportLevel, UserRole } from "../types";

const pageSize = 30;

type UserDraft = {
  original: Profile;
  role: UserRole;
  support_level: SupportLevel;
  is_active: boolean;
};

const roleLabel: Record<UserRole, string> = {
  user: "Пользователь",
  support: "Поддержка",
  admin: "Администратор",
};

const levels: SupportLevel[] = ["L1", "L2", "L3"];

function initialDraft(user: Profile): UserDraft {
  return {
    original: user,
    role: user.role,
    support_level: user.support_level ?? "L1",
    is_active: user.is_active,
  };
}

function changesFor(draft: UserDraft): UserChanges {
  const { original, role, support_level, is_active } = draft;
  const changes: UserChanges = { version: original.version };
  if (role !== original.role) changes.role = role;
  if (role === "support" && support_level !== original.support_level) {
    changes.support_level = support_level;
  }
  if (is_active !== original.is_active) changes.is_active = is_active;
  return changes;
}

export default function UsersPage() {
  const { user: currentUser } = useAuth();
  const [drafts, setDrafts] = useState<Record<string, UserDraft>>({});
  const [error, setError] = useState("");
  const queryClient = useQueryClient();
  const [page, setPage] = useState(0);
  const users = useQuery({
    queryKey: ["users", page],
    queryFn: () => authApi.users(pageSize + 1, page * pageSize),
  });
  const reload = (id: string) => {
    setDrafts((current) => {
      const next = { ...current };
      delete next[id];
      return next;
    });
    return queryClient.invalidateQueries({ queryKey: ["users"] });
  };
  const save = useMutation({
    mutationFn: ({ id, draft }: { id: string; draft: UserDraft }) =>
      authApi.updateUser(id, changesFor(draft)),
    onSuccess: (_, { id }) => {
      setError("");
      return reload(id);
    },
    onError: (reason, { id }) => {
      if (isAxiosError(reason) && reason.response?.status === 409) {
        setError("Данные сотрудника уже изменились. Проверьте обновлённую запись перед сохранением.");
        return reload(id);
      }
      setError(errorMessage(reason));
    },
  });

  const updateDraft = (user: Profile, changes: Partial<UserDraft>) => {
    setDrafts((current) => ({
      ...current,
      [user.id]: { ...(current[user.id] ?? initialDraft(user)), ...changes },
    }));
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Пользователи и поддержка</h1>
        <p className="mt-1 text-sm text-slate-500">Управление ролями, линиями поддержки и доступом</p>
      </div>
      {error && <Card className="p-4 text-sm text-red-600">{error}</Card>}
      <Card>
        {users.isLoading ? (
          <div className="p-6 text-sm text-slate-500">Загрузка пользователей…</div>
        ) : users.isError ? (
          <div className="p-6 text-sm text-red-600">{errorMessage(users.error)}</div>
        ) : !users.data?.length ? (
          <div className="p-6 text-sm text-slate-500">Пользователи не найдены</div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {users.data.slice(0, pageSize).map((user) => {
              const draft = drafts[user.id] ?? initialDraft(user);
              const changed = Object.keys(changesFor(draft)).length > 1;
              return (
                <div key={user.id} className="flex flex-wrap items-center gap-3 px-5 py-4">
                  <div className="min-w-52 flex-1">
                    <div className="font-medium">
                      {user.fname} {user.lname}
                    </div>
                    <div className="mt-1 text-sm text-slate-500">{user.email}</div>
                  </div>
                  <Select
                    aria-label={`Роль: ${user.email}`}
                    className="w-44"
                    value={draft.role}
                    disabled={currentUser?.id === user.id || save.isPending}
                    onChange={(event) => {
                      const role = event.target.value as UserRole;
                      updateDraft(user, {
                        role,
                        support_level: role === "support" ? draft.support_level : "L1",
                      });
                    }}
                  >
                    {Object.entries(roleLabel).map(([role, label]) => (
                      <option key={role} value={role}>
                        {label}
                      </option>
                    ))}
                  </Select>
                  {draft.role === "support" ? (
                    <Select
                      aria-label={`Линия поддержки: ${user.email}`}
                      className="w-28"
                      value={draft.support_level}
                      disabled={save.isPending}
                      onChange={(event) =>
                        updateDraft(user, { support_level: event.target.value as SupportLevel })
                      }
                    >
                      {levels.map((level) => (
                        <option key={level} value={level}>
                          {level}
                        </option>
                      ))}
                    </Select>
                  ) : (
                    <div className="w-28 text-sm text-slate-400">Без линии</div>
                  )}
                  <button
                    className="rounded-full"
                    type="button"
                    aria-label={`${user.is_active ? "Отключить" : "Включить"} ${user.email}`}
                    disabled={currentUser?.id === user.id || save.isPending}
                    onClick={() => updateDraft(user, { is_active: !draft.is_active })}
                  >
                    <Badge tone={draft.is_active ? "green" : "red"}>
                      {draft.is_active ? "Активен" : "Отключён"}
                    </Badge>
                  </button>
                  <Button
                    variant="secondary"
                    disabled={!changed || save.isPending}
                    onClick={() => save.mutate({ id: user.id, draft })}
                  >
                    <Save size={16} />
                    Сохранить
                  </Button>
                </div>
              );
            })}
          </div>
        )}
      </Card>
      <Pagination
        page={page}
        setPage={setPage}
        busy={users.isFetching}
        hasNext={(users.data?.length ?? 0) > pageSize}
      />
    </div>
  );
}
