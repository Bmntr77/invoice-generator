"use client";
import { computeTotals, sectionTotal, STATUS_LABEL, STATUS_STYLE } from "@/lib/calc";
import { addDaysISO, CURRENCIES, formatMoney, roundMoney, terbilang } from "@/lib/format";
import { newItem, newSection } from "@/lib/storage";
import type { Currency, Invoice, Item, Section, Settings } from "@/lib/types";
import NumberInput from "./NumberInput";

interface Props {
  invoice: Invoice;
  settings: Settings;
  errors: string[];
  duplicateNumber: boolean;
  onChange: (invoice: Invoice) => void;
}

const input =
  "w-full border border-gray-300 dark:border-gray-700 rounded-lg px-3 py-2 bg-white dark:bg-gray-800 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500";
const label = "block text-xs font-semibold text-gray-600 dark:text-gray-300 mb-1";
const card = "bg-white dark:bg-gray-900 rounded-2xl shadow-sm border border-gray-200 dark:border-gray-800 p-4 sm:p-6";

export default function InvoiceEditor({ invoice, settings, errors, duplicateNumber, onChange }: Props) {
  const totals = computeTotals(invoice);
  const money = (n: number) => formatMoney(n, invoice.currency);

  const update = (patch: Partial<Invoice>) => onChange({ ...invoice, ...patch });

  const updateSection = (sectionId: string, fn: (s: Section) => Section) =>
    update({ sections: invoice.sections.map((s) => (s.id === sectionId ? fn(s) : s)) });

  const updateItem = (sectionId: string, itemId: string, patch: Partial<Item>) =>
    updateSection(sectionId, (s) => ({
      ...s,
      items: s.items.map((i) => (i.id === itemId ? { ...i, ...patch } : i)),
    }));

  const removeItem = (section: Section, itemId: string) => {
    const items = section.items.filter((i) => i.id !== itemId);
    // keep one empty row so the section never ends up with nothing to type into
    updateSection(section.id, (s) => ({ ...s, items: items.length ? items : [newItem()] }));
  };

  const removeSection = (section: Section) => {
    const hasContent = section.title.trim() || section.items.some((i) => i.description.trim() || i.price);
    if (hasContent && !confirm(`Hapus section "${section.title || "tanpa judul"}" beserta semua item-nya?`)) return;
    update({ sections: invoice.sections.filter((s) => s.id !== section.id) });
  };

  const moveSection = (index: number, dir: -1 | 1) => {
    const target = index + dir;
    if (target < 0 || target >= invoice.sections.length) return;
    const sections = [...invoice.sections];
    [sections[index], sections[target]] = [sections[target], sections[index]];
    update({ sections });
  };

  const onDescriptionChange = (section: Section, item: Item, description: string) => {
    const match = settings.catalog.find((c) => c.description.toLowerCase() === description.trim().toLowerCase());
    updateItem(section.id, item.id, {
      description,
      ...(match && !item.price ? { price: match.price } : {}),
    });
  };

  const hasError = (field: string) => errors.some((e) => e.startsWith(field));

  return (
    <div className="space-y-5">
      {errors.length > 0 && (
        <div className="rounded-xl border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 p-4 text-sm text-red-700 dark:text-red-300" role="alert">
          <p className="font-semibold mb-1">Lengkapi dulu sebelum download:</p>
          <ul className="list-disc pl-5 space-y-0.5">
            {errors.map((e) => (
              <li key={e}>{e}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Invoice info */}
      <section className={card}>
        <div className="flex items-center justify-between mb-4 gap-2">
          <h2 className="font-bold text-gray-800 dark:text-gray-100">Info Invoice</h2>
          <span className={`text-xs font-semibold px-2.5 py-1 rounded-full ${STATUS_STYLE[totals.status]}`}>
            {STATUS_LABEL[totals.status]}
          </span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className={label} htmlFor="inv-number">
              No. Invoice
            </label>
            <input
              id="inv-number"
              className={`${input} font-mono`}
              value={invoice.number}
              onChange={(e) => update({ number: e.target.value })}
            />
            {duplicateNumber && (
              <p className="text-xs text-amber-700 mt-1">Nomor ini sudah dipakai invoice lain di riwayat.</p>
            )}
          </div>
          <div>
            <label className={label} htmlFor="inv-currency">
              Mata Uang
            </label>
            <select
              id="inv-currency"
              className={input}
              value={invoice.currency}
              onChange={(e) => update({ currency: e.target.value as Currency })}
            >
              {CURRENCIES.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={label} htmlFor="inv-date">
              Tanggal Invoice
            </label>
            <input
              id="inv-date"
              type="date"
              className={`${input} ${hasError("Tanggal") ? "border-red-400" : ""}`}
              value={invoice.issueDate}
              onChange={(e) => update({ issueDate: e.target.value })}
            />
          </div>
          <div>
            <label className={label} htmlFor="inv-due">
              Jatuh Tempo <span className="font-normal text-gray-400 dark:text-gray-500">(opsional)</span>
            </label>
            <input
              id="inv-due"
              type="date"
              className={input}
              value={invoice.dueDate}
              min={invoice.issueDate}
              onChange={(e) => update({ dueDate: e.target.value })}
            />
            <div className="flex flex-wrap gap-1.5 mt-1.5">
              {[3, 7, 14].map((d) => (
                <button
                  key={d}
                  type="button"
                  className="text-xs px-2 py-0.5 rounded-full border border-gray-300 dark:border-gray-700 text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800"
                  onClick={() => update({ dueDate: addDaysISO(invoice.issueDate, d) })}
                >
                  +{d} hari
                </button>
              ))}
              {invoice.dueDate && (
                <button
                  type="button"
                  className="text-xs px-2 py-0.5 rounded-full text-gray-500 dark:text-gray-400 hover:text-red-600"
                  onClick={() => update({ dueDate: "" })}
                >
                  Hapus
                </button>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Client */}
      <section className={card}>
        <h2 className="font-bold text-gray-800 dark:text-gray-100 mb-4">Klien</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="sm:col-span-2">
            <label className={label} htmlFor="client-name">
              Nama Klien (Kepada) <span className="text-red-500">*</span>
            </label>
            <input
              id="client-name"
              className={`${input} ${hasError("Nama klien") ? "border-red-400" : ""}`}
              placeholder="mis. Putu & Kadek"
              value={invoice.clientName}
              onChange={(e) => update({ clientName: e.target.value })}
            />
          </div>
          <div>
            <label className={label} htmlFor="client-phone">
              No. WhatsApp <span className="font-normal text-gray-400 dark:text-gray-500">(opsional)</span>
            </label>
            <input
              id="client-phone"
              type="tel"
              inputMode="tel"
              className={input}
              placeholder="08xx xxxx xxxx"
              value={invoice.clientPhone}
              onChange={(e) => update({ clientPhone: e.target.value })}
            />
          </div>
          <div>
            <label className={label} htmlFor="client-address">
              Alamat / Lokasi <span className="font-normal text-gray-400 dark:text-gray-500">(opsional)</span>
            </label>
            <input
              id="client-address"
              className={input}
              placeholder="mis. Denpasar"
              value={invoice.clientAddress}
              onChange={(e) => update({ clientAddress: e.target.value })}
            />
          </div>
        </div>
      </section>

      {/* Sections */}
      <datalist id="catalog-items">
        {settings.catalog.map((c) => (
          <option key={c.id} value={c.description}>
            {formatMoney(c.price, invoice.currency)}
          </option>
        ))}
      </datalist>

      {invoice.sections.map((section, sIndex) => (
        <section key={section.id} className={card}>
          <div className="flex gap-2 items-center mb-4">
            <input
              className={`${input} font-semibold flex-1`}
              placeholder="Judul section (mis. HARI H, PREWEDDING) — opsional"
              value={section.title}
              onChange={(e) => updateSection(section.id, (s) => ({ ...s, title: e.target.value }))}
            />
            {invoice.sections.length > 1 && (
              <div className="flex items-center shrink-0">
                <button
                  type="button"
                  title="Pindah ke atas"
                  aria-label="Pindah section ke atas"
                  disabled={sIndex === 0}
                  onClick={() => moveSection(sIndex, -1)}
                  className="p-2 text-gray-500 dark:text-gray-400 hover:text-gray-800 dark:hover:text-gray-100 disabled:opacity-30"
                >
                  ↑
                </button>
                <button
                  type="button"
                  title="Pindah ke bawah"
                  aria-label="Pindah section ke bawah"
                  disabled={sIndex === invoice.sections.length - 1}
                  onClick={() => moveSection(sIndex, 1)}
                  className="p-2 text-gray-500 dark:text-gray-400 hover:text-gray-800 dark:hover:text-gray-100 disabled:opacity-30"
                >
                  ↓
                </button>
                <button
                  type="button"
                  onClick={() => removeSection(section)}
                  className="p-2 text-sm text-red-500 hover:text-red-700"
                >
                  Hapus
                </button>
              </div>
            )}
          </div>

          <div className="hidden sm:grid grid-cols-12 gap-2 mb-1.5 text-xs text-gray-500 dark:text-gray-400 font-semibold px-1">
            <span className="col-span-6">Deskripsi</span>
            <span className="col-span-2 text-center">QTY</span>
            <span className="col-span-3 text-right">Harga Satuan</span>
            <span className="col-span-1" />
          </div>

          <div className="space-y-3 sm:space-y-2">
            {section.items.map((item) => (
              <div
                key={item.id}
                className="grid grid-cols-12 gap-2 items-center rounded-lg sm:rounded-none bg-gray-50 dark:bg-gray-800/50 sm:bg-transparent p-2 sm:p-0"
              >
                <input
                  className={`${input} col-span-12 sm:col-span-6`}
                  placeholder="Deskripsi item"
                  list="catalog-items"
                  aria-label="Deskripsi item"
                  value={item.description}
                  onChange={(e) => onDescriptionChange(section, item, e.target.value)}
                />
                <NumberInput
                  aria-label="Jumlah"
                  className={`${input} col-span-3 sm:col-span-2 text-center`}
                  value={item.qty}
                  onChange={(qty) => updateItem(section.id, item.id, { qty })}
                />
                <NumberInput
                  aria-label="Harga satuan"
                  className={`${input} col-span-7 sm:col-span-3 text-right`}
                  value={item.price}
                  onChange={(price) => updateItem(section.id, item.id, { price })}
                />
                <button
                  type="button"
                  aria-label="Hapus item"
                  title="Hapus item"
                  onClick={() => removeItem(section, item.id)}
                  className="col-span-2 sm:col-span-1 text-red-400 hover:text-red-600 text-xl font-bold leading-none py-2"
                >
                  ×
                </button>
              </div>
            ))}
          </div>

          <div className="flex justify-between items-center mt-4">
            <button
              type="button"
              onClick={() => updateSection(section.id, (s) => ({ ...s, items: [...s.items, newItem()] }))}
              className="text-blue-600 dark:text-blue-400 text-sm font-medium hover:underline"
            >
              + Tambah Item
            </button>
            <span className="text-sm font-semibold text-gray-700 dark:text-gray-200">Subtotal: {money(sectionTotal(section))}</span>
          </div>
        </section>
      ))}

      <button
        type="button"
        onClick={() => update({ sections: [...invoice.sections, newSection()] })}
        className="w-full border-2 border-dashed border-blue-300 dark:border-blue-800 text-blue-600 dark:text-blue-400 rounded-2xl py-3 hover:bg-blue-50 dark:hover:bg-blue-950/50 transition font-medium"
      >
        + Tambah Section
      </button>

      {/* Summary */}
      <section className={card}>
        <h2 className="font-bold text-gray-800 dark:text-gray-100 mb-4">Diskon, Pajak & Pembayaran</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className={label}>Diskon</label>
            <div className="flex gap-2">
              <NumberInput
                aria-label="Nilai diskon"
                className={`${input} flex-1 text-right`}
                value={invoice.discountValue}
                onChange={(discountValue) => update({ discountValue })}
              />
              <select
                aria-label="Jenis diskon"
                className={`${input} w-24`}
                value={invoice.discountType}
                onChange={(e) => update({ discountType: e.target.value as Invoice["discountType"] })}
              >
                <option value="percent">%</option>
                <option value="amount">{invoice.currency}</option>
              </select>
            </div>
          </div>
          <div>
            <label className={label}>Pajak (%)</label>
            <NumberInput
              aria-label="Pajak persen"
              className={`${input} text-right`}
              value={invoice.taxPercent}
              onChange={(taxPercent) => update({ taxPercent })}
            />
            <div className="flex gap-1.5 mt-1.5">
              {[0, 11, 12].map((t) => (
                <button
                  key={t}
                  type="button"
                  className="text-xs px-2 py-0.5 rounded-full border border-gray-300 dark:border-gray-700 text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800"
                  onClick={() => update({ taxPercent: t })}
                >
                  {t === 0 ? "Tanpa pajak" : `PPN ${t}%`}
                </button>
              ))}
            </div>
          </div>
          <div className="sm:col-span-2">
            <label className={label}>Sudah Dibayar (DP / termin)</label>
            <NumberInput
              aria-label="Jumlah sudah dibayar"
              className={`${input} text-right`}
              value={invoice.amountPaid}
              onChange={(amountPaid) => update({ amountPaid })}
            />
            <div className="flex flex-wrap gap-1.5 mt-1.5">
              {[30, 50].map((pct) => (
                <button
                  key={pct}
                  type="button"
                  className="text-xs px-2 py-0.5 rounded-full border border-gray-300 dark:border-gray-700 text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800"
                  onClick={() => update({ amountPaid: roundMoney((totals.total * pct) / 100, invoice.currency) })}
                >
                  DP {pct}%
                </button>
              ))}
              <button
                type="button"
                className="text-xs px-2 py-0.5 rounded-full border border-green-300 dark:border-green-800 text-green-700 dark:text-green-400 hover:bg-green-50 dark:hover:bg-green-950/50"
                onClick={() => update({ amountPaid: totals.total })}
              >
                Tandai Lunas
              </button>
              {invoice.amountPaid > 0 && (
                <button
                  type="button"
                  className="text-xs px-2 py-0.5 rounded-full text-gray-500 dark:text-gray-400 hover:text-red-600"
                  onClick={() => update({ amountPaid: 0 })}
                >
                  Reset
                </button>
              )}
            </div>
          </div>
          <div className="sm:col-span-2">
            <label className={label} htmlFor="inv-notes">
              Catatan <span className="font-normal text-gray-400 dark:text-gray-500">(opsional, tampil di PDF)</span>
            </label>
            <textarea
              id="inv-notes"
              rows={3}
              className={input}
              placeholder="mis. Pelunasan paling lambat H-3 acara. File dikirim via Google Drive."
              value={invoice.notes}
              onChange={(e) => update({ notes: e.target.value })}
            />
          </div>
        </div>

        <dl className="mt-6 border-t pt-4 space-y-1.5 text-sm">
          {(totals.discount > 0 || totals.tax > 0) && (
            <Row label="Subtotal" value={money(totals.subtotal)} />
          )}
          {totals.discount > 0 && <Row label="Diskon" value={`- ${money(totals.discount)}`} />}
          {totals.tax > 0 && <Row label={`Pajak (${invoice.taxPercent}%)`} value={money(totals.tax)} />}
          <Row label="Total" value={money(totals.total)} strong />
          {totals.paid > 0 && (
            <>
              <Row label="Sudah dibayar" value={`- ${money(totals.paid)}`} />
              <Row label="Sisa tagihan" value={money(totals.balance)} strong />
            </>
          )}
          {invoice.currency === "IDR" && totals.total > 0 && (
            <p className="text-xs italic text-gray-500 dark:text-gray-400 pt-1 text-right">
              {terbilang(totals.paid > 0 && totals.balance > 0 ? totals.balance : totals.total)}
            </p>
          )}
        </dl>
      </section>
    </div>
  );
}

function Row({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className={`flex justify-between gap-4 ${strong ? "text-lg font-bold text-gray-900 dark:text-gray-100" : "text-gray-600 dark:text-gray-300"}`}>
      <dt>{label}</dt>
      <dd className="tabular-nums">{value}</dd>
    </div>
  );
}
