import { useContext } from "react";
import { ThemeContext } from "./theme-context";

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) throw new Error("Провайдер темы не подключён");
  return context;
}
