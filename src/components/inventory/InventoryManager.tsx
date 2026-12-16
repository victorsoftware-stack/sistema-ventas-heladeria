"use client";

import { useState } from "react";
import { Edit2, Plus, Trash2, X } from "lucide-react";
import { useI18n } from "@/i18n/provider";
import type { PosCategory, PosProduct } from "@/components/pos/PosTerminal";

export function InventoryManager({
  initialCategories,
  initialProducts,
  currency,
  isAdmin,
}: {
  initialCategories: PosCategory[];
  initialProducts: PosProduct[];
  currency: string;
  isAdmin: boolean;
}) {
  const { locale, t, formatMoney } = useI18n();
  const [products, setProducts] = useState<PosProduct[]>(initialProducts);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<PosProduct | null>(null);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    categoryId: initialCategories[0]?.id ?? "",
    sku: "",
    nameEs: "",
    nameEn: "",
    productType: "FLAVOR" as "FLAVOR" | "PRESENTATION" | "TOPPING" | "COMBO",
    price: "3.50",
    stock: "50",
    minStock: "10",
    emoji: "🍨",
    badgeColor: "#f43f5e",
  });

  function openCreate() {
    setEditing(null);
    setForm({
      categoryId: initialCategories[0]?.id ?? "",
      sku: "",
      nameEs: "",
      nameEn: "",
      productType: "FLAVOR",
      price: "3.50",
      stock: "50",
      minStock: "10",
      emoji: "🍨",
      badgeColor: "#f43f5e",
    });
    setError("");
    setModalOpen(true);
  }

  function openEdit(p: PosProduct) {
    setEditing(p);
    setForm({
      categoryId: p.categoryId,
      sku: p.sku,
      nameEs: p.nameEs,
      nameEn: p.nameEn,
      productType: p.productType as "FLAVOR" | "PRESENTATION" | "TOPPING" | "COMBO",
      price: (p.priceCents / 100).toFixed(2),
      stock: String(p.stock),
      minStock: String(p.minStock),
      emoji: p.emoji,
      badgeColor: p.badgeColor,
    });
    setError("");
    setModalOpen(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setSaving(true);
    try {
      const priceCents = Math.round(Number.parseFloat(form.price) * 100);
      const payload = {
        categoryId: form.categoryId,
        sku: form.sku.trim().toUpperCase(),
        nameEs: form.nameEs.trim(),
        nameEn: form.nameEn.trim(),
        productType: form.productType,
        priceCents,
        stock: Number.parseInt(form.stock, 10),
        minStock: Number.parseInt(form.minStock, 10),
        emoji: form.emoji || "🍨",
        badgeColor: form.badgeColor || "#f43f5e",
      };

      const url = editing ? `/api/products/${editing.id}` : "/api/products";
      const method = editing ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Error");
        return;
      }

      if (editing) {
        setProducts((prev) =>
          prev.map((p) => (p.id === editing.id ? data.product : p))
        );
      } else {
        setProducts((prev) => [data.product, ...prev]);
      }
      setModalOpen(false);
    } catch {
      setError("Network error");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(p: PosProduct) {
    const res = await fetch(`/api/products/${p.id}`, { method: "DELETE" });
    if (res.ok) {
      const data = await res.json();
      if (data.deleted) {
        setProducts((prev) => prev.filter((item) => item.id !== p.id));
      } else if (data.product) {
        setProducts((prev) =>
          prev.map((item) => (item.id === p.id ? data.product : item))
        );
      }
    }
  }

  const catMap = new Map(initialCategories.map((c) => [c.id, c]));

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">{t.inventory.title}</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {t.inventory.subtitle}
          </p>
        </div>
        {isAdmin ? (
          <button
            type="button"
            onClick={openCreate}
            data-testid="new-product-btn"
            className="inline-flex items-center gap-2 rounded-xl bg-rose-500 hover:bg-rose-600 text-white px-4 py-2.5 text-sm font-semibold shadow-sm cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            {t.inventory.newProduct}
          </button>
        ) : (
          <span className="text-xs text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-800 px-3 py-2 rounded-xl">
            {t.inventory.adminOnlyNote}
          </span>
        )}
      </div>

      <div className="rounded-2xl border border-rose-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-x-auto shadow-xs">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-rose-100 dark:border-slate-800 bg-rose-50/50 dark:bg-slate-800/60 text-xs uppercase text-slate-500 dark:text-slate-400">
            <tr>
              <th className="px-4 py-3">{t.inventory.sku}</th>
              <th className="px-4 py-3">{t.inventory.nameEs}</th>
              <th className="px-4 py-3 hidden md:table-cell">{t.inventory.category}</th>
              <th className="px-4 py-3">{t.inventory.price}</th>
              <th className="px-4 py-3">{t.inventory.stock}</th>
              <th className="px-4 py-3">{t.inventory.status}</th>
              {isAdmin && <th className="px-4 py-3 text-right">{t.inventory.actions}</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {products.map((p) => {
              const cat = catMap.get(p.categoryId);
              const low = p.stock <= p.minStock;
              return (
                <tr key={p.id} className="hover:bg-rose-50/30 dark:hover:bg-slate-800/40">
                  <td className="px-4 py-3 font-mono text-xs">{p.sku}</td>
                  <td className="px-4 py-3 font-medium">
                    <div className="flex items-center gap-2.5">
                      {p.imageUrl ? (
                        <img
                          src={p.imageUrl}
                          alt={locale === "es" ? p.nameEs : p.nameEn}
                          className="h-8 w-8 rounded-lg object-cover shrink-0 border border-slate-200 dark:border-slate-700"
                        />
                      ) : (
                        <span>{p.emoji}</span>
                      )}
                      <span>{locale === "es" ? p.nameEs : p.nameEn}</span>
                    </div>
                  </td>
                  <td className="px-4 py-3 hidden md:table-cell text-xs text-slate-500">
                    {cat ? (locale === "es" ? cat.nameEs : cat.nameEn) : "-"}
                  </td>
                  <td className="px-4 py-3 font-semibold">
                    {formatMoney(p.priceCents, currency)}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`inline-flex rounded-lg px-2 py-0.5 text-xs font-bold ${
                        low
                          ? "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300"
                          : "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300"
                      }`}
                    >
                      {p.stock}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-xs">
                    {p.active ? t.inventory.active : t.inventory.inactive}
                  </td>
                  {isAdmin && (
                    <td className="px-4 py-3 text-right space-x-1">
                      <button
                        type="button"
                        onClick={() => openEdit(p)}
                        className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 cursor-pointer"
                        title={t.inventory.edit}
                      >
                        <Edit2 className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(p)}
                        className="p-1.5 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950 text-rose-600 cursor-pointer"
                        title={t.inventory.delete}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleSave}
            className="w-full max-w-lg rounded-3xl bg-white dark:bg-slate-900 border border-rose-200 dark:border-slate-800 p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-bold text-lg">
                {editing ? t.inventory.edit : t.inventory.newProduct}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <label className="font-semibold block mb-1">{t.inventory.sku}</label>
                <input
                  required
                  value={form.sku}
                  onChange={(e) => setForm({ ...form, sku: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2"
                />
              </div>
              <div>
                <label className="font-semibold block mb-1">{t.inventory.category}</label>
                <select
                  value={form.categoryId}
                  onChange={(e) => setForm({ ...form, categoryId: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2"
                >
                  {initialCategories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {locale === "es" ? c.nameEs : c.nameEn}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="font-semibold block mb-1">{t.inventory.nameEs}</label>
                <input
                  required
                  value={form.nameEs}
                  onChange={(e) => setForm({ ...form, nameEs: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2"
                />
              </div>
              <div>
                <label className="font-semibold block mb-1">{t.inventory.nameEn}</label>
                <input
                  required
                  value={form.nameEn}
                  onChange={(e) => setForm({ ...form, nameEn: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2"
                />
              </div>
              <div>
                <label className="font-semibold block mb-1">{t.inventory.price}</label>
                <input
                  required
                  type="number"
                  step="0.01"
                  min="0.01"
                  value={form.price}
                  onChange={(e) => setForm({ ...form, price: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2"
                />
              </div>
              <div>
                <label className="font-semibold block mb-1">{t.inventory.stock}</label>
                <input
                  required
                  type="number"
                  min="0"
                  value={form.stock}
                  onChange={(e) => setForm({ ...form, stock: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2"
                />
              </div>
              <div>
                <label className="font-semibold block mb-1">{t.inventory.emoji}</label>
                <input
                  value={form.emoji}
                  onChange={(e) => setForm({ ...form, emoji: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2"
                />
              </div>
              <div>
                <label className="font-semibold block mb-1">{t.inventory.type}</label>
                <select
                  value={form.productType}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      productType: e.target.value as
                        | "FLAVOR"
                        | "PRESENTATION"
                        | "TOPPING"
                        | "COMBO",
                    })
                  }
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2"
                >
                  <option value="FLAVOR">FLAVOR</option>
                  <option value="PRESENTATION">PRESENTATION</option>
                  <option value="TOPPING">TOPPING</option>
                  <option value="COMBO">COMBO</option>
                </select>
              </div>
            </div>

            {error && (
              <p className="text-xs text-rose-600 font-medium">{error}</p>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-xl border border-slate-200 dark:border-slate-700 px-4 py-2 text-xs font-semibold"
              >
                {t.inventory.cancel}
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-xl bg-rose-500 hover:bg-rose-600 text-white px-5 py-2 text-xs font-bold cursor-pointer"
              >
                {t.inventory.save}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
