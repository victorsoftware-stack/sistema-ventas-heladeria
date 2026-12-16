"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import { es, type Dictionary } from "./es";
import { en } from "./en";

export type Locale = "es" | "en";

interface I18nContextValue {
  locale: Locale;
  t: Dictionary;
  setLocale: (loc: Locale) => void;
  toggleLocale: () => void;
  formatMoney: (cents: number, currency?: string) => string;
}

const I18nContext = createContext<I18nContextValue | null>(null);

const STORAGE_KEY = "gelatopos_locale";

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>("es");

  useEffect(() => {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved === "en" || saved === "es") {
      setLocaleState(saved);
      document.documentElement.lang = saved;
    }
  }, []);

  const setLocale = (loc: Locale) => {
    setLocaleState(loc);
    window.localStorage.setItem(STORAGE_KEY, loc);
    document.documentElement.lang = loc;
  };

  const toggleLocale = () => {
    setLocale(locale === "es" ? "en" : "es");
  };

  const formatMoney = (cents: number, currency = "USD") => {
    const amount = cents / 100;
    return new Intl.NumberFormat(locale === "es" ? "es-CO" : "en-US", {
      style: "currency",
      currency: currency === "COP" ? "COP" : "USD",
      minimumFractionDigits: currency === "COP" ? 0 : 2,
      maximumFractionDigits: currency === "COP" ? 0 : 2,
    }).format(amount);
  };

  const t = (locale === "en" ? en : es) as unknown as Dictionary;

  return (
    <I18nContext.Provider
      value={{ locale, t, setLocale, toggleLocale, formatMoney }}
    >
      {children}
    </I18nContext.Provider>
  );
}

export function useI18n() {
  const ctx = useContext(I18nContext);
  if (!ctx) {
    throw new Error("useI18n must be used inside I18nProvider");
  }
  return ctx;
}
