"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { motion } from "motion/react";
import { Orbit, KeyRound, Mail } from "lucide-react";
import { useStore } from "@/lib/store";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const iconClass = "pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-ink2";
const iconInputStyle = { paddingInlineStart: "2.25rem" };

export default function LoginPage() {
  const { login } = useStore();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const ok = await login(email, password);
    setBusy(false);
    if (ok) {
      router.replace("/dashboard");
    } else {
      setError("Неверный email или пароль.");
    }
  };

  return (
    <div className="relative z-10 flex min-h-screen">
      {/* brand panel */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.5 }}
        className="scene-panel relative m-4 hidden w-[46%] flex-col justify-between p-12 lg:flex"
      >
        <div className="relative flex items-center gap-3">
          <span className="flex size-10 items-center justify-center rounded-md bg-paper2/15">
            <Orbit className="size-6" />
          </span>
          <span className="font-display text-2xl font-bold">Averia</span>
        </div>
        <div className="relative space-y-6">
          <h1 className="text-[clamp(2.5rem,4vw,4.5rem)] leading-[1.06] font-bold tracking-[-.035em]">
            Успеваемость класса —<br />на одном экране
          </h1>
          <p className="max-w-md text-sm leading-relaxed opacity-85">
            Загрузите экспорт средних баллов, получите текущую аналитику
            и динамику к предыдущему срезу. Для классных руководителей
            и администрации школы.
          </p>
          <div className="flex gap-2">
            {(["bg-m5", "bg-m4", "bg-m3", "bg-m2"] as const).map((cls, i) => (
              <motion.span
                key={cls}
                initial={{ scaleX: 0 }}
                animate={{ scaleX: 1 }}
                transition={{ delay: 0.3 + i * 0.12, duration: 0.5 }}
                className={`h-2 w-16 origin-left rounded-sm ${cls}`}
              />
            ))}
          </div>
        </div>
        <p className="relative text-xs opacity-70">
          Персональные данные учеников · только для внутреннего использования школы
        </p>
      </motion.div>

      {/* form panel */}
      <div className="flex min-w-0 flex-1 items-center justify-center px-6 py-12">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.1 }}
          className="glass-surface w-full max-w-md space-y-7 p-7 sm:p-10"
        >
          <div className="space-y-1 lg:hidden">
            <span className="flex items-center gap-2 text-2xl font-bold"><Orbit className="size-7 text-brand" />Averia</span>
            <p className="text-sm text-ink2">анализ успеваемости класса</p>
          </div>
          <div className="space-y-1">
            <h2 className="text-3xl font-bold tracking-tight">Вход для учителей</h2>
            <p className="text-sm text-ink2">
              Регистрация — по magic-link ссылке от администратора.
            </p>
          </div>

          <form onSubmit={submit} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="email">Email</Label>
              <div className="relative">
                <Mail aria-hidden="true" className={iconClass} />
                <Input
                  id="email"
                  type="email"
                  required
                  autoComplete="email"
                  placeholder="you@school.ru"
                  style={iconInputStyle}
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    setError("");
                  }}
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="password">Пароль</Label>
              <div className="relative">
                <KeyRound aria-hidden="true" className={iconClass} />
                <Input
                  id="password"
                  type="password"
                  required
                  autoComplete="current-password"
                  placeholder="••••••••"
                  style={iconInputStyle}
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    setError("");
                  }}
                />
              </div>
            </div>
            {error && (
              <motion.p
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                className="rounded-md bg-m2/10 px-3 py-2 text-sm text-m2"
                role="alert"
              >
                {error}
              </motion.p>
            )}
            <Button type="submit" className="w-full" disabled={busy}>
              {busy ? "Проверяем…" : "Войти"}
            </Button>
          </form>

          <div className="rounded-lg border border-rule2 bg-paper2 p-4">
            <p className="micro-label mb-3">Как войти</p>
            <p className="text-[13px] leading-relaxed text-ink2">
              Пароль выдаёт администратор школы. Учётная запись учителя создаётся
              по одноразовой ссылке-приглашению: откройте её, задайте имя и пароль —
              и класс станет доступен.
            </p>
            <p className="mt-3 text-[11px] leading-relaxed text-ink2">
              Пароли хранятся в Appwrite Auth. Сессия живёт в httpOnly-cookie,
              в браузере пароля нет.
            </p>
          </div>
        </motion.div>
      </div>
    </div>
  );
}
