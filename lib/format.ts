import type { Currency } from "./types";

export const CURRENCIES: { code: Currency; label: string; locale: string; decimals: number }[] = [
  { code: "IDR", label: "🇮🇩 IDR - Rupiah", locale: "id-ID", decimals: 0 },
  { code: "USD", label: "🇺🇸 USD - US Dollar", locale: "en-US", decimals: 2 },
  { code: "EUR", label: "🇪🇺 EUR - Euro", locale: "de-DE", decimals: 2 },
  { code: "SGD", label: "🇸🇬 SGD - Singapore Dollar", locale: "en-SG", decimals: 2 },
  { code: "MYR", label: "🇲🇾 MYR - Ringgit", locale: "ms-MY", decimals: 2 },
];

const currencyInfo = (code: Currency) => CURRENCIES.find((c) => c.code === code) ?? CURRENCIES[0];

/** Round to the currency's smallest unit so floating point noise never shows up. */
export const roundMoney = (amount: number, currency: Currency) => {
  const f = 10 ** currencyInfo(currency).decimals;
  return Math.round(amount * f) / f;
};

/**
 * Formats money for screen and PDF. Non-breaking spaces are replaced with
 * normal spaces so jsPDF's standard fonts render them correctly.
 */
export const formatMoney = (amount: number, currency: Currency) => {
  const info = currencyInfo(currency);
  const text = new Intl.NumberFormat(info.locale, {
    style: "currency",
    currency,
    minimumFractionDigits: info.decimals,
    maximumFractionDigits: info.decimals,
  }).format(roundMoney(amount, currency) || 0);
  return text.replace(/[  ]/g, " ");
};

/** Number display used inside inputs: Indonesian grouping (1.500.000,5). */
export const formatNumberInput = (value: number) =>
  value ? value.toLocaleString("id-ID", { maximumFractionDigits: 2 }) : "";

/** Parses "1.500.000,5" or "1500000" into a number. */
export const parseNumberInput = (text: string) => {
  const cleaned = text.replace(/[^\d,]/g, "").replace(",", ".");
  const n = parseFloat(cleaned);
  return Number.isFinite(n) ? n : 0;
};

const pad = (n: number) => String(n).padStart(2, "0");

/** Today's date as YYYY-MM-DD in local time. */
export const todayISO = () => toISODate(new Date());

export const toISODate = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export const addDaysISO = (iso: string, days: number) => {
  const d = parseISODate(iso) ?? new Date();
  d.setDate(d.getDate() + days);
  return toISODate(d);
};

export const parseISODate = (iso: string) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!m) return null;
  return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
};

/** "2026-05-09" -> "Sabtu, 09 Mei 2026" */
export const formatDateLong = (iso: string) => {
  const d = parseISODate(iso);
  if (!d) return "";
  return new Intl.DateTimeFormat("id-ID", {
    weekday: "long",
    day: "2-digit",
    month: "long",
    year: "numeric",
  }).format(d);
};

/** "2026-05-09" -> "09 Mei 2026" */
export const formatDateShort = (iso: string) => {
  const d = parseISODate(iso);
  if (!d) return "";
  return new Intl.DateTimeFormat("id-ID", { day: "2-digit", month: "short", year: "numeric" }).format(d);
};

const SATUAN = ["", "satu", "dua", "tiga", "empat", "lima", "enam", "tujuh", "delapan", "sembilan", "sepuluh", "sebelas"];

const spell = (n: number): string => {
  if (n < 12) return SATUAN[n];
  if (n < 20) return `${spell(n - 10)} belas`;
  if (n < 100) return `${spell(Math.floor(n / 10))} puluh ${spell(n % 10)}`;
  if (n < 200) return `seratus ${spell(n - 100)}`;
  if (n < 1000) return `${spell(Math.floor(n / 100))} ratus ${spell(n % 100)}`;
  if (n < 2000) return `seribu ${spell(n - 1000)}`;
  if (n < 1e6) return `${spell(Math.floor(n / 1000))} ribu ${spell(n % 1000)}`;
  if (n < 1e9) return `${spell(Math.floor(n / 1e6))} juta ${spell(n % 1e6)}`;
  if (n < 1e12) return `${spell(Math.floor(n / 1e9))} miliar ${spell(n % 1e9)}`;
  return `${spell(Math.floor(n / 1e12))} triliun ${spell(n % 1e12)}`;
};

/** 1500000 -> "Satu juta lima ratus ribu rupiah" */
export const terbilang = (amount: number) => {
  const n = Math.floor(Math.abs(amount));
  const words = n === 0 ? "nol" : spell(n).replace(/\s+/g, " ").trim();
  const text = `${words} rupiah`;
  return text.charAt(0).toUpperCase() + text.slice(1);
};

export const uid = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;

/** Normalises an Indonesian phone number for wa.me links: 0812... -> 62812... */
export const toWhatsAppNumber = (phone: string) => {
  const digits = phone.replace(/\D/g, "");
  if (digits.startsWith("0")) return `62${digits.slice(1)}`;
  return digits;
};
