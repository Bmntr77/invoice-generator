"use client";
import { useMemo, useState } from "react";
import { computeTotals, STATUS_LABEL, STATUS_STYLE } from "@/lib/calc";
import { formatDateShort, formatMoney } from "@/lib/format";
import type { Invoice, PaymentStatus } from "@/lib/types";

interface Props {
  invoices: Invoice[];
  activeId: string;
  onOpen: (id: string) => void;
  onDuplicate: (id: string) => void;
  onDelete: (id: string) => void;
  onNew: () => void;
}

type Filter = "all" | PaymentStatus;

export default function HistoryView({ invoices, activeId, onOpen, onDuplicate, onDelete, onNew }: Props) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");

  const rows = useMemo(
    () =>
      invoices
        .map((inv) => ({ inv, totals: computeTotals(inv) }))
        .sort((a, b) => b.inv.updatedAt - a.inv.updatedAt),
    [invoices],
  );

  const outstanding = useMemo(() => {
    const byCurrency = new Map<string, number>();
    for (const { inv, totals } of rows) {
      if (totals.status !== "paid" && totals.balance > 0) {
        byCurrency.set(inv.currency, (byCurrency.get(inv.currency) ?? 0) + totals.balance);
      }
    }
    return [...byCurrency.entries()];
  }, [rows]);

  const q = query.trim().toLowerCase();
  const visible = rows.filter(
    ({ inv, totals }) =>
      (filter === "all" || totals.status === filter) &&
      (!q || inv.clientName.toLowerCase().includes(q) || inv.number.toLowerCase().includes(q)),
  );

  const counts = rows.reduce(
    (acc, { totals }) => ({ ...acc, [totals.status]: acc[totals.status] + 1 }),
    { unpaid: 0, partial: 0, paid: 0 } as Record<PaymentStatus, number>,
  );

  if (invoices.length === 0) {
    return (
      <div className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-200 dark:border-gray-800 p-10 text-center">
        <p className="text-gray-600 dark:text-gray-300 mb-4">Belum ada invoice yang tersimpan.</p>
        <button onClick={onNew} className="bg-blue-600 text-white px-5 py-2.5 rounded-xl font-semibold hover:bg-blue-700">
          Buat Invoice Pertama
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <Stat label="Total invoice" value={String(rows.length)} />
        <Stat label="Belum bayar" value={String(counts.unpaid)} />
        <Stat label="DP / sebagian" value={String(counts.partial)} />
        <Stat
          label="Belum tertagih"
          value={outstanding.length ? outstanding.map(([c, n]) => formatMoney(n, c as Invoice["currency"])).join(" + ") : "-"}
        />
      </div>

      <div className="flex flex-col sm:flex-row gap-2">
        <input
          type="search"
          placeholder="Cari nama klien atau nomor invoice…"
          className="flex-1 border border-gray-300 dark:border-gray-700 rounded-lg px-3 py-2 bg-white dark:bg-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <div className="flex gap-1 overflow-x-auto">
          {(["all", "unpaid", "partial", "paid"] as Filter[]).map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`whitespace-nowrap text-sm px-3 py-2 rounded-lg border ${
                filter === f ? "bg-gray-900 dark:bg-gray-100 text-white dark:text-gray-900 border-gray-900 dark:border-gray-100" : "bg-white dark:bg-gray-900 text-gray-700 dark:text-gray-200 border-gray-300 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-800"
              }`}
            >
              {f === "all" ? "Semua" : STATUS_LABEL[f]}
            </button>
          ))}
        </div>
      </div>

      <ul className="space-y-2">
        {visible.map(({ inv, totals }) => (
          <li
            key={inv.id}
            className={`bg-white dark:bg-gray-900 rounded-xl border p-4 flex flex-col sm:flex-row sm:items-center gap-3 ${
              inv.id === activeId ? "border-blue-400 ring-1 ring-blue-200 dark:border-blue-600 dark:ring-blue-900" : "border-gray-200 dark:border-gray-800"
            }`}
          >
            <button onClick={() => onOpen(inv.id)} className="flex-1 text-left min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-semibold text-gray-900 dark:text-gray-100 truncate">{inv.clientName || "(tanpa nama)"}</span>
                <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${STATUS_STYLE[totals.status]}`}>
                  {STATUS_LABEL[totals.status]}
                </span>
              </div>
              <div className="text-xs text-gray-500 dark:text-gray-400 mt-0.5 font-mono">
                {inv.number} · {formatDateShort(inv.issueDate)}
              </div>
            </button>
            <div className="sm:text-right">
              <div className="font-semibold tabular-nums">{formatMoney(totals.total, inv.currency)}</div>
              {totals.status === "partial" && (
                <div className="text-xs text-gray-500 dark:text-gray-400 tabular-nums">sisa {formatMoney(totals.balance, inv.currency)}</div>
              )}
            </div>
            <div className="flex gap-1 text-sm">
              <button onClick={() => onOpen(inv.id)} className="px-3 py-1.5 rounded-lg text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/50">
                Buka
              </button>
              <button onClick={() => onDuplicate(inv.id)} className="px-3 py-1.5 rounded-lg text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-800">
                Duplikat
              </button>
              <button
                onClick={() => {
                  if (confirm(`Hapus invoice ${inv.number} (${inv.clientName || "tanpa nama"})? Ini tidak bisa dibatalkan.`)) {
                    onDelete(inv.id);
                  }
                }}
                className="px-3 py-1.5 rounded-lg text-red-600 hover:bg-red-50 dark:hover:bg-red-950/50"
              >
                Hapus
              </button>
            </div>
          </li>
        ))}
        {visible.length === 0 && <li className="text-center text-gray-500 dark:text-gray-400 py-8">Tidak ada invoice yang cocok.</li>}
      </ul>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-3">
      <div className="text-xs text-gray-500 dark:text-gray-400">{label}</div>
      <div className="font-bold text-gray-900 dark:text-gray-100 tabular-nums truncate" title={value}>
        {value}
      </div>
    </div>
  );
}
