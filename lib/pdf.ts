import type { jsPDF as JsPDF } from "jspdf";
import { computeTotals, isFilledItem, itemTotal, sectionTotal } from "./calc";
import { formatDateLong, formatMoney, terbilang } from "./format";
import type { Invoice, Settings } from "./types";

// A4 portrait, millimetres.
const PAGE_H = 297;
const LEFT = 14;
const RIGHT = 196;
const RIGHT_MARGIN = 210 - RIGHT;
const WIDTH = RIGHT - LEFT;
const TOP = 20;
const BOTTOM = 280; // leave room for the page footer

const imageFormat = (dataUrl: string) => (/^data:image\/jpe?g/i.test(dataUrl) ? "JPEG" : "PNG");

export const pdfFileName = (invoice: Invoice) => {
  const client = invoice.clientName.trim().replace(/[^\w\- ]+/g, "").replace(/\s+/g, "-");
  return `invoice-${invoice.number || "draft"}${client ? `-${client}` : ""}.pdf`;
};

export async function buildInvoicePdf(invoice: Invoice, settings: Settings): Promise<JsPDF> {
  const { default: jsPDF } = await import("jspdf");
  const autoTable = (await import("jspdf-autotable")).default;

  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const money = (n: number) => formatMoney(n, invoice.currency);
  const totals = computeTotals(invoice);
  let y = 0;

  /** Starts a new page when the next block of `height` mm would not fit. */
  const ensureSpace = (height: number) => {
    if (y + height > BOTTOM) {
      doc.addPage();
      y = TOP;
    }
  };

  // ---------- Header ----------
  doc.setTextColor(0);
  doc.setFontSize(28);
  doc.setFont("helvetica", "bold");
  doc.text("INVOICE", LEFT, 20);

  if (totals.status === "paid") {
    const w = doc.getTextWidth("INVOICE");
    doc.setFontSize(12);
    doc.setTextColor(22, 128, 61);
    doc.text("LUNAS", LEFT + w + 4, 20);
    doc.setTextColor(0);
  }

  doc.setFontSize(13);
  doc.setFont("helvetica", "bold");
  doc.text(settings.businessName, RIGHT, 14, { align: "right" });
  const nameWidth = doc.getTextWidth(settings.businessName);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  const taglineLines = settings.tagline ? settings.tagline.split("\n") : [];
  if (taglineLines.length) doc.text(taglineLines, RIGHT, 20, { align: "right" });
  const taglineWidth = Math.max(0, ...taglineLines.map((l) => doc.getTextWidth(l)));

  if (settings.logo) {
    try {
      const props = doc.getImageProperties(settings.logo);
      const h = 16;
      const w = Math.min((props.width / props.height) * h, 40);
      const x = RIGHT - Math.max(nameWidth, taglineWidth) - 4 - w;
      doc.addImage(settings.logo, imageFormat(settings.logo), x, 7, w, h);
    } catch {
      /* skip a broken logo instead of failing the whole PDF */
    }
  }

  const headerBottom = Math.max(28, 20 + taglineLines.length * 3.5 + 1);
  doc.setLineWidth(0.5);
  doc.line(LEFT, headerBottom, RIGHT, headerBottom);

  // ---------- Client & invoice info ----------
  y = headerBottom + 8;
  doc.setFontSize(10);

  let leftY = y;
  doc.setFont("helvetica", "bold");
  doc.text("KEPADA :", LEFT, leftY);
  doc.setFont("helvetica", "normal");
  leftY += 6;
  doc.text(invoice.clientName || "-", LEFT, leftY);
  if (invoice.clientPhone.trim()) {
    leftY += 5;
    doc.text(invoice.clientPhone.trim(), LEFT, leftY);
  }
  if (invoice.clientAddress.trim()) {
    const lines = doc.splitTextToSize(invoice.clientAddress.trim(), 110) as string[];
    leftY += 5;
    doc.text(lines, LEFT, leftY);
    leftY += (lines.length - 1) * 4.5;
  }

  const RX = 140;
  let rightY = y;
  const infoRow = (label: string, value: string) => {
    doc.setFont("helvetica", "bold");
    doc.text(label, RX, rightY);
    doc.setFont("helvetica", "normal");
    doc.text(value, RX, rightY + 6);
    rightY += 13;
  };
  infoRow("TANGGAL :", formatDateLong(invoice.issueDate));
  infoRow("NO INVOICE :", invoice.number);
  if (invoice.dueDate) infoRow("JATUH TEMPO :", formatDateLong(invoice.dueDate));
  rightY -= 7;

  y = Math.max(leftY, rightY) + 10;

  // ---------- Sections ----------
  const sections = invoice.sections
    .map((s) => ({ ...s, items: s.items.filter(isFilledItem) }))
    .filter((s) => s.items.length > 0);
  const showSectionTotals = sections.length > 1;

  sections.forEach((section) => {
    // keep the title together with at least the table head and one row
    ensureSpace(section.title.trim() ? 26 : 20);
    if (section.title.trim()) {
      doc.setFontSize(12);
      doc.setFont("helvetica", "bold");
      doc.text(section.title.trim().toUpperCase(), LEFT, y);
      y += 4;
    }

    const body: (string | { content: string; colSpan?: number; styles?: object })[][] = section.items.map((item) => [
      item.description,
      String(item.qty),
      money(Number(item.price)),
      money(itemTotal(item)),
    ]);
    if (showSectionTotals) {
      body.push([
        { content: "Jumlah Total", colSpan: 3, styles: { halign: "right", fontStyle: "bold" } },
        { content: money(sectionTotal(section)), styles: { fontStyle: "bold" } },
      ]);
    }

    autoTable(doc, {
      startY: y,
      margin: { left: LEFT, right: RIGHT_MARGIN, top: TOP, bottom: PAGE_H - BOTTOM },
      head: [["Deskripsi Item", "QTY", "Harga Satuan", "Total"]],
      body,
      headStyles: { fillColor: [20, 30, 48], textColor: 255, fontStyle: "bold" },
      styles: { fontSize: 9, cellPadding: 3 },
      columnStyles: {
        0: { cellWidth: 82 },
        1: { halign: "center", cellWidth: 18 },
        2: { halign: "right", cellWidth: 41 },
        3: { halign: "right", cellWidth: 41 },
      },
    });

    y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 10;
  });

  // ---------- Totals ----------
  const rows: { label: string; value: string; bold?: boolean }[] = [];
  const hasAdjustments = totals.discount > 0 || totals.tax > 0;
  if (hasAdjustments) rows.push({ label: "SUBTOTAL", value: money(totals.subtotal) });
  if (totals.discount > 0) {
    const pct = invoice.discountType === "percent" ? ` (${invoice.discountValue}%)` : "";
    rows.push({ label: `DISKON${pct}`, value: `- ${money(totals.discount)}` });
  }
  if (totals.tax > 0) rows.push({ label: `PAJAK (${invoice.taxPercent}%)`, value: money(totals.tax) });
  rows.push({ label: "TOTAL", value: money(totals.total), bold: true });
  if (totals.paid > 0) {
    rows.push({ label: totals.status === "paid" ? "SUDAH DIBAYAR" : "SUDAH DIBAYAR (DP)", value: `- ${money(totals.paid)}` });
    rows.push({ label: "SISA TAGIHAN", value: money(totals.balance), bold: true });
  }

  ensureSpace(rows.length * 7 + 4);
  doc.setFontSize(10);
  rows.forEach((row) => {
    doc.setFont("helvetica", row.bold ? "bold" : "normal");
    doc.text(row.label, 120, y);
    doc.text(row.value, RIGHT, y, { align: "right" });
    y += 7;
  });

  if (invoice.currency === "IDR" && totals.total > 0) {
    const amount = totals.paid > 0 && totals.balance > 0 ? totals.balance : totals.total;
    const label = totals.paid > 0 && totals.balance > 0 ? "Terbilang (sisa tagihan): " : "Terbilang: ";
    doc.setFont("helvetica", "italic");
    doc.setFontSize(9);
    const lines = doc.splitTextToSize(`${label}${terbilang(amount)}`, WIDTH) as string[];
    ensureSpace(lines.length * 4.5 + 2);
    doc.text(lines, LEFT, y);
    y += lines.length * 4.5;
  }

  y += 2;
  doc.setLineWidth(0.3);
  doc.line(LEFT, y, RIGHT, y);
  y += 10;

  // ---------- Notes ----------
  if (invoice.notes.trim()) {
    doc.setFontSize(10);
    doc.setFont("helvetica", "normal");
    const lines = doc.splitTextToSize(invoice.notes.trim(), WIDTH) as string[];
    ensureSpace(12);
    doc.setFont("helvetica", "bold");
    doc.text("CATATAN :", LEFT, y);
    y += 6;
    doc.setFont("helvetica", "normal");
    lines.forEach((line) => {
      ensureSpace(5);
      doc.text(line, LEFT, y);
      y += 5;
    });
    y += 6;
  }

  // ---------- Payment, signature, thank you (kept together) ----------
  const thankLines = settings.thankYouText.trim() ? settings.thankYouText.trim().split("\n") : [];
  ensureSpace(Math.max(40, 42 + thankLines.length * 7 - 7));

  doc.setFontSize(10);
  doc.setFont("helvetica", "bold");
  doc.text("PEMBAYARAN :", LEFT, y);
  doc.setFont("helvetica", "normal");
  let payY = y + 7;
  if (totals.status === "paid") {
    doc.text("Pembayaran sudah kami terima. Terima kasih!", LEFT, payY);
    payY += 7;
  } else {
    doc.text("Silahkan transfer ke rekening", LEFT, payY);
    payY += 7;
  }
  if (settings.accountNumber.trim()) {
    const bank = settings.bankName.trim() ? ` (${settings.bankName.trim()})` : "";
    doc.text(`No Rek : ${settings.accountNumber.trim()}${bank}`, LEFT, payY);
    payY += 7;
  }
  if (settings.accountHolder.trim()) {
    doc.text(`A/N     : ${settings.accountHolder.trim()}`, LEFT, payY);
  }

  if (settings.signature) {
    try {
      const props = doc.getImageProperties(settings.signature);
      const maxW = 40;
      const maxH = 25;
      const ratio = props.width / props.height;
      const w = Math.min(maxW, maxH * ratio);
      const h = w / ratio;
      doc.addImage(settings.signature, imageFormat(settings.signature), RIGHT - w, y + (maxH - h), w, h);
    } catch {
      /* skip a broken signature image */
    }
  }
  doc.setLineWidth(0.3);
  doc.line(155, y + 30, RIGHT, y + 30);
  doc.setFont("helvetica", "normal");
  if (settings.signerName.trim()) doc.text(settings.signerName.trim(), RIGHT, y + 36, { align: "right" });

  if (thankLines.length) {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    thankLines.forEach((line, i) => doc.text(line, LEFT, y + 42 + i * 7));
  }

  // ---------- Page numbers ----------
  const pages = doc.getNumberOfPages();
  if (pages > 1) {
    for (let p = 1; p <= pages; p++) {
      doc.setPage(p);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8);
      doc.setTextColor(120);
      doc.text(`${invoice.number}  ·  Halaman ${p} dari ${pages}`, 105, 290, { align: "center" });
      doc.setTextColor(0);
    }
  }

  return doc;
}

