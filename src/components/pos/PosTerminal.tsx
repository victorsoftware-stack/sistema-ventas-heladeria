"use client";

import { useMemo, useState } from "react";
import {
  Banknote,
  CheckCircle2,
  CreditCard,
  Minus,
  Plus,
  Printer,
  QrCode,
  Search,
  ShoppingCart,
  Trash2,
  X,
} from "lucide-react";
import { useI18n } from "@/i18n/provider";

export interface PosCategory {
  id: string;
  slug: string;
  nameEs: string;
  nameEn: string;
  sortOrder: number;
}

export interface PosProduct {
  id: string;
  categoryId: string;
  sku: string;
  nameEs: string;
  nameEn: string;
  descriptionEs: string;
  descriptionEn: string;
  productType: string;
  priceCents: number;
  stock: number;
  minStock: number;
  active: boolean;
  emoji: string;
  imageUrl?: string;
  badgeColor: string;
}

export interface StoreSettingsDto {
  storeName: string;
  currency: string;
  taxRateBps: number;
}

interface CartItem {
  product: PosProduct;
  quantity: number;
  notes: string;
}

interface ReceiptData {
  sale: {
    id: string;
    receiptNumber: string;
    subtotalCents: number;
    discountCents: number;
    taxCents: number;
    totalCents: number;
    amountPaidCents: number;
    changeCents: number;
    paymentMethod: string;
    customerName: string;
    currency: string;
    createdAt: string;
  };
  items: Array<{
    id: string;
    productNameEs: string;
    productNameEn: string;
    quantity: number;
    unitPriceCents: number;
    lineTotalCents: number;
    notes: string;
  }>;
}

