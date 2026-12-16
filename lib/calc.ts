import { roundMoney } from "./format";
import type { Invoice, Item, PaymentStatus, Section } from "./types";

export const itemTotal = (item: Item) => (Number(item.qty) || 0) * (Number(item.price) || 0);

export const sectionTotal = (section: Section) => section.items.reduce((sum, item) => sum + itemTotal(item), 0);

/** An item counts if it has a description or a price. Blank rows are left out of the PDF. */
export const isFilledItem = (item: Item) => item.description.trim() !== "" || Number(item.price) > 0;

export interface Totals {
  subtotal: number;
  discount: number;
  tax: number;
  total: number;
  paid: number;
  balance: number;
  status: PaymentStatus;
}

export const computeTotals = (invoice: Invoice): Totals => {
  const c = invoice.currency;
  const subtotal = roundMoney(
    invoice.sections.reduce((sum, s) => sum + sectionTotal(s), 0),
    c,
  );

  const rawDiscount =
    invoice.discountType === "percent"
      ? (subtotal * (Number(invoice.discountValue) || 0)) / 100
      : Number(invoice.discountValue) || 0;
  const discount = roundMoney(Math.min(Math.max(rawDiscount, 0), subtotal), c);

  const afterDiscount = subtotal - discount;
  const tax = roundMoney((afterDiscount * (Number(invoice.taxPercent) || 0)) / 100, c);
  const total = roundMoney(afterDiscount + tax, c);

  const paid = roundMoney(Math.max(Number(invoice.amountPaid) || 0, 0), c);
  const balance = roundMoney(Math.max(total - paid, 0), c);

  let status: PaymentStatus = "unpaid";
  if (total > 0 && paid >= total) status = "paid";
  else if (paid > 0) status = "partial";

  return { subtotal, discount, tax, total, paid, balance, status };
};

export const STATUS_LABEL: Record<PaymentStatus, string> = {
  unpaid: "Belum Bayar",
  partial: "DP / Sebagian",
  paid: "Lunas",
};

export const STATUS_STYLE: Record<PaymentStatus, string> = {
  unpaid: "bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300",
  partial: "bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300",
  paid: "bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-300",
};
