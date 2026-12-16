"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { computeTotals, isFilledItem } from "@/lib/calc";
import { formatDateLong, formatMoney, todayISO, toWhatsAppNumber } from "@/lib/format";
import { buildInvoicePdf, pdfFileName } from "@/lib/pdf";
import {
  createInvoice,
  duplicateInvoice,
  isBlankInvoice,
  loadActiveId,
  loadInvoices,
  loadSettings,
  makeBackup,
  mergeInvoices,
  parseBackup,
  saveActiveId,
  saveInvoices,
  saveSettings,
} from "@/lib/storage";
import { useTheme } from "@/lib/theme";
import type { Invoice, Settings } from "@/lib/types";
import HistoryView from "./HistoryView";
import InvoiceEditor from "./InvoiceEditor";
import Modal from "./Modal";
import SettingsView from "./SettingsView";

type Tab = "editor" | "history" | "settings";

interface PdfState {
  url: string;
  file: File;
}

const validate = (inv: Invoice): string[] => {
  const errors: string[] = [];
  if (!inv.clientName.trim()) errors.push("Nama klien belum diisi.");
  if (!inv.issueDate) errors.push("Tanggal invoice belum diisi.");
  if (!inv.number.trim()) errors.push("No. invoice belum diisi.");
  const items = inv.sections.flatMap((s) => s.items);
  if (!items.some(isFilledItem)) errors.push("Belum ada item yang diisi.");
  if (items.some((i) => !i.description.trim() && Number(i.price) > 0)) {
    errors.push("Ada item yang punya harga tapi belum ada deskripsinya.");
  }
  return errors;
};

const whatsappMessage = (inv: Invoice, settings: Settings) => {
  const t = computeTotals(inv);
  const m = (n: number) => formatMoney(n, inv.currency);
  const lines = [
    `Halo ${inv.clientName.trim() || "Kak"},`,
    "",
    `Berikut invoice ${inv.number} dari ${settings.businessName}.`,
    `Total: ${m(t.total)}`,
  ];
  if (t.paid > 0) {
    lines.push(`Sudah dibayar: ${m(t.paid)}`);
    lines.push(t.balance > 0 ? `Sisa tagihan: ${m(t.balance)}` : "Status: LUNAS");
  }
  if (inv.dueDate && t.balance > 0) lines.push(`Jatuh tempo: ${formatDateLong(inv.dueDate)}`);
  if (t.balance > 0 && settings.accountNumber.trim()) {
    lines.push("");
    lines.push(
      `Pembayaran via transfer ${settings.bankName.trim()} ${settings.accountNumber.trim()} a.n. ${settings.accountHolder.trim()}`.replace(
        /\s+/g,
        " ",
      ),
    );
  }
  lines.push("");
  lines.push("Terima kasih!");
  return lines.join("\n");
};

