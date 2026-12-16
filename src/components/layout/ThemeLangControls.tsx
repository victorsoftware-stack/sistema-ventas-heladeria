"use client";

import { useEffect, useState } from "react";
import { useTheme } from "next-themes";
import { Languages, Moon, Sun } from "lucide-react";
import { useI18n } from "@/i18n/provider";

export function ThemeLangControls() {
  const { resolvedTheme, setTheme } = useTheme();
  const { locale, toggleLocale, t } = useI18n();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const isDark = mounted && resolvedTheme === "dark";

  return (
    <div className="flex items-center gap-2">
      <button
        type="button"
        data-testid="theme-toggle"
        onClick={() => setTheme(isDark ? "light" : "dark")}
        aria-label={t.theme.toggleLabel}
        title={isDark ? t.theme.day : t.theme.night}
        className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200/80 dark:border-slate-700 bg-white/90 dark:bg-slate-800/90 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 shadow-xs hover:bg-rose-50 dark:hover:bg-slate-700 transition cursor-pointer"
      >
        {isDark ? (
          <>
            <Sun className="h-4 w-4 text-amber-400" />
            <span className="hidden sm:inline">{t.theme.day}</span>
          </>
        ) : (
          <>
            <Moon className="h-4 w-4 text-indigo-600" />
            <span className="hidden sm:inline">{t.theme.night}</span>
          </>
        )}
      </button>

      <button
        type="button"
        data-testid="lang-toggle"
        onClick={toggleLocale}
        aria-label={t.lang.toggleLabel}
        title={t.lang.toggleLabel}
        className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200/80 dark:border-slate-700 bg-white/90 dark:bg-slate-800/90 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 shadow-xs hover:bg-rose-50 dark:hover:bg-slate-700 transition cursor-pointer"
      >
        <Languages className="h-4 w-4 text-rose-500 dark:text-rose-400" />
        <span>{locale.toUpperCase()}</span>
      </button>
    </div>
  );
}
