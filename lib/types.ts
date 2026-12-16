export type Currency = "IDR" | "USD" | "EUR" | "SGD" | "MYR";

export interface Item {
  id: string;
  description: string;
  qty: number;
  price: number;
}

export interface Section {
  id: string;
  title: string;
  items: Item[];
}

export type DiscountType = "percent" | "amount";

export interface Invoice {
  id: string;
  number: string;
  clientName: string;
  clientPhone: string;
  clientAddress: string;
  /** YYYY-MM-DD */
  issueDate: string;
  /** YYYY-MM-DD, optional */
  dueDate: string;
  currency: Currency;
  sections: Section[];
  discountType: DiscountType;
  discountValue: number;
  taxPercent: number;
  /** Amount the client has already paid (DP / termin). */
  amountPaid: number;
  notes: string;
  createdAt: number;
  updatedAt: number;
}

export interface CatalogItem {
  id: string;
  description: string;
  price: number;
}

export interface Settings {
  businessName: string;
  tagline: string;
  bankName: string;
  accountNumber: string;
  accountHolder: string;
  signerName: string;
  /** data URL; empty string means no signature image */
  signature: string;
  /** data URL; empty string means no logo */
  logo: string;
  invoicePrefix: string;
  defaultCurrency: Currency;
  defaultDueDays: number;
  defaultNotes: string;
  thankYouText: string;
  catalog: CatalogItem[];
}

export type PaymentStatus = "unpaid" | "partial" | "paid";