export default function InvoiceApp() {
  // This component is rendered client-side only (see ClientApp), so localStorage is available here.
  const [settings, setSettings] = useState<Settings>(loadSettings);
  const [invoices, setInvoices] = useState<Invoice[]>(loadInvoices);
  const [current, setCurrent] = useState<Invoice>(() => {
    const activeId = loadActiveId();
    return invoices.find((i) => i.id === activeId) ?? createInvoice(invoices, settings);
  });
  const [tab, setTab] = useState<Tab>("editor");
  const [errors, setErrors] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState<PdfState | null>(null);
  const [send, setSend] = useState<PdfState | null>(null);
  const [toast, setToast] = useState<{ text: string; error?: boolean } | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const theme = useTheme();

  const showToast = useCallback((text: string, error = false) => {
    setToast({ text, error });
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), error ? 6000 : 2500);
  }, []);

  // ---------- Persist ----------
  useEffect(() => {
    // warm up the PDF libraries so the first download feels instant
    import("jspdf");
    import("jspdf-autotable");
  }, []);

  useEffect(() => {
    saveActiveId(current.id);
  }, [current.id]);

  const commitInvoices = (next: Invoice[]) => {
    setInvoices(next);
    if (!saveInvoices(next)) {
      showToast("Gagal menyimpan: penyimpanan browser penuh. Download backup lalu hapus invoice lama.", true);
    }
  };

  const commitSettings = (next: Settings) => {
    setSettings(next);
    if (!saveSettings(next)) {
      showToast("Gagal menyimpan pengaturan: gambar logo/tanda tangan terlalu besar.", true);
    }
  };

  // ---------- Invoice actions ----------
  const changeCurrent = (next: Invoice) => {
    const stamped = { ...next, updatedAt: Date.now() };
    setCurrent(stamped);
    if (errors.length) setErrors(validate(stamped));
    const exists = invoices.some((i) => i.id === stamped.id);
    if (exists) commitInvoices(invoices.map((i) => (i.id === stamped.id ? stamped : i)));
    else if (!isBlankInvoice(stamped)) commitInvoices([stamped, ...invoices]);
  };

  const openInvoice = (inv: Invoice) => {
    setCurrent(inv);
    setErrors([]);
    setTab("editor");
    window.scrollTo({ top: 0 });
  };

  const newInvoice = () => {
    if (isBlankInvoice(current) && !invoices.some((i) => i.id === current.id)) {
      openInvoice(current);
      return;
    }
    openInvoice(createInvoice(invoices, settings));
  };

  const duplicate = (id: string) => {
    const source = invoices.find((i) => i.id === id);
    if (!source) return;
    const copy = duplicateInvoice(source, invoices, settings);
    commitInvoices([copy, ...invoices]);
    openInvoice(copy);
    showToast(`Invoice diduplikat jadi ${copy.number}`);
  };

  const remove = (id: string) => {
    const rest = invoices.filter((i) => i.id !== id);
    commitInvoices(rest);
    if (current.id === id) setCurrent(createInvoice(rest, settings));
    showToast("Invoice dihapus");
  };

  // ---------- PDF actions ----------
  const makePdf = async (): Promise<PdfState | null> => {
    setBusy(true);
    try {
      const doc = await buildInvoicePdf(current, settings);
      const blob = doc.output("blob");
      const file = new File([blob], pdfFileName(current), { type: "application/pdf" });
      return { url: URL.createObjectURL(blob), file };
    } catch (e) {
      console.error(e);
      showToast("PDF gagal dibuat. Coba lagi.", true);
      return null;
    } finally {
      setBusy(false);
    }
  };

  const requireValid = () => {
    const errs = validate(current);
    setErrors(errs);
    if (errs.length) {
      window.scrollTo({ top: 0, behavior: "smooth" });
      return false;
    }
    return true;
  };

  const downloadFile = (state: PdfState) => {
    const a = document.createElement("a");
    a.href = state.url;
    a.download = state.file.name;
    document.body.appendChild(a);
    a.click();
    a.remove();
  };

  const onDownload = async () => {
    if (!requireValid()) return;
    const pdf = await makePdf();
    if (!pdf) return;
    downloadFile(pdf);
    setTimeout(() => URL.revokeObjectURL(pdf.url), 10_000);
    showToast("PDF terdownload");
  };

  const onPreview = async () => {
    const pdf = await makePdf();
    if (pdf) setPreview(pdf);
  };

  const onSend = async () => {
    if (!requireValid()) return;
    const pdf = await makePdf();
    if (pdf) setSend(pdf);
  };

  const closePreview = useCallback(() => {
    setPreview((p) => {
      if (p) URL.revokeObjectURL(p.url);
      return null;
    });
  }, []);

  const closeSend = useCallback(() => {
    setSend((p) => {
      if (p) URL.revokeObjectURL(p.url);
      return null;
    });
  }, []);

  // ---------- Backup ----------
  const exportBackup = () => {
    const blob = new Blob([JSON.stringify(makeBackup(settings, invoices), null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `invoice-backup-${todayISO()}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  };

  const importBackup = async (file: File) => {
    try {
      const data = parseBackup(await file.text());
      if (
        !confirm(
          `Pulihkan ${data.invoices.length} invoice dari backup?\n\nInvoice yang sudah ada tetap disimpan. Pengaturan (nama usaha, rekening, tanda tangan) akan diganti dengan yang ada di backup.`,
        )
      )
        return;
      commitSettings(data.settings);
      commitInvoices(mergeInvoices(invoices, data.invoices));
      showToast(`${data.invoices.length} invoice dipulihkan`);
    } catch (e) {
      showToast((e as Error).message, true);
    }
  };

  const totals = computeTotals(current);
  const duplicateNumber = invoices.some((i) => i.id !== current.id && i.number.trim() === current.number.trim());
  const waText = whatsappMessage(current, settings);
  const waUrl = `https://wa.me/${current.clientPhone.trim() ? toWhatsAppNumber(current.clientPhone) : ""}?text=${encodeURIComponent(waText)}`;
  const canShareFile =
    typeof navigator !== "undefined" &&
    !!send &&
    typeof navigator.canShare === "function" &&
    navigator.canShare({ files: [send.file] });

  return (
    <main className="min-h-screen bg-gray-100 dark:bg-gray-950 pb-32">
      <header className="bg-white dark:bg-gray-900 border-b border-gray-200 dark:border-gray-800 sticky top-0 z-30">
        <div className="max-w-3xl mx-auto px-4 pt-3 flex items-center justify-between gap-2">
          <h1 className="text-lg sm:text-xl font-bold text-gray-800 dark:text-gray-100 truncate">🧾 Invoice {settings.businessName}</h1>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              onClick={() => theme.setPref(theme.isDark ? "light" : "dark")}
              title={theme.isDark ? "Ganti ke mode terang" : "Ganti ke mode gelap"}
              aria-label={theme.isDark ? "Ganti ke mode terang" : "Ganti ke mode gelap"}
              className="w-9 h-9 flex items-center justify-center rounded-lg text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800"
            >
              {theme.isDark ? <SunIcon /> : <MoonIcon />}
            </button>
            <button
              onClick={newInvoice}
              className="shrink-0 bg-blue-600 text-white text-sm font-semibold px-3 py-1.5 rounded-lg hover:bg-blue-700"
            >
              + Invoice Baru
            </button>
          </div>
        </div>
        <nav className="max-w-3xl mx-auto px-4 flex gap-1 mt-2" aria-label="Menu">
          {(
            [
              ["editor", "Invoice"],
              ["history", `Riwayat (${invoices.length})`],
              ["settings", "Pengaturan"],
            ] as [Tab, string][]
          ).map(([key, text]) => (
            <button
              key={key}
              onClick={() => {
                setTab(key);
                window.scrollTo({ top: 0 });
              }}
              className={`px-3 py-2 text-sm font-medium border-b-2 -mb-px ${
                tab === key ? "border-blue-600 text-blue-700 dark:text-blue-300" : "border-transparent text-gray-500 dark:text-gray-400 hover:text-gray-800 dark:hover:text-gray-100"
              }`}
            >
              {text}
            </button>
          ))}
        </nav>
      </header>

      <div className="max-w-3xl mx-auto px-4 py-5">
        {tab === "editor" && (
          <InvoiceEditor
            invoice={current}
            settings={settings}
            errors={errors}
            duplicateNumber={duplicateNumber}
            onChange={changeCurrent}
          />
        )}
        {tab === "history" && (
          <HistoryView
            invoices={invoices}
            activeId={current.id}
            onOpen={(id) => {
              const inv = invoices.find((i) => i.id === id);
              if (inv) openInvoice(inv);
            }}
            onDuplicate={duplicate}
            onDelete={remove}
            onNew={newInvoice}
          />
        )}
        {tab === "settings" && (
          <SettingsView
            settings={settings}
            invoiceCount={invoices.length}
            onChange={commitSettings}
            themePref={theme.pref}
            onThemeChange={theme.setPref}
            onExport={exportBackup}
            onImport={importBackup}
          />
        )}
      </div>

      {tab === "editor" && (
        <div className="fixed bottom-0 inset-x-0 z-30 bg-white/95 dark:bg-gray-900/95 backdrop-blur border-t border-gray-200 dark:border-gray-800">
          <div className="max-w-3xl mx-auto px-4 py-3 flex items-center gap-2">
            <div className="flex-1 min-w-0">
              <div className="text-xs text-gray-500 dark:text-gray-400">{totals.paid > 0 && totals.balance > 0 ? "Sisa tagihan" : "Total"}</div>
              <div className="font-bold text-gray-900 dark:text-gray-100 tabular-nums truncate">
                {formatMoney(totals.paid > 0 && totals.balance > 0 ? totals.balance : totals.total, current.currency)}
              </div>
            </div>
            <button
              onClick={onPreview}
              disabled={busy}
              className="px-3 sm:px-4 py-2.5 rounded-xl border border-gray-300 dark:border-gray-700 text-sm font-semibold text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-800 disabled:opacity-50"
            >
              Preview
            </button>
            <button
              onClick={onSend}
              disabled={busy}
              className="px-3 sm:px-4 py-2.5 rounded-xl bg-green-600 text-white text-sm font-semibold hover:bg-green-700 disabled:opacity-50"
            >
              Kirim
            </button>
            <button
              onClick={onDownload}
              disabled={busy}
              className="px-3 sm:px-4 py-2.5 rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 disabled:opacity-50"
            >
              {busy ? "Membuat…" : "Download PDF"}
            </button>
          </div>
        </div>
      )}

      {preview && (
        <Modal title={`Preview ${current.number}`} onClose={closePreview} wide>
          <div className="h-full flex flex-col">
            <iframe src={preview.url} title="Preview PDF" className="flex-1 w-full min-h-[60vh]" />
            <div className="flex flex-wrap gap-2 justify-end p-3 border-t">
              <a href={preview.url} target="_blank" rel="noreferrer" className="px-4 py-2 rounded-lg border text-sm font-medium hover:bg-gray-50 dark:hover:bg-gray-800">
                Buka di tab baru
              </a>
              <button
                onClick={() => {
                  closePreview();
                  onDownload();
                }}
                className="px-4 py-2 rounded-lg bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700"
              >
                Download PDF
              </button>
            </div>
          </div>
        </Modal>
      )}

      {send && (
        <Modal title="Kirim ke Klien" onClose={closeSend}>
          <div className="p-4 sm:p-6 space-y-4">
            {canShareFile ? (
              <button
                onClick={async () => {
                  try {
                    await navigator.share({ files: [send.file], title: send.file.name, text: waText });
                  } catch (e) {
                    if ((e as Error).name !== "AbortError") showToast("Gagal membuka menu bagikan.", true);
                  }
                }}
                className="w-full py-3 rounded-xl bg-green-600 text-white font-semibold hover:bg-green-700"
              >
                Bagikan PDF (WhatsApp, dll.)
              </button>
            ) : (
              <ol className="text-sm text-gray-600 dark:text-gray-300 list-decimal pl-5 space-y-1">
                <li>Download PDF-nya.</li>
                <li>Buka WhatsApp, pesan sudah otomatis terisi.</li>
                <li>Lampirkan PDF yang tadi didownload, lalu kirim.</li>
              </ol>
            )}
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => {
                  downloadFile(send);
                  showToast("PDF terdownload");
                }}
                className="py-2.5 rounded-xl border border-gray-300 dark:border-gray-700 text-sm font-semibold hover:bg-gray-50 dark:hover:bg-gray-800"
              >
                Download PDF
              </button>
              <a
                href={waUrl}
                target="_blank"
                rel="noreferrer"
                className="py-2.5 rounded-xl border border-green-600 text-green-700 dark:text-green-400 text-sm font-semibold text-center hover:bg-green-50 dark:hover:bg-green-950/50"
              >
                Buka WhatsApp
              </a>
            </div>
            {!current.clientPhone.trim() && (
              <p className="text-xs text-gray-500 dark:text-gray-400">Isi No. WhatsApp klien supaya chat-nya langsung terbuka ke nomor itu.</p>
            )}
            <div>
              <div className="flex items-center justify-between mb-1">
                <span className="text-xs font-semibold text-gray-600 dark:text-gray-300">Pesan</span>
                <button
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(waText);
                      showToast("Pesan disalin");
                    } catch {
                      showToast("Gagal menyalin pesan", true);
                    }
                  }}
                  className="text-xs text-blue-600 dark:text-blue-400 hover:underline"
                >
                  Salin pesan
                </button>
              </div>
              <pre className="whitespace-pre-wrap text-sm bg-gray-50 dark:bg-gray-800/50 border rounded-lg p-3 font-sans text-gray-700 dark:text-gray-200">{waText}</pre>
            </div>
          </div>
        </Modal>
      )}

      {toast && (
        <div
          role="status"
          className={`fixed left-1/2 -translate-x-1/2 bottom-24 z-50 px-4 py-2.5 rounded-xl shadow-lg text-sm font-medium max-w-[90vw] ${
            toast.error ? "bg-red-600 text-white" : "bg-gray-900 dark:bg-gray-100 text-white dark:text-gray-900"
          }`}
        >
          {toast.text}
        </div>
      )}
    </main>
  );
}

function SunIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" />
    </svg>
  );
}

function MoonIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
    </svg>
  );
}
