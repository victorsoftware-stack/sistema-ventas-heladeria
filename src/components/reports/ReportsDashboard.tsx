"use client";

import { useState } from "react";
import {
  AlertTriangle,
  DollarSign,
  Receipt,
  Settings,
  ShieldAlert,
  TrendingUp,
} from "lucide-react";
import { useI18n } from "@/i18n/provider";

interface ReportsProps {
  summary: {
    today: {
      orderCount: number;
      totalRevenueCents: number;
      averageTicketCents: number;
      byMethod: Record<string, number>;
    };
    lowStockProducts: Array<{
      id: string;
      sku: string;
      nameEs: string;
      nameEn: string;
      stock: number;
      minStock: number;
      emoji: string;
    }>;
    topItems: Array<{
      productId: string;
      productNameEs: string;
      productNameEn: string;
      unitsSold: number;
      revenueCents: number;
    }>;
  };
  auditLogs: Array<{
    id: string;
    actorEmail: string;
    action: string;
    resource: string;
    status: string;
    ipAddress: string;
    createdAt: string;
  }>;
  settings: {
    storeName: string;
    currency: string;
    taxRateBps: number;
  };
  isAdmin: boolean;
}

export function ReportsDashboard({
  summary,
  auditLogs,
  settings,
  isAdmin,
}: ReportsProps) {
  const { locale, t, formatMoney } = useI18n();
  const [currency, setCurrency] = useState(settings.currency);
  const [taxPct, setTaxPct] = useState((settings.taxRateBps / 100).toFixed(1));
  const [savedMsg, setSavedMsg] = useState("");

  async function handleSaveSettings(e: React.FormEvent) {
    e.preventDefault();
    setSavedMsg("");
    const taxRateBps = Math.round(Number.parseFloat(taxPct || "0") * 100);
    const res = await fetch("/api/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ currency, taxRateBps }),
    });
    if (res.ok) {
      setSavedMsg(t.reports.saved);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">{t.reports.title}</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          {t.reports.subtitle}
        </p>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-rose-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs text-slate-500 mb-2">
            <span>{t.reports.todayRevenue}</span>
            <DollarSign className="h-4 w-4 text-rose-500" />
          </div>
          <p className="text-2xl font-bold">
            {formatMoney(summary.today.totalRevenueCents, currency)}
          </p>
        </div>

        <div className="rounded-2xl border border-rose-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs text-slate-500 mb-2">
            <span>{t.reports.todayOrders}</span>
            <Receipt className="h-4 w-4 text-teal-500" />
          </div>
          <p className="text-2xl font-bold">{summary.today.orderCount}</p>
        </div>

        <div className="rounded-2xl border border-rose-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs text-slate-500 mb-2">
            <span>{t.reports.avgTicket}</span>
            <TrendingUp className="h-4 w-4 text-indigo-500" />
          </div>
          <p className="text-2xl font-bold">
            {formatMoney(summary.today.averageTicketCents, currency)}
          </p>
        </div>

        <div className="rounded-2xl border border-rose-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs text-slate-500 mb-2">
            <span>{t.reports.lowStockCount}</span>
            <AlertTriangle className="h-4 w-4 text-amber-500" />
          </div>
          <p className="text-2xl font-bold">{summary.lowStockProducts.length}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Top Products */}
        <div className="rounded-2xl border border-rose-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3 shadow-xs">
          <h2 className="font-bold text-base">{t.reports.topProducts}</h2>
          <div className="space-y-2">
            {summary.topItems.map((item) => (
              <div
                key={item.productId}
                className="flex items-center justify-between text-sm py-2 border-b border-slate-100 dark:border-slate-800 last:border-0"
              >
                <div>
                  <p className="font-medium">
                    {locale === "es" ? item.productNameEs : item.productNameEn}
                  </p>
                  <p className="text-xs text-slate-400">
                    {item.unitsSold} {t.reports.units}
                  </p>
                </div>
                <span className="font-bold">
                  {formatMoney(item.revenueCents, currency)}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Low Stock + Store Settings */}
        <div className="space-y-6">
          <div className="rounded-2xl border border-rose-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3 shadow-xs">
            <h2 className="font-bold text-base">{t.reports.lowStockList}</h2>
            <div className="space-y-2">
              {summary.lowStockProducts.map((p) => (
                <div
                  key={p.id}
                  className="flex items-center justify-between text-sm py-1.5"
                >
                  <span>
                    {p.emoji} {locale === "es" ? p.nameEs : p.nameEn}
                  </span>
                  <span className="rounded-lg bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300 px-2 py-0.5 text-xs font-bold">
                    {p.stock} / {p.minStock}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {isAdmin && (
            <form
              onSubmit={handleSaveSettings}
              className="rounded-2xl border border-rose-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3 shadow-xs"
            >
              <div className="flex items-center gap-2">
                <Settings className="h-4 w-4 text-rose-500" />
                <h2 className="font-bold text-base">{t.reports.settingsTitle}</h2>
              </div>
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div>
                  <label className="font-semibold block mb-1">
                    {t.reports.currency}
                  </label>
                  <select
                    value={currency}
                    onChange={(e) => setCurrency(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2"
                  >
                    <option value="USD">USD ($)</option>
                    <option value="COP">COP ($)</option>
                  </select>
                </div>
                <div>
                  <label className="font-semibold block mb-1">
                    {t.reports.taxRate}
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    min="0"
                    max="30"
                    value={taxPct}
                    onChange={(e) => setTaxPct(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2"
                  />
                </div>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-xs text-emerald-600 font-medium">
                  {savedMsg}
                </span>
                <button
                  type="submit"
                  className="rounded-xl bg-rose-500 hover:bg-rose-600 text-white px-4 py-2 text-xs font-bold cursor-pointer"
                >
                  {t.reports.saveSettings}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>

      {/* Audit Log (ADMIN only) */}
      {isAdmin && (
        <div className="rounded-2xl border border-rose-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-x-auto shadow-xs">
          <div className="px-5 py-4 border-b border-rose-100 dark:border-slate-800 flex items-center gap-2">
            <ShieldAlert className="h-5 w-5 text-rose-500" />
            <h2 className="font-bold text-base">{t.reports.auditLog}</h2>
          </div>
          <table className="w-full text-left text-xs">
            <thead className="bg-rose-50/50 dark:bg-slate-800/60 text-slate-500 uppercase">
              <tr>
                <th className="px-4 py-2.5">{t.sales.date}</th>
                <th className="px-4 py-2.5">{t.reports.actor}</th>
                <th className="px-4 py-2.5">{t.reports.action}</th>
                <th className="px-4 py-2.5">{t.reports.resource}</th>
                <th className="px-4 py-2.5">{t.reports.result}</th>
                <th className="px-4 py-2.5">{t.reports.ip}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {auditLogs.map((log) => (
                <tr key={log.id}>
                  <td className="px-4 py-2.5 text-slate-500">
                    {new Date(log.createdAt).toLocaleString()}
                  </td>
                  <td className="px-4 py-2.5">{log.actorEmail}</td>
                  <td className="px-4 py-2.5 font-mono font-semibold">{log.action}</td>
                  <td className="px-4 py-2.5 font-mono">{log.resource}</td>
                  <td className="px-4 py-2.5">
                    <span
                      className={`rounded px-1.5 py-0.5 font-bold ${
                        log.status === "SUCCESS"
                          ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300"
                          : "bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300"
                      }`}
                    >
                      {log.status}
                    </span>
                  </td>
                  <td className="px-4 py-2.5 font-mono text-slate-400">
                    {log.ipAddress}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
