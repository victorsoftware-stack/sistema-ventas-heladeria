"use client";

import { useState } from "react";
import { Ban, Printer, Receipt, X } from "lucide-react";
import { useI18n } from "@/i18n/provider";

export interface SaleItemDto {
  id: string;
  productNameEs: string;
  productNameEn: string;
  quantity: number;
  unitPriceCents: number;
  lineTotalCents: number;
  notes: string;
}

export interface SaleDto {
  id: string;
  receiptNumber: string;
  subtotalCents: number;
  discountCents: number;
  taxCents: number;
  totalCents: number;
  amountPaidCents: number;
  changeCents: number;
  paymentMethod: string;
  status: string;
  customerName: string;
  currency: string;
  createdAt: string;
  items: SaleItemDto[];
}

export function SalesHistory({
  initialSales,
  isAdmin,
}: {
  initialSales: SaleDto[];
  isAdmin: boolean;
}) {
  const { locale, t, formatMoney } = useI18n();
  const [salesList, setSalesList] = useState<SaleDto[]>(initialSales);
  const [selected, setSelected] = useState<SaleDto | null>(null);

  async function handleVoid(sale: SaleDto) {
    if (!window.confirm(t.sales.confirmVoid)) return;
    const res = await fetch(`/api/sales/${sale.id}/void`, { method: "POST" });
    if (res.ok) {
      setSalesList((prev) =>
        prev.map((s) => (s.id === sale.id ? { ...s, status: "VOIDED" } : s))
      );
    }
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">{t.sales.title}</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          {t.sales.subtitle}
        </p>
      </div>

      <div className="rounded-2xl border border-rose-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-x-auto shadow-xs">
        {salesList.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-400">
            {t.sales.noSales}
          </div>
        ) : (
          <table className="w-full text-left text-sm">
            <thead className="border-b border-rose-100 dark:border-slate-800 bg-rose-50/50 dark:bg-slate-800/60 text-xs uppercase text-slate-500 dark:text-slate-400">
              <tr>
                <th className="px-4 py-3">{t.sales.receipt}</th>
                <th className="px-4 py-3 hidden sm:table-cell">{t.sales.date}</th>
                <th className="px-4 py-3 hidden md:table-cell">{t.sales.customer}</th>
                <th className="px-4 py-3">{t.sales.method}</th>
                <th className="px-4 py-3">{t.sales.total}</th>
                <th className="px-4 py-3">{t.sales.status}</th>
                <th className="px-4 py-3 text-right">{t.inventory.actions}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {salesList.map((s) => (
                <tr key={s.id} className="hover:bg-rose-50/30 dark:hover:bg-slate-800/40">
                  <td className="px-4 py-3 font-mono text-xs font-semibold">
                    {s.receiptNumber}
                  </td>
                  <td className="px-4 py-3 hidden sm:table-cell text-xs text-slate-500">
                    {new Date(s.createdAt).toLocaleString(
                      locale === "es" ? "es-CO" : "en-US"
                    )}
                  </td>
                  <td className="px-4 py-3 hidden md:table-cell text-xs">
                    {s.customerName || t.sales.walkIn}
                  </td>
                  <td className="px-4 py-3 text-xs font-medium">{s.paymentMethod}</td>
                  <td className="px-4 py-3 font-bold">
                    {formatMoney(s.totalCents, s.currency)}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`inline-flex rounded-lg px-2 py-0.5 text-xs font-bold ${
                        s.status === "COMPLETED"
                          ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300"
                          : "bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300"
                      }`}
                    >
                      {s.status === "COMPLETED" ? t.sales.completed : t.sales.voided}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right space-x-1">
                    <button
                      type="button"
                      onClick={() => setSelected(s)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <Receipt className="h-3.5 w-3.5" />
                      {t.sales.viewReceipt}
                    </button>
                    {isAdmin && s.status === "COMPLETED" && (
                      <button
                        type="button"
                        onClick={() => handleVoid(s)}
                        className="inline-flex items-center gap-1 rounded-lg border border-rose-200 dark:border-rose-800 px-2.5 py-1 text-xs font-medium text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950 cursor-pointer"
                      >
                        <Ban className="h-3.5 w-3.5" />
                        {t.sales.voidAction}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {selected && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-3xl bg-white dark:bg-slate-900 border border-rose-200 dark:border-slate-800 p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between no-print">
              <h2 className="font-bold text-base">{t.pos.receiptTitle}</h2>
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="border border-dashed border-slate-300 dark:border-slate-700 rounded-2xl p-4 space-y-2 text-xs">
              <p className="font-bold text-center">{selected.receiptNumber}</p>
              {selected.items.map((item) => (
                <div key={item.id} className="flex justify-between">
                  <span>
                    {item.quantity}x{" "}
                    {locale === "es" ? item.productNameEs : item.productNameEn}
                  </span>
                  <span className="font-semibold">
                    {formatMoney(item.lineTotalCents, selected.currency)}
                  </span>
                </div>
              ))}
              <div className="border-t border-dashed border-slate-300 dark:border-slate-700 pt-2 flex justify-between font-bold text-sm">
                <span>{t.pos.total}</span>
                <span>{formatMoney(selected.totalCents, selected.currency)}</span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => window.print()}
              className="no-print w-full inline-flex items-center justify-center gap-2 rounded-xl bg-rose-500 text-white py-2.5 text-xs font-bold cursor-pointer"
            >
              <Printer className="h-4 w-4" />
              {t.pos.printReceipt}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
