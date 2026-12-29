import type {
  CurrencyCode,
  InvoiceRecord,
  PurchaseOrder,
  Receipt,
  ScoringWeights,
  Supplier,
  SupplierQuote,
} from '@/types/procurement';

/** Round to 2 decimals deterministically */
export function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

export function calcQuoteTotals(quote: SupplierQuote): {
  subtotal: number;
  taxAmount: number;
  total: number;
  normalizedUnitCost: number;
} {
  const subtotal = round2(quote.qty * quote.unitPrice);
  const taxAmount = round2((subtotal * quote.taxRatePct) / 100);
  const total = round2(subtotal + taxAmount + quote.fees);
  const normalizedUnitCost = quote.qty > 0 ? round2(total / quote.qty) : 0;
  return { subtotal, taxAmount, total, normalizedUnitCost };
}

/**
 * Deterministic, transparent rule-based comparison score (0-100).
 * No black-box recommendation — shows exact arithmetic weights configured in Settings.
 */
export function scoreQuotesForRfq(
  quotes: SupplierQuote[],
  suppliers: Supplier[],
  weights: ScoringWeights
): Record<
  string,
  {
    total: number;
    normalizedUnitCost: number;
    priceScore: number;
    deliveryScore: number;
    ratingScore: number;
    compositeScore: number;
    isLowestPrice: boolean;
    isFastestDelivery: boolean;
  }
> {
  if (quotes.length === 0) return {};
  const totals = quotes.map((q) => calcQuoteTotals(q));
  const minTotal = Math.min(...totals.map((t) => t.total));
  const minDays = Math.min(...quotes.map((q) => q.deliveryDays));
  const totalWeight = weights.priceWeight + weights.deliveryWeight + weights.ratingWeight || 1;

  const result: Record<
    string,
    {
      total: number;
      normalizedUnitCost: number;
      priceScore: number;
      deliveryScore: number;
      ratingScore: number;
      compositeScore: number;
      isLowestPrice: boolean;
      isFastestDelivery: boolean;
    }
  > = {};

  quotes.forEach((q, idx) => {
    const t = totals[idx];
    const sup = suppliers.find((s) => s.id === q.supplierId);
    const rating = sup?.rating ?? 3.5;

    const priceScore = t.total > 0 ? round2((minTotal / t.total) * 100) : 0;
    const deliveryScore = q.deliveryDays > 0 ? round2((minDays / q.deliveryDays) * 100) : 100;
    const ratingScore = round2((rating / 5) * 100);

    const compositeScore = round2(
      (priceScore * weights.priceWeight +
        deliveryScore * weights.deliveryWeight +
        ratingScore * weights.ratingWeight) /
        totalWeight
    );

    result[q.id] = {
      total: t.total,
      normalizedUnitCost: t.normalizedUnitCost,
      priceScore,
      deliveryScore,
      ratingScore,
      compositeScore,
      isLowestPrice: t.total === minTotal,
      isFastestDelivery: q.deliveryDays === minDays,
    };
  });

  return result;
}

export function calcPoTotals(po: PurchaseOrder): {
  subtotal: number;
  taxAmount: number;
  total: number;
} {
  const subtotal = round2(po.orderedQty * po.unitPriceSnapshot);
  const taxAmount = round2((subtotal * po.taxRateSnapshot) / 100);
  const total = round2(subtotal + taxAmount + po.feesSnapshot);
  return { subtotal, taxAmount, total };
}

export function calcPoReceiptSummary(po: PurchaseOrder, receipts: Receipt[]) {
  const linked = receipts.filter((r) => r.poId === po.id);
  const totalReceived = linked.reduce((s, r) => s + r.qtyReceived, 0);
  const totalAccepted = linked.reduce((s, r) => s + r.qtyAccepted, 0);
  const totalRejected = linked.reduce((s, r) => s + r.qtyRejected, 0);
  const outstandingQty = Math.max(0, round2(po.orderedQty - totalAccepted));
  return { linked, totalReceived, totalAccepted, totalRejected, outstandingQty };
}

