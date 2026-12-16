import { addDaysISO, todayISO, uid } from "./format";
import { DEFAULT_SIGNATURE } from "./signature";
import type { Currency, Invoice, Item, Section, Settings } from "./types";

const KEY_SETTINGS = "bimo-invoice:settings";
const KEY_INVOICES = "bimo-invoice:invoices";
const KEY_ACTIVE = "bimo-invoice:active";

export const DEFAULT_SETTINGS: Settings = {
  businessName: "Bg.Allery",
  tagline: "Photography, Videography, Content Creator,\nSocial Media Management and Design",
  bankName: "BCA",
  accountNumber: "7730683493",
  accountHolder: "I GEDE MANTRE BIMANTARA GIRI",
  signerName: "I Gede Mantre Bimantara Giri",
  signature: DEFAULT_SIGNATURE,
  logo: "",
  invoicePrefix: "INV",
  defaultCurrency: "IDR",
  defaultDueDays: 0,
  defaultNotes: "",
  thankYouText: "TERIMA KASIH SUDAH\nMEMPERCAYAI KAMI",
  catalog: [],
};

export const newItem = (partial: Partial<Item> = {}): Item => ({
  id: uid(),
  description: "",
  qty: 1,
  price: 0,
  ...partial,
});

export const newSection = (partial: Partial<Section> = {}): Section => ({
  id: uid(),
  title: "",
  items: [newItem()],
  ...partial,
});

const datePart = (iso: string) => iso.replace(/-/g, "");

/**
 * Next number for today: PREFIX-YYYYMMDD-NNN. Looks at saved invoices and the
 * counter the old version of the app kept, so numbers already sent to clients
 * are never reused on this device.
 */
export const nextInvoiceNumber = (invoices: Invoice[], prefix: string) => {
  const p = (prefix || "INV").trim();
  const day = datePart(todayISO());
  const base = `${p}-${day}-`;
  let max = 0;
  for (const inv of invoices) {
    if (inv.number.startsWith(base)) {
      const n = parseInt(inv.number.slice(base.length), 10);
      if (Number.isFinite(n)) max = Math.max(max, n);
    }
  }
  if (typeof window !== "undefined") {
    const legacy = parseInt(localStorage.getItem(`invoice_counter_${day}`) || "0", 10);
    if (p === "INV" && Number.isFinite(legacy)) max = Math.max(max, legacy);
  }
  return `${base}${String(max + 1).padStart(3, "0")}`;
};

export const createInvoice = (invoices: Invoice[], settings: Settings): Invoice => {
  const issueDate = todayISO();
  const now = Date.now();
  return {
    id: uid(),
    number: nextInvoiceNumber(invoices, settings.invoicePrefix),
    clientName: "",
    clientPhone: "",
    clientAddress: "",
    issueDate,
    dueDate: settings.defaultDueDays > 0 ? addDaysISO(issueDate, settings.defaultDueDays) : "",
    currency: settings.defaultCurrency,
    sections: [newSection()],
    discountType: "percent",
    discountValue: 0,
    taxPercent: 0,
    amountPaid: 0,
    notes: settings.defaultNotes,
    createdAt: now,
    updatedAt: now,
  };
};

/** Copy of an invoice for a new job: new id and number, payment reset. */
export const duplicateInvoice = (source: Invoice, invoices: Invoice[], settings: Settings): Invoice => {
  const now = Date.now();
  const issueDate = todayISO();
  return {
    ...source,
    id: uid(),
    number: nextInvoiceNumber(invoices, settings.invoicePrefix),
    issueDate,
    dueDate: settings.defaultDueDays > 0 ? addDaysISO(issueDate, settings.defaultDueDays) : "",
    amountPaid: 0,
    sections: source.sections.map((s) => ({
      ...s,
      id: uid(),
      items: s.items.map((i) => ({ ...i, id: uid() })),
    })),
    createdAt: now,
    updatedAt: now,
  };
};

/** True when the user hasn't typed anything worth keeping yet. */
export const isBlankInvoice = (inv: Invoice) =>
  !inv.clientName.trim() &&
  !inv.clientPhone.trim() &&
  !inv.clientAddress.trim() &&
  inv.sections.every((s) => !s.title.trim() && s.items.every((i) => !i.description.trim() && !Number(i.price)));

const CURRENCY_CODES: Currency[] = ["IDR", "USD", "EUR", "SGD", "MYR"];

const str = (v: unknown, fallback = "") => (typeof v === "string" ? v : fallback);
const num = (v: unknown, fallback = 0) => (typeof v === "number" && Number.isFinite(v) ? v : fallback);