export function PosTerminal({
  initialCategories,
  initialProducts,
  settings,
}: {
  initialCategories: PosCategory[];
  initialProducts: PosProduct[];
  settings: StoreSettingsDto;
}) {
  const { locale, t, formatMoney } = useI18n();
  const [products, setProducts] = useState<PosProduct[]>(initialProducts);
  const [selectedCat, setSelectedCat] = useState<string>("all");
  const [search, setSearch] = useState("");
  const [cart, setCart] = useState<CartItem[]>([]);
  const [customerName, setCustomerName] = useState("");
  const [discountInput, setDiscountInput] = useState("0");
  const [paymentMethod, setPaymentMethod] = useState<"CASH" | "CARD" | "TRANSFER">("CASH");
  const [amountPaidInput, setAmountPaidInput] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [mobileCartOpen, setMobileCartOpen] = useState(false);
  const [receipt, setReceipt] = useState<ReceiptData | null>(null);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (!p.active) return false;
      if (selectedCat !== "all" && p.categoryId !== selectedCat) return false;
      if (!q) return true;
      return (
        p.nameEs.toLowerCase().includes(q) ||
        p.nameEn.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q)
      );
    });
  }, [products, selectedCat, search]);

  const subtotalCents = useMemo(
    () => cart.reduce((acc, item) => acc + item.product.priceCents * item.quantity, 0),
    [cart]
  );

  const discountCents = useMemo(() => {
    const num = Number.parseFloat(discountInput || "0");
    if (!Number.isFinite(num) || num < 0) return 0;
    return Math.min(Math.round(num * 100), subtotalCents);
  }, [discountInput, subtotalCents]);

  const taxableCents = Math.max(0, subtotalCents - discountCents);
  const taxCents = Math.round((taxableCents * settings.taxRateBps) / 10000);
  const totalCents = taxableCents + taxCents;

  const amountPaidCents = useMemo(() => {
    if (paymentMethod !== "CASH") return totalCents;
    if (!amountPaidInput.trim()) return totalCents;
    const num = Number.parseFloat(amountPaidInput);
    if (!Number.isFinite(num) || num < 0) return 0;
    return Math.round(num * 100);
  }, [paymentMethod, amountPaidInput, totalCents]);

  const changeCents = Math.max(0, amountPaidCents - totalCents);
  const totalItemsCount = cart.reduce((sum, i) => sum + i.quantity, 0);

  function addToCart(product: PosProduct) {
    setErrorMsg("");
    setCart((prev) => {
      const existing = prev.find((i) => i.product.id === product.id);
      if (existing) {
        if (existing.quantity >= product.stock) {
          setErrorMsg(t.pos.insufficientStock);
          return prev;
        }
        return prev.map((i) =>
          i.product.id === product.id ? { ...i, quantity: i.quantity + 1 } : i
        );
      }
      if (product.stock < 1) {
        setErrorMsg(t.pos.outOfStock);
        return prev;
      }
      return [...prev, { product, quantity: 1, notes: "" }];
    });
  }

  function updateQuantity(productId: string, delta: number) {
    setErrorMsg("");
    setCart((prev) =>
      prev
        .map((item) => {
          if (item.product.id !== productId) return item;
          const nextQty = item.quantity + delta;
          if (nextQty > item.product.stock) {
            setErrorMsg(t.pos.insufficientStock);
            return item;
          }
          return { ...item, quantity: nextQty };
        })
        .filter((item) => item.quantity > 0)
    );
  }

  function updateNotes(productId: string, notes: string) {
    setCart((prev) =>
      prev.map((item) =>
        item.product.id === productId ? { ...item, notes } : item
      )
    );
  }

  function clearCart() {
    setCart([]);
    setCustomerName("");
    setDiscountInput("0");
    setAmountPaidInput("");
    setErrorMsg("");
  }

  async function handleCheckout() {
    if (cart.length === 0) return;
    if (amountPaidCents < totalCents) {
      setErrorMsg(t.pos.insufficientPayment);
      return;
    }

    setErrorMsg("");
    setSubmitting(true);
    try {
      const res = await fetch("/api/sales", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          items: cart.map((c) => ({
            productId: c.product.id,
            quantity: c.quantity,
            notes: c.notes,
          })),
          discountCents,
          paymentMethod,
          amountPaidCents,
          customerName,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error ?? "Error");
        return;
      }

      // Refresh product stock locally
      setProducts((prev) =>
        prev.map((p) => {
          const sold = cart.find((c) => c.product.id === p.id);
          return sold ? { ...p, stock: Math.max(0, p.stock - sold.quantity) } : p;
        })
      );

      setReceipt(data);
      clearCart();
      setMobileCartOpen(false);
    } catch {
      setErrorMsg("Network error");
    } finally {
      setSubmitting(false);
    }
  }

  const cartPanel = (
    <div className="flex flex-col h-full rounded-2xl border border-rose-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm overflow-hidden">
      <div className="px-4 py-3.5 border-b border-rose-100 dark:border-slate-800 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <ShoppingCart className="h-5 w-5 text-rose-500" />
          <h2 className="font-bold text-base">{t.pos.cartTitle}</h2>
          {totalItemsCount > 0 && (
            <span className="rounded-full bg-rose-100 dark:bg-rose-950 text-rose-700 dark:text-rose-300 px-2 py-0.5 text-xs font-bold">
              {totalItemsCount}
            </span>
          )}
        </div>
        <div className="flex items-center gap-2">
          {cart.length > 0 && (
            <button
              type="button"
              onClick={clearCart}
              className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-rose-600 cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" />
              {t.pos.clearCart}
            </button>
          )}
          <button
            type="button"
            onClick={() => setMobileCartOpen(false)}
            className="lg:hidden p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
            aria-label="Close"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-3 max-h-[42vh] lg:max-h-[46vh]">
        {cart.length === 0 ? (
          <div className="py-12 text-center text-sm text-slate-400">
            {t.pos.emptyCart}
          </div>
        ) : (
          cart.map((item) => (
            <div
              key={item.product.id}
              data-testid={`cart-item-${item.product.sku}`}
              className="rounded-xl border border-slate-100 dark:border-slate-800 bg-rose-50/40 dark:bg-slate-800/50 p-3 space-y-2"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  {item.product.imageUrl ? (
                    <img
                      src={item.product.imageUrl}
                      alt={locale === "es" ? item.product.nameEs : item.product.nameEn}
                      className="h-9 w-9 rounded-lg object-cover shrink-0 border border-slate-200 dark:border-slate-700"
                    />
                  ) : (
                    <span className="text-xl">{item.product.emoji}</span>
                  )}
                  <div className="min-w-0">
                    <p className="text-sm font-semibold truncate">
                      {locale === "es" ? item.product.nameEs : item.product.nameEn}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {formatMoney(item.product.priceCents, settings.currency)}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => updateQuantity(item.product.id, -1)}
                    className="h-7 w-7 rounded-lg border border-slate-200 dark:border-slate-700 flex items-center justify-center hover:bg-white dark:hover:bg-slate-700 cursor-pointer"
                  >
                    <Minus className="h-3.5 w-3.5" />
                  </button>
                  <span className="w-6 text-center text-sm font-bold">
                    {item.quantity}
                  </span>
                  <button
                    type="button"
                    onClick={() => updateQuantity(item.product.id, 1)}
                    className="h-7 w-7 rounded-lg border border-slate-200 dark:border-slate-700 flex items-center justify-center hover:bg-white dark:hover:bg-slate-700 cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
              <input
                type="text"
                value={item.notes}
                onChange={(e) => updateNotes(item.product.id, e.target.value)}
                placeholder={t.pos.notesPlaceholder}
                className="w-full rounded-lg border border-slate-200/80 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1 text-xs focus:outline-none focus:ring-1 focus:ring-rose-500"
              />
            </div>
          ))
        )}
      </div>

      <div className="border-t border-rose-100 dark:border-slate-800 p-4 space-y-3 bg-rose-50/30 dark:bg-slate-900/80">
        <div className="grid grid-cols-2 gap-2">
          <input
            type="text"
            value={customerName}
            onChange={(e) => setCustomerName(e.target.value)}
            placeholder={t.pos.customerPlaceholder}
            className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-rose-500"
          />
          <div className="relative">
            <span className="absolute left-3 top-2 text-[11px] text-slate-400">
              {t.pos.discount}
            </span>
            <input
              type="number"
              min="0"
              step={settings.currency === "COP" ? "500" : "0.5"}
              value={discountInput}
              onChange={(e) => setDiscountInput(e.target.value)}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 pl-20 pr-3 py-2 text-xs text-right font-semibold focus:outline-none focus:ring-2 focus:ring-rose-500"
            />
          </div>
        </div>

        <div className="space-y-1 text-xs">
          <div className="flex justify-between text-slate-500 dark:text-slate-400">
            <span>{t.pos.subtotal}</span>
            <span>{formatMoney(subtotalCents, settings.currency)}</span>
          </div>
          {discountCents > 0 && (
            <div className="flex justify-between text-emerald-600 dark:text-emerald-400">
              <span>{t.pos.discount}</span>
              <span>-{formatMoney(discountCents, settings.currency)}</span>
            </div>
          )}
          <div className="flex justify-between text-slate-500 dark:text-slate-400">
            <span>
              {t.pos.tax} ({(settings.taxRateBps / 100).toFixed(1)}%)
            </span>
            <span>{formatMoney(taxCents, settings.currency)}</span>
          </div>
          <div className="flex justify-between text-base font-bold pt-1 border-t border-rose-200/60 dark:border-slate-800">
            <span>{t.pos.total}</span>
            <span data-testid="pos-total" className="text-rose-600 dark:text-rose-400">
              {formatMoney(totalCents, settings.currency)}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-1.5">
          {(
            [
              { id: "CASH", label: t.pos.cash, icon: Banknote },
              { id: "CARD", label: t.pos.card, icon: CreditCard },
              { id: "TRANSFER", label: t.pos.transfer, icon: QrCode },
            ] as const
          ).map((m) => {
            const Icon = m.icon;
            const active = paymentMethod === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => setPaymentMethod(m.id)}
                className={`flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-semibold border transition cursor-pointer ${
                  active
                    ? "bg-slate-900 dark:bg-rose-500 text-white border-transparent"
                    : "border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{m.label}</span>
              </button>
            );
          })}
        </div>

        {paymentMethod === "CASH" && cart.length > 0 && (
          <div className="flex items-center gap-2">
            <input
              type="number"
              min="0"
              step={settings.currency === "COP" ? "1000" : "0.5"}
              value={amountPaidInput}
              onChange={(e) => setAmountPaidInput(e.target.value)}
              placeholder={`${t.pos.amountPaid} (${(totalCents / 100).toFixed(settings.currency === "COP" ? 0 : 2)})`}
              className="flex-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-rose-500"
            />
            <button
              type="button"
              onClick={() =>
                setAmountPaidInput(
                  (totalCents / 100).toFixed(settings.currency === "COP" ? 0 : 2)
                )
              }
              className="rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              {t.pos.exactAmount}
            </button>
          </div>
        )}

        {paymentMethod === "CASH" && changeCents > 0 && (
          <div className="flex justify-between text-xs font-semibold text-teal-600 dark:text-teal-400">
            <span>{t.pos.change}</span>
            <span>{formatMoney(changeCents, settings.currency)}</span>
          </div>
        )}

        {errorMsg && (
          <div
            role="alert"
            className="rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 px-3 py-2 text-xs font-medium text-rose-700 dark:text-rose-300"
          >
            {errorMsg}
          </div>
        )}

        <button
          type="button"
          disabled={cart.length === 0 || submitting}
          onClick={handleCheckout}
          data-testid="complete-sale-btn"
          className="w-full rounded-xl bg-gradient-to-r from-rose-500 to-amber-500 hover:from-rose-600 hover:to-amber-600 text-white font-bold py-3 text-sm shadow-md transition disabled:opacity-50 cursor-pointer"
        >
          {submitting ? t.pos.processing : t.pos.completeSale}
        </button>
      </div>
    </div>
  );

  return (
    <div className="pb-20 lg:pb-0">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Catalog */}
        <div className="lg:col-span-7 min-w-0 space-y-4">
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-3.5" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                data-testid="pos-search"
                placeholder={t.pos.searchPlaceholder}
                className="w-full rounded-2xl border border-rose-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 pl-10 pr-4 py-2.5 text-sm shadow-xs focus:outline-none focus:ring-2 focus:ring-rose-500"
              />
            </div>
          </div>

          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={() => setSelectedCat("all")}
              className={`shrink-0 rounded-xl px-3.5 py-2 text-xs font-semibold transition cursor-pointer ${
                selectedCat === "all"
                  ? "bg-rose-500 text-white shadow-xs"
                  : "bg-white dark:bg-slate-900 border border-rose-200/70 dark:border-slate-800 text-slate-600 dark:text-slate-300"
              }`}
            >
              {t.pos.allCategories}
            </button>
            {initialCategories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCat(cat.id)}
                className={`shrink-0 rounded-xl px-3.5 py-2 text-xs font-semibold transition cursor-pointer ${
                  selectedCat === cat.id
                    ? "bg-rose-500 text-white shadow-xs"
                    : "bg-white dark:bg-slate-900 border border-rose-200/70 dark:border-slate-800 text-slate-600 dark:text-slate-300"
                }`}
              >
                {locale === "es" ? cat.nameEs : cat.nameEn}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {filteredProducts.map((product) => {
              const out = product.stock <= 0;
              const low = product.stock > 0 && product.stock <= product.minStock;
              return (
                <button
                  key={product.id}
                  type="button"
                  disabled={out}
                  data-testid={`product-card-${product.sku}`}
                  onClick={() => addToCart(product)}
                  className="group text-left rounded-2xl border border-rose-200/70 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5 shadow-xs hover:shadow-md hover:border-rose-400 dark:hover:border-rose-500 transition flex flex-col justify-between disabled:opacity-50 cursor-pointer"
                >
                  <div>
                    <div className="relative mb-2.5 overflow-hidden rounded-xl bg-rose-50 dark:bg-slate-800">
                      {product.imageUrl ? (
                        <img
                          src={product.imageUrl}
                          alt={locale === "es" ? product.nameEs : product.nameEn}
                          loading="lazy"
                          className="h-24 w-full object-cover transition-transform duration-300 group-hover:scale-105"
                        />
                      ) : (
                        <div
                          className="flex h-24 w-full items-center justify-center text-3xl"
                          style={{ backgroundColor: `${product.badgeColor}20` }}
                        >
                          {product.emoji}
                        </div>
                      )}
                      <span
                        className={`absolute top-2 right-2 rounded-lg px-2 py-0.5 text-[10px] font-bold shadow-xs backdrop-blur-xs ${
                          out
                            ? "bg-rose-100/95 text-rose-700 dark:bg-rose-950/90 dark:text-rose-300"
                            : low
                            ? "bg-amber-100/95 text-amber-800 dark:bg-amber-950/90 dark:text-amber-300"
                            : "bg-emerald-100/95 text-emerald-700 dark:bg-emerald-950/90 dark:text-emerald-300"
                        }`}
                      >
                        {out
                          ? t.pos.outOfStock
                          : `${product.stock} ${t.pos.inStock}`}
                      </span>
                    </div>
                    <h3 className="font-semibold text-sm leading-snug line-clamp-2">
                      {locale === "es" ? product.nameEs : product.nameEn}
                    </h3>
                    <p className="text-[11px] text-slate-400 mt-0.5">{product.sku}</p>
                  </div>

                  <div className="mt-3 pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
                    <span className="font-bold text-sm text-rose-600 dark:text-rose-400">
                      {formatMoney(product.priceCents, settings.currency)}
                    </span>
                    <span className="text-[11px] font-semibold text-slate-500 group-hover:text-rose-500">
                      + {t.pos.addToCart}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Desktop Cart */}
        <div className="hidden lg:block lg:col-span-5 sticky top-20">
          {cartPanel}
        </div>
      </div>

      {/* Mobile Floating Cart Trigger */}
      <div className="lg:hidden fixed bottom-4 inset-x-4 z-30 no-print">
        <button
          type="button"
          onClick={() => setMobileCartOpen(true)}
          className="w-full rounded-2xl bg-gradient-to-r from-rose-500 to-amber-500 text-white px-4 py-3.5 shadow-xl flex items-center justify-between font-bold text-sm"
        >
          <span className="flex items-center gap-2">
            <ShoppingCart className="h-5 w-5" />
            {t.pos.viewCartMobile} ({totalItemsCount})
          </span>
          <span>{formatMoney(totalCents, settings.currency)}</span>
        </button>
      </div>

      {/* Mobile Cart Drawer */}
      {mobileCartOpen && (
        <div className="lg:hidden fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="w-full sm:max-w-md max-h-[90vh]">{cartPanel}</div>
        </div>
      )}

      {/* Receipt Modal */}
      {receipt && (
        <div
          data-testid="receipt-modal"
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="w-full max-w-md rounded-3xl bg-white dark:bg-slate-900 border border-rose-200 dark:border-slate-800 p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between no-print">
              <div className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400 font-bold">
                <CheckCircle2 className="h-5 w-5" />
                <span>{t.pos.saleSuccess}</span>
              </div>
              <button
                type="button"
                onClick={() => setReceipt(null)}
                className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="border border-dashed border-slate-300 dark:border-slate-700 rounded-2xl p-4 space-y-3 text-xs">
              <div className="text-center border-b border-dashed border-slate-300 dark:border-slate-700 pb-3">
                <p className="font-bold text-base">{settings.storeName}</p>
                <p className="text-slate-500">
                  {t.pos.receiptNo}: {receipt.sale.receiptNumber}
                </p>
                {receipt.sale.customerName && (
                  <p className="text-slate-500">{receipt.sale.customerName}</p>
                )}
              </div>

              <div className="space-y-1.5">
                {receipt.items.map((item) => (
                  <div key={item.id} className="flex justify-between gap-2">
                    <span>
                      {item.quantity}x{" "}
                      {locale === "es" ? item.productNameEs : item.productNameEn}
                    </span>
                    <span className="font-semibold">
                      {formatMoney(item.lineTotalCents, receipt.sale.currency)}
                    </span>
                  </div>
                ))}
              </div>

              <div className="border-t border-dashed border-slate-300 dark:border-slate-700 pt-2 space-y-1">
                <div className="flex justify-between">
                  <span>{t.pos.subtotal}</span>
                  <span>
                    {formatMoney(receipt.sale.subtotalCents, receipt.sale.currency)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>{t.pos.tax}</span>
                  <span>
                    {formatMoney(receipt.sale.taxCents, receipt.sale.currency)}
                  </span>
                </div>
                <div className="flex justify-between font-bold text-sm pt-1">
                  <span>{t.pos.total}</span>
                  <span>
                    {formatMoney(receipt.sale.totalCents, receipt.sale.currency)}
                  </span>
                </div>
                <div className="flex justify-between text-slate-500">
                  <span>{t.pos.change}</span>
                  <span>
                    {formatMoney(receipt.sale.changeCents, receipt.sale.currency)}
                  </span>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 no-print">
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 py-2.5 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                <Printer className="h-4 w-4" />
                {t.pos.printReceipt}
              </button>
              <button
                type="button"
                onClick={() => setReceipt(null)}
                data-testid="new-order-btn"
                className="rounded-xl bg-rose-500 hover:bg-rose-600 text-white py-2.5 text-xs font-bold cursor-pointer"
              >
                {t.pos.newOrder}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
