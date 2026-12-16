"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import {
  BarChart3,
  IceCreamCone,
  LogOut,
  Menu,
  Package,
  Receipt,
  ShoppingBag,
  X,
} from "lucide-react";
import { signOut } from "@/lib/auth-client";
import { useI18n } from "@/i18n/provider";
import { ThemeLangControls } from "./ThemeLangControls";

export interface AppUser {
  id: string;
  name: string;
  email: string;
  role: "ADMIN" | "CASHIER";
}

export function AppShell({
  user,
  children,
}: {
  user: AppUser;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { t } = useI18n();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems = [
    { href: "/", label: t.nav.pos, icon: ShoppingBag },
    { href: "/inventory", label: t.nav.inventory, icon: Package },
    { href: "/sales", label: t.nav.sales, icon: Receipt },
    { href: "/reports", label: t.nav.reports, icon: BarChart3 },
  ];

  async function handleLogout() {
    await signOut();
    router.push("/login");
    router.refresh();
  }

  return (
    <div className="min-h-screen overflow-x-hidden flex flex-col bg-[#fffaf7] dark:bg-[#0f1117] text-slate-900 dark:text-slate-100">
      <header className="no-print sticky top-0 z-40 border-b border-rose-200/70 dark:border-slate-800 bg-white/85 dark:bg-slate-900/90 backdrop-blur-md">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen((v) => !v)}
              className="md:hidden p-2 rounded-lg hover:bg-rose-50 dark:hover:bg-slate-800"
              aria-label="Menu"
            >
              {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
            <Link href="/" className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-rose-500 to-amber-500 text-white shadow-sm">
                <IceCreamCone className="h-5 w-5" />
              </span>
              <div className="leading-tight">
                <span className="font-bold text-base tracking-tight block">
                  {t.brand}
                </span>
                <span className="text-[11px] text-slate-500 dark:text-slate-400 hidden sm:block">
                  {t.subtitle}
                </span>
              </div>
            </Link>
          </div>

          <nav className="hidden md:flex items-center gap-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-sm font-medium transition ${
                    active
                      ? "bg-rose-500 text-white shadow-sm"
                      : "text-slate-600 dark:text-slate-300 hover:bg-rose-50 dark:hover:bg-slate-800"
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>

          <div className="flex items-center gap-2 sm:gap-3">
            <ThemeLangControls />
            <div className="hidden lg:flex flex-col items-end text-xs leading-tight px-2 border-l border-rose-200/70 dark:border-slate-700">
              <span className="font-semibold">{user.name}</span>
              <span className="text-[10px] uppercase tracking-wider px-1.5 py-0.5 rounded bg-rose-100 dark:bg-slate-800 text-rose-700 dark:text-rose-300 font-bold">
                {user.role}
              </span>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              data-testid="logout-button"
              title={t.nav.logout}
              className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200/80 dark:border-slate-700 px-3 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-rose-50 dark:hover:bg-slate-800 transition cursor-pointer"
            >
              <LogOut className="h-4 w-4" />
              <span className="hidden sm:inline">{t.nav.logout}</span>
            </button>
          </div>
        </div>

        {mobileOpen && (
          <nav className="md:hidden border-t border-rose-100 dark:border-slate-800 px-4 py-3 space-y-1 bg-white dark:bg-slate-900">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className={`flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-medium ${
                    active
                      ? "bg-rose-500 text-white"
                      : "text-slate-700 dark:text-slate-200 hover:bg-rose-50 dark:hover:bg-slate-800"
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>
        )}
      </header>

      <main className="flex-1 mx-auto w-full max-w-7xl px-4 sm:px-6 py-5">
        {children}
      </main>
    </div>
  );
}
