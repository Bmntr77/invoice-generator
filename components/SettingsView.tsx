"use client";
import { useRef, useState } from "react";
import { CURRENCIES, formatMoney, todayISO, uid } from "@/lib/format";
import { readImageFile } from "@/lib/image";
import { DEFAULT_SETTINGS } from "@/lib/storage";
import type { ThemePref } from "@/lib/theme";
import type { Currency, Settings } from "@/lib/types";
import NumberInput from "./NumberInput";

interface Props {
  settings: Settings;
  invoiceCount: number;
  onChange: (settings: Settings) => void;
  onExport: () => void;
  onImport: (file: File) => void;
  themePref: ThemePref;
  onThemeChange: (pref: ThemePref) => void;
}

const input =
  "w-full border border-gray-300 dark:border-gray-700 rounded-lg px-3 py-2 bg-white dark:bg-gray-800 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500";
const label = "block text-xs font-semibold text-gray-600 dark:text-gray-300 mb-1";
const card = "bg-white dark:bg-gray-900 rounded-2xl shadow-sm border border-gray-200 dark:border-gray-800 p-4 sm:p-6";

export default function SettingsView({ settings, invoiceCount, onChange, onExport, onImport, themePref, onThemeChange }: Props) {
  const update = (patch: Partial<Settings>) => onChange({ ...settings, ...patch });
  const [newCatalog, setNewCatalog] = useState({ description: "", price: 0 });
  const importRef = useRef<HTMLInputElement>(null);

  const field = (key: keyof Settings, text: string, placeholder = "") => (
    <div>
      <label className={label} htmlFor={`set-${key}`}>
        {text}
      </label>
      <input
        id={`set-${key}`}
        className={input}
        placeholder={placeholder}
        value={settings[key] as string}
        onChange={(e) => update({ [key]: e.target.value } as Partial<Settings>)}
      />
    </div>
  );

  const upload = async (file: File | undefined, key: "signature" | "logo") => {
    if (!file) return;
    try {
      const dataUrl = key === "signature" ? await readImageFile(file, 600, 400) : await readImageFile(file, 400, 400);
      update({ [key]: dataUrl } as Partial<Settings>);
    } catch (e) {
      alert((e as Error).message);
    }
  };

  const addCatalogItem = () => {
    if (!newCatalog.description.trim()) return;
    update({
      catalog: [...settings.catalog, { id: uid(), description: newCatalog.description.trim(), price: newCatalog.price }],
    });
    setNewCatalog({ description: "", price: 0 });
  };

  return (
    <div className="space-y-5">
      <p className="text-sm text-gray-500 dark:text-gray-400">Semua perubahan di sini tersimpan otomatis di browser ini dan dipakai untuk invoice berikutnya.</p>

      <section className={card}>
        <h2 className="font-bold text-gray-800 dark:text-gray-100 mb-1">Tampilan</h2>
        <p className="text-sm text-gray-500 dark:text-gray-400 mb-4">Tema aplikasi di perangkat ini. PDF tetap putih supaya enak dicetak.</p>
        <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Tema">
          {(
            [
              ["light", "Terang"],
              ["dark", "Gelap"],
              ["system", "Ikuti Sistem"],
            ] as [ThemePref, string][]
          ).map(([value, text]) => (
            <button
              key={value}
              role="radio"
              aria-checked={themePref === value}
              onClick={() => onThemeChange(value)}
              className={`py-2.5 rounded-lg border text-sm font-medium ${
                themePref === value
                  ? "border-blue-600 bg-blue-50 text-blue-700 dark:border-blue-500 dark:bg-blue-950/50 dark:text-blue-300"
                  : "border-gray-300 dark:border-gray-700 text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-800"
              }`}
            >
              {text}
            </button>
          ))}
        </div>
      </section>

      <section className={card}>
        <h2 className="font-bold text-gray-800 dark:text-gray-100 mb-4">Usaha</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {field("businessName", "Nama Usaha", "Bg.Allery")}
          <div>
            <label className={label}>Logo (opsional)</label>
            <div className="flex items-center gap-3">
              {settings.logo ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={settings.logo} alt="Logo" className="h-10 w-auto border rounded bg-white" />
              ) : (
                <span className="text-sm text-gray-400 dark:text-gray-500">Belum ada logo</span>
              )}
              <label className="text-sm text-blue-600 dark:text-blue-400 hover:underline cursor-pointer">
                Upload
                <input type="file" accept="image/*" className="hidden" onChange={(e) => upload(e.target.files?.[0], "logo")} />
              </label>
              {settings.logo && (
                <button className="text-sm text-red-500 hover:underline" onClick={() => update({ logo: "" })}>
                  Hapus
                </button>
              )}
            </div>
          </div>
          <div className="sm:col-span-2">
            <label className={label} htmlFor="set-tagline">
              Tagline / Jenis Jasa (boleh beberapa baris)
            </label>
            <textarea
              id="set-tagline"
              rows={2}
              className={input}
              value={settings.tagline}
              onChange={(e) => update({ tagline: e.target.value })}
            />
          </div>
        </div>
      </section>

      <section className={card}>
        <h2 className="font-bold text-gray-800 dark:text-gray-100 mb-4">Pembayaran & Tanda Tangan</h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {field("bankName", "Bank", "BCA")}
          {field("accountNumber", "No. Rekening")}
          {field("accountHolder", "Atas Nama")}
          {field("signerName", "Nama di bawah tanda tangan")}
          <div className="sm:col-span-2">
            <label className={label}>Gambar Tanda Tangan</label>
            <div className="flex items-center gap-3 flex-wrap">
              {settings.signature ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={settings.signature} alt="Tanda tangan" className="h-12 w-auto border rounded bg-white" />
              ) : (
                <span className="text-sm text-gray-400 dark:text-gray-500">Tanpa tanda tangan</span>
              )}
              <label className="text-sm text-blue-600 dark:text-blue-400 hover:underline cursor-pointer">
                Ganti
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => upload(e.target.files?.[0], "signature")}
                />
              </label>
              {settings.signature !== DEFAULT_SETTINGS.signature && (
                <button className="text-sm text-gray-600 dark:text-gray-300 hover:underline" onClick={() => update({ signature: DEFAULT_SETTINGS.signature })}>
                  Pakai default
                </button>
              )}
              {settings.signature && (
                <button className="text-sm text-red-500 hover:underline" onClick={() => update({ signature: "" })}>
                  Hapus
                </button>
              )}
            </div>
          </div>
          <div className="sm:col-span-3">
            <label className={label} htmlFor="set-thanks">
              Teks penutup di PDF
            </label>
            <textarea
              id="set-thanks"
              rows={2}
              className={input}
              value={settings.thankYouText}
              onChange={(e) => update({ thankYouText: e.target.value })}
            />
          </div>
        </div>
      </section>

      <section className={card}>
        <h2 className="font-bold text-gray-800 dark:text-gray-100 mb-4">Default Invoice Baru</h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className={label} htmlFor="set-prefix">
              Awalan Nomor
            </label>
            <input
              id="set-prefix"
              className={`${input} font-mono`}
              value={settings.invoicePrefix}
              onChange={(e) => update({ invoicePrefix: e.target.value.toUpperCase().replace(/\s+/g, "") })}
            />
            <p className="text-xs text-gray-400 dark:text-gray-500 mt-1">Hasil: {settings.invoicePrefix || "INV"}-{todayISO().replace(/-/g, "")}-001</p>
          </div>
          <div>
            <label className={label} htmlFor="set-currency">
              Mata Uang
            </label>
            <select
              id="set-currency"
              className={input}
              value={settings.defaultCurrency}
              onChange={(e) => update({ defaultCurrency: e.target.value as Currency })}
            >
              {CURRENCIES.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={label}>Jatuh tempo (hari, 0 = kosong)</label>
            <NumberInput
              aria-label="Jatuh tempo default"
              className={input}
              value={settings.defaultDueDays}
              onChange={(n) => update({ defaultDueDays: Math.max(0, Math.round(n)) })}
            />
          </div>
          <div className="sm:col-span-3">
            <label className={label} htmlFor="set-notes">
              Catatan default
            </label>
            <textarea
              id="set-notes"
              rows={2}
              className={input}
              placeholder="mis. DP 50% untuk booking tanggal. Pelunasan paling lambat H-3."
              value={settings.defaultNotes}
              onChange={(e) => update({ defaultNotes: e.target.value })}
            />
          </div>
        </div>
      </section>

      <section className={card}>
        <h2 className="font-bold text-gray-800 dark:text-gray-100 mb-1">Daftar Jasa & Harga</h2>
        <p className="text-sm text-gray-500 dark:text-gray-400 mb-4">
          Waktu mengetik deskripsi item, jasa di sini muncul sebagai saran dan harganya terisi otomatis.
        </p>
        <ul className="space-y-2 mb-4">
          {settings.catalog.map((c) => (
            <li key={c.id} className="grid grid-cols-12 gap-2 items-center">
              <input
                className={`${input} col-span-12 sm:col-span-7`}
                value={c.description}
                aria-label="Nama jasa"
                onChange={(e) =>
                  update({ catalog: settings.catalog.map((x) => (x.id === c.id ? { ...x, description: e.target.value } : x)) })
                }
              />
              <NumberInput
                aria-label="Harga jasa"
                className={`${input} col-span-9 sm:col-span-4 text-right`}
                value={c.price}
                onChange={(price) => update({ catalog: settings.catalog.map((x) => (x.id === c.id ? { ...x, price } : x)) })}
              />
              <button
                aria-label="Hapus jasa"
                className="col-span-3 sm:col-span-1 text-red-400 hover:text-red-600 text-xl font-bold"
                onClick={() => update({ catalog: settings.catalog.filter((x) => x.id !== c.id) })}
              >
                ×
              </button>
            </li>
          ))}
          {settings.catalog.length === 0 && <li className="text-sm text-gray-400 dark:text-gray-500">Belum ada jasa tersimpan.</li>}
        </ul>
        <div className="grid grid-cols-12 gap-2 items-center">
          <input
            className={`${input} col-span-12 sm:col-span-7`}
            placeholder="mis. Wedding Full Day (Foto + Video)"
            value={newCatalog.description}
            onChange={(e) => setNewCatalog({ ...newCatalog, description: e.target.value })}
            onKeyDown={(e) => e.key === "Enter" && addCatalogItem()}
          />
          <NumberInput
            aria-label="Harga jasa baru"
            className={`${input} col-span-8 sm:col-span-3 text-right`}
            placeholder="Harga"
            value={newCatalog.price}
            onChange={(price) => setNewCatalog({ ...newCatalog, price })}
          />
          <button
            className="col-span-4 sm:col-span-2 bg-gray-900 dark:bg-gray-100 text-white dark:text-gray-900 rounded-lg py-2 text-sm font-medium hover:bg-gray-700 dark:hover:bg-gray-300 disabled:opacity-40"
            disabled={!newCatalog.description.trim()}
            onClick={addCatalogItem}
          >
            Tambah
          </button>
        </div>
        {newCatalog.price > 0 && (
          <p className="text-xs text-gray-400 dark:text-gray-500 mt-1">{formatMoney(newCatalog.price, settings.defaultCurrency)}</p>
        )}
      </section>

      <section className={card}>
        <h2 className="font-bold text-gray-800 dark:text-gray-100 mb-1">Backup Data</h2>
        <p className="text-sm text-gray-500 dark:text-gray-400 mb-4">
          Data invoice cuma tersimpan di browser ini. Download backup secara berkala, dan pakai file itu untuk pindah ke HP atau laptop lain.
        </p>
        <div className="flex flex-wrap gap-2">
          <button onClick={onExport} className="px-4 py-2 rounded-lg bg-gray-900 dark:bg-gray-100 text-white dark:text-gray-900 text-sm font-medium hover:bg-gray-700 dark:hover:bg-gray-300">
            Download Backup ({invoiceCount} invoice)
          </button>
          <button
            onClick={() => importRef.current?.click()}
            className="px-4 py-2 rounded-lg border border-gray-300 dark:border-gray-700 text-sm font-medium hover:bg-gray-50 dark:hover:bg-gray-800"
          >
            Pulihkan dari Backup…
          </button>
          <input
            ref={importRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) onImport(f);
              e.target.value = "";
            }}
          />
        </div>
      </section>
    </div>
  );
}
