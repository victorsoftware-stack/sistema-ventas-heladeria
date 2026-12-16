export interface PricedLineInput {
  unitPriceCents: number;
  quantity: number;
}

export interface SaleTotals {
  subtotalCents: number;
  discountCents: number;
  taxableCents: number;
  taxCents: number;
  totalCents: number;
  changeCents: number;
}

export function calculateSaleTotals(params: {
  lines: PricedLineInput[];
  discountCents: number;
  taxRateBps: number;
  amountPaidCents: number;
}): SaleTotals {
  if (params.lines.length === 0) {
    throw new Error("Sale must contain at least one item");
  }
  if (!Number.isInteger(params.discountCents) || params.discountCents < 0) {
    throw new Error("Invalid discount amount");
  }
  if (!Number.isInteger(params.taxRateBps) || params.taxRateBps < 0 || params.taxRateBps > 5000) {
    throw new Error("Invalid tax rate");
  }

  let subtotalCents = 0;
  for (const line of params.lines) {
    if (!Number.isInteger(line.unitPriceCents) || line.unitPriceCents < 0) {
      throw new Error("Invalid unit price");
    }
    if (!Number.isInteger(line.quantity) || line.quantity <= 0 || line.quantity > 500) {
      throw new Error("Invalid item quantity");
    }
    subtotalCents += line.unitPriceCents * line.quantity;
  }

  if (params.discountCents > subtotalCents) {
    throw new Error("Discount cannot exceed subtotal");
  }

  const taxableCents = subtotalCents - params.discountCents;
  const taxCents = Math.round((taxableCents * params.taxRateBps) / 10000);
  const totalCents = taxableCents + taxCents;

  if (!Number.isInteger(params.amountPaidCents) || params.amountPaidCents < totalCents) {
    throw new Error("Insufficient payment amount");
  }

  const changeCents = params.amountPaidCents - totalCents;

  return {
    subtotalCents,
    discountCents: params.discountCents,
    taxableCents,
    taxCents,
    totalCents,
    changeCents,
  };
}

export function generateReceiptNumber(now = new Date()): string {
  const yyyy = now.getUTCFullYear();
  const mm = String(now.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(now.getUTCDate()).padStart(2, "0");
  const rand = Math.floor(100000 + Math.random() * 900000);
  return `GL-${yyyy}${mm}${dd}-${rand}`;
}