/** Fills in missing fields so old or imported data never crashes the app. */
export const normalizeInvoice = (raw: unknown): Invoice | null => {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const sections = Array.isArray(r.sections) ? r.sections : [];
  const now = Date.now();
  return {
    id: str(r.id) || uid(),
    number: str(r.number),
    clientName: str(r.clientName),
    clientPhone: str(r.clientPhone),
    clientAddress: str(r.clientAddress),
    issueDate: str(r.issueDate) || todayISO(),
    dueDate: str(r.dueDate),
    currency: CURRENCY_CODES.includes(r.currency as Currency) ? (r.currency as Currency) : "IDR",
    sections: sections.map((s) => {
      const so = (s ?? {}) as Record<string, unknown>;
      const items = Array.isArray(so.items) ? so.items : [];
      return {
        id: str(so.id) || uid(),
        title: str(so.title),
        items: items.map((i) => {
          const io = (i ?? {}) as Record<string, unknown>;
          return {
            id: str(io.id) || uid(),
            description: str(io.description),
            qty: num(io.qty, 1),
            price: num(io.price),
          };
        }),
      };
    }),
    discountType: r.discountType === "amount" ? "amount" : "percent",
    discountValue: num(r.discountValue),
    taxPercent: num(r.taxPercent),
    amountPaid: num(r.amountPaid),
    notes: str(r.notes),
    createdAt: num(r.createdAt, now),
    updatedAt: num(r.updatedAt, now),
  };
};

export const normalizeSettings = (raw: unknown): Settings => {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const d = DEFAULT_SETTINGS;
  return {
    businessName: str(r.businessName, d.businessName),
    tagline: str(r.tagline, d.tagline),
    bankName: str(r.bankName, d.bankName),
    accountNumber: str(r.accountNumber, d.accountNumber),
    accountHolder: str(r.accountHolder, d.accountHolder),
    signerName: str(r.signerName, d.signerName),
    signature: str(r.signature, d.signature),
    logo: str(r.logo, d.logo),
    invoicePrefix: str(r.invoicePrefix, d.invoicePrefix),
    defaultCurrency: CURRENCY_CODES.includes(r.defaultCurrency as Currency)
      ? (r.defaultCurrency as Currency)
      : d.defaultCurrency,
    defaultDueDays: num(r.defaultDueDays, d.defaultDueDays),
    defaultNotes: str(r.defaultNotes, d.defaultNotes),
    thankYouText: str(r.thankYouText, d.thankYouText),
    catalog: Array.isArray(r.catalog)
      ? r.catalog
          .map((c) => (c ?? {}) as Record<string, unknown>)
          .map((c) => ({ id: str(c.id) || uid(), description: str(c.description), price: num(c.price) }))
          .filter((c) => c.description.trim())
      : [],
  };
};

const readJSON = (key: string): unknown => {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
};

/** Returns false when the browser refused to save (storage full or blocked). */
const writeJSON = (key: string, value: unknown) => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
};

export const loadSettings = () => normalizeSettings(readJSON(KEY_SETTINGS));
export const saveSettings = (s: Settings) => writeJSON(KEY_SETTINGS, s);

export const loadInvoices = (): Invoice[] => {
  const raw = readJSON(KEY_INVOICES);
  if (!Array.isArray(raw)) return [];
  return raw.map(normalizeInvoice).filter((i): i is Invoice => i !== null);
};
export const saveInvoices = (list: Invoice[]) => writeJSON(KEY_INVOICES, list);

export const loadActiveId = () => {
  try {
    return localStorage.getItem(KEY_ACTIVE);
  } catch {
    return null;
  }
};
export const saveActiveId = (id: string) => {
  try {
    localStorage.setItem(KEY_ACTIVE, id);
  } catch {
    /* ignore */
  }
};

export interface Backup {
  app: "bimo-invoice";
  version: 1;
  exportedAt: string;
  settings: Settings;
  invoices: Invoice[];
}

export const makeBackup = (settings: Settings, invoices: Invoice[]): Backup => ({
  app: "bimo-invoice",
  version: 1,
  exportedAt: new Date().toISOString(),
  settings,
  invoices,
});

/** Parses a backup file. Throws with a readable message when the file is not a backup. */
export const parseBackup = (text: string): { settings: Settings; invoices: Invoice[] } => {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error("File bukan backup yang valid (format JSON rusak).");
  }
  const d = data as Partial<Backup>;
  if (!d || d.app !== "bimo-invoice" || !Array.isArray(d.invoices)) {
    throw new Error("File ini bukan backup dari aplikasi invoice ini.");
  }
  return {
    settings: normalizeSettings(d.settings),
    invoices: d.invoices.map(normalizeInvoice).filter((i): i is Invoice => i !== null),
  };
};

/** Merges imported invoices into the current list; the newer copy of the same invoice wins. */
export const mergeInvoices = (current: Invoice[], incoming: Invoice[]) => {
  const byId = new Map(current.map((i) => [i.id, i]));
  for (const inv of incoming) {
    const existing = byId.get(inv.id);
    if (!existing || inv.updatedAt > existing.updatedAt) byId.set(inv.id, inv);
  }
  return [...byId.values()].sort((a, b) => b.updatedAt - a.updatedAt);
};
