"use client";
import dynamic from "next/dynamic";

// Invoices and settings live in localStorage, so the app only renders in the browser.
const InvoiceApp = dynamic(() => import("./InvoiceApp"), {
  ssr: false,
  loading: () => (
    <main className="min-h-screen bg-gray-100 dark:bg-gray-950 flex items-center justify-center text-gray-400 dark:text-gray-500 text-sm">Memuat…</main>
  ),
});

export default function ClientApp() {
  return <InvoiceApp />;
}
