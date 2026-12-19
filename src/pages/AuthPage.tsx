import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../lib/auth";
import { authApi, errorMessage } from "../lib/api";
import { Button, Field, Input } from "../components/ui";

const formSchema = z.object({
  fname: z.string().optional(),
  lname: z.string().optional(),
  email: z.string().email("Введите корректный адрес электронной почты"),
  password: z.string().min(1),
});

export default function AuthPage() {
  const [mode, setMode] = useState<"login" | "register">("login");
  const [serverError, setServerError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();
  const form = useForm({
    resolver: zodResolver(formSchema),
  });

  const submit = async (values: Record<string, string>) => {
    setServerError("");
    if (mode === "register" && (!values.fname?.trim() || !values.lname?.trim())) {
      setServerError("Введите имя и фамилию");
      return;
    }
    if (mode === "register" && values.password.length < 8) {
      setServerError("Пароль должен содержать минимум 8 символов");
      return;
    }
    setSubmitting(true);
    try {
      if (mode === "register") {
        await authApi.register({
          fname: values.fname,
          lname: values.lname,
          email: values.email,
          password: values.password,
        });
      }
      const tokens = await authApi.login({ email: values.email, password: values.password });
      await login(tokens);
      navigate("/", { replace: true });
    } catch (error) {
      setServerError(errorMessage(error));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="grid min-h-screen place-items-center bg-slate-50 px-4 dark:bg-slate-950">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-xl shadow-slate-200/50 dark:border-slate-800 dark:bg-slate-900 dark:shadow-none">
        <div className="mb-8 flex items-center gap-3">
          <div className="grid h-11 w-11 place-items-center rounded-xl bg-indigo-600 text-sm font-bold text-white">FD</div>
          <div><h1 className="text-xl font-semibold">FlowDesk</h1><p className="text-sm text-slate-500">Служба поддержки</p></div>
        </div>
        <div className="mb-6 grid grid-cols-2 rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
          <button type="button" onClick={() => { setMode("login"); form.reset(); }} className={`h-9 rounded-md text-sm font-medium ${mode === "login" ? "bg-white shadow-sm dark:bg-slate-700" : "text-slate-500"}`}>Вход</button>
          <button type="button" onClick={() => { setMode("register"); form.reset(); }} className={`h-9 rounded-md text-sm font-medium ${mode === "register" ? "bg-white shadow-sm dark:bg-slate-700" : "text-slate-500"}`}>Регистрация</button>
        </div>
        <form onSubmit={form.handleSubmit(submit)} className="space-y-4">
          {mode === "register" && (
            <div className="grid grid-cols-2 gap-3">
              <Field label="Имя" error={form.formState.errors.fname?.message as string}>
                <Input {...form.register("fname")} autoComplete="given-name" />
              </Field>
              <Field label="Фамилия" error={form.formState.errors.lname?.message as string}>
                <Input {...form.register("lname")} autoComplete="family-name" />
              </Field>
            </div>
          )}
          <Field label="Электронная почта" error={form.formState.errors.email?.message as string}>
            <Input type="email" {...form.register("email")} autoComplete="email" placeholder="name@example.com" />
          </Field>
          <Field label="Пароль" error={form.formState.errors.password?.message as string}>
            <Input type="password" {...form.register("password")} autoComplete={mode === "login" ? "current-password" : "new-password"} placeholder="••••••••" />
          </Field>
          {serverError && <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-300">{serverError}</div>}
          <Button type="submit" className="w-full" disabled={submitting}>{submitting ? "Пожалуйста, подождите…" : mode === "login" ? "Войти" : "Создать аккаунт"}</Button>
        </form>
      </div>
    </div>
  );
}