export function calcInvoiceTotals(inv: InvoiceRecord): {
  subtotal: number;
  total: number;
  paidAmount: number;
  balanceDue: number;
} {
  const subtotal = round2(inv.qtyBilled * inv.rateBilled);
  const total = round2(subtotal + inv.taxBilled + inv.feesBilled);
  const paidAmount = round2(inv.payments.reduce((s, p) => s + p.amount, 0));
  const balanceDue = Math.max(0, round2(total - paidAmount));
  return { subtotal, total, paidAmount, balanceDue };
}

/** Three-way match evaluation (PO vs. Receipt accepted qty vs. Invoice billed qty/rate) */
export function evaluateThreeWayMatch(
  inv: InvoiceRecord,
  po: PurchaseOrder | undefined,
  receipt: Receipt | undefined,
  tolerancePct: number
): {
  isMatched: boolean;
  reasons: string[];
  qtyVariance: number;
  rateVariance: number;
  amountVariance: number;
} {
  const reasons: string[] = [];
  if (!po) {
    return {
      isMatched: false,
      reasons: ['Linked Purchase Order not found.'],
      qtyVariance: 0,
      rateVariance: 0,
      amountVariance: 0,
    };
  }
  const poTotals = calcPoTotals(po);
  const invTotals = calcInvoiceTotals(inv);
  const qtyVariance = round2(inv.qtyBilled - (receipt ? receipt.qtyAccepted : po.orderedQty));
  const rateVariance = round2(inv.rateBilled - po.unitPriceSnapshot);
  const amountVariance = round2(invTotals.total - poTotals.total);
  const toleranceAmt = round2((poTotals.total * tolerancePct) / 100);

  if (!receipt) {
    reasons.push('No linked Goods Receipt Note (GRN) recorded.');
  } else if (inv.qtyBilled > receipt.qtyAccepted) {
    reasons.push(`Billed qty (${inv.qtyBilled}) exceeds accepted receipt qty (${receipt.qtyAccepted}).`);
  }
  if (Math.abs(rateVariance) > 0.01) {
    reasons.push(`Unit rate variance of ${rateVariance > 0 ? '+' : ''}${rateVariance.toFixed(2)} vs PO snapshot.`);
  }
  if (Math.abs(amountVariance) > toleranceAmt && receipt && inv.qtyBilled === po.orderedQty) {
    reasons.push(`Total variance (${amountVariance.toFixed(2)}) exceeds configured ${tolerancePct}% tolerance.`);
  }

  return {
    isMatched: reasons.length === 0,
    reasons,
    qtyVariance,
    rateVariance,
    amountVariance,
  };
}

const CURRENCY_LOCALES: Record<CurrencyCode, string> = {
  INR: 'en-IN',
  USD: 'en-US',
  EUR: 'de-DE',
  GBP: 'en-GB',
};

export function formatMoney(amount: number, currency: CurrencyCode = 'INR'): string {
  return new Intl.NumberFormat(CURRENCY_LOCALES[currency], {
    style: 'currency',
    currency,
    maximumFractionDigits: Math.abs(amount) >= 1000 ? 0 : 2,
  }).format(amount);
}

export function formatCompactMoney(amount: number, currency: CurrencyCode = 'INR'): string {
  return new Intl.NumberFormat(CURRENCY_LOCALES[currency], {
    style: 'currency',
    currency,
    notation: 'compact',
    maximumFractionDigits: 1,
  }).format(amount);
}

export function formatDisplayDate(iso: string, fmt: 'DD/MM/YYYY' | 'YYYY-MM-DD' = 'DD/MM/YYYY'): string {
  if (!iso) return '—';
  const part = iso.slice(0, 10);
  if (fmt === 'YYYY-MM-DD') return part;
  const [y, m, d] = part.split('-');
  if (!y || !m || !d) return part;
  return `${d}/${m}/${y}`;
}

export function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}
