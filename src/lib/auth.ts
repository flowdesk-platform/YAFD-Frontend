import { createContext, useContext } from "react";
import type { Profile, TokenPair } from "../types";

interface AuthContextValue {
  user: Profile | null;
  loading: boolean;
  login: (tokens: TokenPair) => Promise<void>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

export const AuthContext = createContext<AuthContextValue | null>(null);

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error("Контекст авторизации недоступен");
  return value;
}
