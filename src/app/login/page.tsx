"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { IceCreamCone, Lock, Mail, ShieldCheck } from "lucide-react";
import { signIn } from "@/lib/auth-client";
import { useI18n } from "@/i18n/provider";
import { ThemeLangControls } from "@/components/layout/ThemeLangControls";

export default function LoginPage() {
  const router = useRouter();
  const { t } = useI18n();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await signIn.email({
        email,
        password,
      });
      if (res.error) {
        setError(t.auth.invalidCredentials);
      } else {
        router.push("/");
        router.refresh();
      }
    } catch {
      setError(t.auth.invalidCredentials);
    } finally {
      setLoading(false);
    }
  }

  function fillAccount(demoEmail: string, demoPassword: string) {
    setEmail(demoEmail);
    setPassword(demoPassword);
    setError("");
  }

  return (
    <div className="min-h-screen flex flex-col justify-between bg-gradient-to-br from-rose-50 via-[#fffaf7] to-amber-50 dark:from-[#0f1117] dark:via-[#141824] dark:to-[#1b1626] p-4 sm:p-6">
      <div className="flex justify-between items-center max-w-5xl w-full mx-auto">
        <div className="flex items-center gap-2">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-rose-500 to-amber-500 text-white shadow-sm">
            <IceCreamCone className="h-5 w-5" />
          </span>
          <span className="font-bold text-lg tracking-tight">{t.brand}</span>
        </div>
        <ThemeLangControls />
      </div>

      <div className="mx-auto w-full max-w-md my-8">
        <div className="rounded-3xl border border-rose-200/80 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 p-6 sm:p-8 shadow-xl">
          <div className="text-center mb-6">
            <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-100 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400">
              <ShieldCheck className="h-7 w-7" />
            </div>
            <h1 className="text-2xl font-bold tracking-tight">{t.auth.title}</h1>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
              {t.auth.description}
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1.5">
                {t.auth.email}
              </label>
              <div className="relative">
                <Mail className="h-4 w-4 text-slate-400 absolute left-3.5 top-3.5" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  data-testid="login-email"
                  placeholder="admin@gelatopos.com"
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 pl-10 pr-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-rose-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1.5">
                {t.auth.password}
              </label>
              <div className="relative">
                <Lock className="h-4 w-4 text-slate-400 absolute left-3.5 top-3.5" />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  data-testid="login-password"
                  placeholder="••••••••••••"
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 pl-10 pr-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-rose-500"
                />
              </div>
            </div>

            {error && (
              <div
                role="alert"
                data-testid="login-error"
                className="rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 px-3.5 py-2.5 text-xs font-medium text-rose-700 dark:text-rose-300"
              >
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              data-testid="login-submit"
              className="w-full rounded-xl bg-gradient-to-r from-rose-500 to-amber-500 hover:from-rose-600 hover:to-amber-600 text-white font-semibold py-3 text-sm shadow-md transition disabled:opacity-60 cursor-pointer"
            >
              {loading ? t.auth.signingIn : t.auth.signIn}
            </button>
          </form>

          <div className="mt-6 pt-5 border-t border-slate-100 dark:border-slate-800">
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-2.5 text-center">
              {t.auth.demoTitle}
            </p>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                data-testid="fill-admin"
                onClick={() =>
                  fillAccount("admin@gelatopos.com", "AdminGelato2026!")
                }
                className="rounded-xl border border-rose-200 dark:border-slate-700 p-2.5 text-left hover:bg-rose-50 dark:hover:bg-slate-800 transition cursor-pointer"
              >
                <span className="block text-xs font-bold text-rose-600 dark:text-rose-400">
                  {t.auth.adminDemo}
                </span>
                <span className="block text-[11px] text-slate-500 truncate">
                  admin@gelatopos.com
                </span>
              </button>
              <button
                type="button"
                data-testid="fill-cashier"
                onClick={() =>
                  fillAccount("cajero@gelatopos.com", "CajeroGelato2026!")
                }
                className="rounded-xl border border-teal-200 dark:border-slate-700 p-2.5 text-left hover:bg-teal-50 dark:hover:bg-slate-800 transition cursor-pointer"
              >
                <span className="block text-xs font-bold text-teal-600 dark:text-teal-400">
                  {t.auth.cashierDemo}
                </span>
                <span className="block text-[11px] text-slate-500 truncate">
                  cajero@gelatopos.com
                </span>
              </button>
            </div>
          </div>
        </div>
      </div>

      <footer className="text-center text-xs text-slate-500 dark:text-slate-400">
        GelatoPOS · Next.js 16 · Neon Postgres · OWASP Hardened
      </footer>
    </div>
  );
}
