"use client";
import { useState, useEffect } from "react";

const signatureBase64 = "data:image/png;base64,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";

interface Item {
  description: string;
  qty: number;
  price: number;
}

interface Section {
  title: string;
  items: Item[];
}

interface Invoice {
  clientName: string;
  invoiceNumber: string;
  date: string;
  currency: string;
  sections: Section[];
}

const generateInvoiceNumber = () => {
  if (typeof window === "undefined") return "INV-LOADING";
  
  const today = new Date();
  const dateStr = today.getFullYear().toString() +
    String(today.getMonth() + 1).padStart(2, "0") +
    String(today.getDate()).padStart(2, "0");

  const storageKey = `invoice_counter_${dateStr}`;
  const lastCount = parseInt(localStorage.getItem(storageKey) || "0") + 1;
  localStorage.setItem(storageKey, lastCount.toString());

  return `INV-${dateStr}-${String(lastCount).padStart(3, "0")}`;
  };

export default function Home() {
  const [invoice, setInvoice] = useState<Invoice>({
    clientName: "",
    invoiceNumber: "",
    date: "",
    currency: "IDR",
    sections: [
      { title: "", items: [{ description: "", qty: 1, price: 0 }] },
    ],
  });

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    setInvoice({ ...invoice, [e.target.name]: e.target.value });
  };

  const handleSectionTitleChange = (sIndex: number, value: string) => {
    const newSections = [...invoice.sections];
    newSections[sIndex].title = value;
    setInvoice({ ...invoice, sections: newSections });
  };

  const handleItemChange = (sIndex: number, iIndex: number, e: React.ChangeEvent<HTMLInputElement>) => {
    const newSections = [...invoice.sections];
    const value = e.target.name === "qty" || e.target.name === "price"
      ? Number(e.target.value)
      : e.target.value;
    newSections[sIndex].items[iIndex] = {
      ...newSections[sIndex].items[iIndex],
      [e.target.name]: value,
    };
    setInvoice({ ...invoice, sections: newSections });
  };

  const addItem = (sIndex: number) => {
    const newSections = [...invoice.sections];
    newSections[sIndex].items.push({ description: "", qty: 1, price: 0 });
    setInvoice({ ...invoice, sections: newSections });
  };

  const removeItem = (sIndex: number, iIndex: number) => {
    const newSections = [...invoice.sections];
    newSections[sIndex].items.splice(iIndex, 1);
    setInvoice({ ...invoice, sections: newSections });
  };

  const addSection = () => {
    setInvoice({
      ...invoice,
      sections: [...invoice.sections, { title: "", items: [{ description: "", qty: 1, price: 0 }] }],
    });
  };

  const removeSection = (sIndex: number) => {
    const newSections = [...invoice.sections];
    newSections.splice(sIndex, 1);
    setInvoice({ ...invoice, sections: newSections });
  };

  const getSectionTotal = (section: Section) =>
    section.items.reduce((sum, item) => sum + Number(item.qty) * Number(item.price), 0);

  const getGrandTotal = () =>
    invoice.sections.reduce((sum, section) => sum + getSectionTotal(section), 0);

  const formatCurrency = (amount: number) =>
    `${invoice.currency} ${amount.toLocaleString("id-ID")}`;

  const handleDownloadPDF = async () => {
  const invoiceNumber = generateInvoiceNumber(); // 👈 generate here
  setInvoice((prev) => ({ ...prev, invoiceNumber }));

    const { default: jsPDF } = await import("jspdf");
    const autoTable = (await import("jspdf-autotable")).default;
    const doc = new jsPDF();

    // Header
    doc.setFontSize(28);
    doc.setFont("helvetica", "bold");
    doc.text("INVOICE", 14, 20);

    doc.setFontSize(13);
    doc.setFont("helvetica", "bold");
    doc.text("Bg.Allery", 196, 14, { align: "right" });
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.text(
      "Photography, Videography, Content Creator,\nSocial Media Management and Design",
      196, 20, { align: "right" }
    );

    // Divider
    doc.setLineWidth(0.5);
    doc.line(14, 28, 196, 28);

    // Client info
    doc.setFontSize(10);
    doc.setFont("helvetica", "bold");
    doc.text("KEPADA :", 14, 36);
    doc.text("TANGGAL :", 140, 36);
    doc.setFont("helvetica", "normal");
    doc.text(invoice.clientName, 14, 42);
    doc.text(invoice.date, 140, 42);
    doc.setFont("helvetica", "bold");
    doc.text("NO INVOICE :", 140, 49);
    doc.setFont("helvetica", "normal");
    doc.text(invoiceNumber, 140, 55);

    let currentY = 65;

    // Sections
    invoice.sections.forEach((section) => {
      doc.setFontSize(12);
      doc.setFont("helvetica", "bold");
      doc.text(section.title.toUpperCase(), 14, currentY);
      currentY += 4;

      autoTable(doc, {
        startY: currentY,
        head: [["Deskripsi Item", "QTY", "Harga Satuan", "Total"]],
        body: [
          ...section.items.map((item) => [
            item.description,
            item.qty.toString(),
            formatCurrency(Number(item.price)),
            formatCurrency(Number(item.qty) * Number(item.price)),
          ]),
          [
            { content: "Jumlah Total", colSpan: 3, styles: { halign: "right" as const, fontStyle: "bold" as const } },
            { content: formatCurrency(getSectionTotal(section)), styles: { fontStyle: "bold" as const } },
          ],
        ],
        headStyles: { fillColor: [20, 30, 48], textColor: 255, fontStyle: "bold" },
        styles: { fontSize: 9, cellPadding: 3 },
        columnStyles: {
          0: { cellWidth: 80 },
          1: { halign: "center" as const, cellWidth: 20 },
          2: { halign: "right" as const, cellWidth: 45 },
          3: { halign: "right" as const, cellWidth: 45 },
        },
      });

      currentY = (doc as any).lastAutoTable.finalY + 10;
    });

    // Grand Total
    doc.setFontSize(10);
    doc.setFont("helvetica", "bold");
    doc.text("TOTAL", 140, currentY);
    doc.text(formatCurrency(getGrandTotal()), 196, currentY, { align: "right" });
    currentY += 7;

    // Divider
    doc.setLineWidth(0.3);
    doc.line(14, currentY, 196, currentY);
    currentY += 10;

    // Payment info (left)
    doc.setFont("helvetica", "bold");
    doc.text("PEMBAYARAN :", 14, currentY);
    doc.setFont("helvetica", "normal");
    doc.text("Silahkan transfer ke rekening", 14, currentY + 7);
    doc.text("No Rek : 7730683493 (BCA)", 14, currentY + 14);
    doc.text("A/N     : I GEDE MANTRE BIMANTARA GIRI", 14, currentY + 21);

    // Signature (right)
    if (signatureBase64 !== "YOUR_BASE64_SIGNATURE_HERE") {
      doc.addImage(signatureBase64, "PNG", 155, currentY, 40, 25);
    }
    doc.setLineWidth(0.3);
    doc.line(155, currentY + 30, 196, currentY + 30);
    doc.setFont("helvetica", "normal");
    doc.text("I Gede Mantre Bimantara Giri", 196, currentY + 36, { align: "right" });

    // Thank you
    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.text("TERIMA KASIH SUDAH", 14, currentY + 42);
    doc.text("MEMPERCAYAI KAMI", 14, currentY + 49);

    doc.save(`invoice-${invoiceNumber || "draft"}.pdf`);
  };

  return (
    <main className="min-h-screen bg-gray-100 p-8">
      <div className="max-w-3xl mx-auto bg-white rounded-2xl shadow-lg p-8">
        <h1 className="text-3xl font-bold text-gray-800 mb-6">🧾 Invoice Bg.Allery</h1>

        <div className="grid grid-cols-2 gap-4 mb-6">
          <input name="clientName" placeholder="Client Name (Kepada)" onChange={handleChange}
            className="border rounded-lg p-3 col-span-2" />
          <div className="border rounded-lg p-3 bg-gray-50 text-gray-700 font-mono">
            📄 {invoice.invoiceNumber}
          </div>
          <input name="date" placeholder="Date (e.g. Sabtu, 09 Mei 2026)" onChange={handleChange}
            className="border rounded-lg p-3" />
          <select name="currency" onChange={handleChange}
            className="border rounded-lg p-3 col-span-2" defaultValue="IDR">
            <option value="IDR">🇮🇩 IDR - Indonesian Rupiah</option>
            <option value="USD">🇺🇸 USD - US Dollar</option>
            <option value="EUR">🇪🇺 EUR - Euro</option>
            <option value="SGD">🇸🇬 SGD - Singapore Dollar</option>
            <option value="MYR">🇲🇾 MYR - Malaysian Ringgit</option>
          </select>
        </div>

        {invoice.sections.map((section, sIndex) => (
          <div key={sIndex} className="mb-8 border rounded-xl p-4 bg-gray-50">
            <div className="flex gap-2 mb-3">
              <input placeholder="Section Title (e.g. HARI H)"
                value={section.title}
                onChange={(e) => handleSectionTitleChange(sIndex, e.target.value)}
                className="border rounded-lg p-2 flex-1 font-semibold" />
              {invoice.sections.length > 1 && (
                <button onClick={() => removeSection(sIndex)}
                  className="text-red-500 text-sm hover:underline">
                  Remove Section
                </button>
              )}
            </div>

            <div className="grid grid-cols-12 gap-2 mb-2 text-xs text-gray-500 font-semibold px-1">
              <span className="col-span-6">Description</span>
              <span className="col-span-2 text-center">QTY</span>
              <span className="col-span-3 text-right">Price</span>
              <span className="col-span-1"></span>
            </div>

            {section.items.map((item, iIndex) => (
              <div key={iIndex} className="grid grid-cols-12 gap-2 mb-2">
                <input name="description" placeholder="Item description" value={item.description}
                  onChange={(e) => handleItemChange(sIndex, iIndex, e)}
                  className="border rounded-lg p-2 col-span-6" />
                <input name="qty" type="number" value={item.qty}
                  onChange={(e) => handleItemChange(sIndex, iIndex, e)}
                  className="border rounded-lg p-2 col-span-2 text-center" />
                <input name="price" type="number" value={item.price}
                  onChange={(e) => handleItemChange(sIndex, iIndex, e)}
                  className="border rounded-lg p-2 col-span-3" />
                <button onClick={() => removeItem(sIndex, iIndex)}
                  className="col-span-1 text-red-400 hover:text-red-600 text-lg font-bold">
                  ×
                </button>
              </div>
            ))}

            <div className="flex justify-between items-center mt-3">
              <button onClick={() => addItem(sIndex)}
                className="text-blue-600 text-sm hover:underline">
                + Add Item
              </button>
              <span className="text-sm font-semibold text-gray-700">
                Subtotal: {formatCurrency(getSectionTotal(section))}
              </span>
            </div>
          </div>
        ))}

        <button onClick={addSection}
          className="w-full border-2 border-dashed border-blue-300 text-blue-500 rounded-xl py-3 mb-6 hover:bg-blue-50 transition">
          + Add Section
        </button>

        <div className="text-right text-2xl font-bold text-gray-800 mb-6">
          Grand Total: {formatCurrency(getGrandTotal())}
        </div>

        <button onClick={handleDownloadPDF}
          className="w-full bg-blue-600 text-white py-3 rounded-xl hover:bg-blue-700 transition font-semibold">
          Download PDF
        </button>
      </div>
    </main>
  );
}