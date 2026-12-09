import { jsPDF } from 'jspdf';
import { OrderItem } from '../types';

export interface KotItem {
  name: string;
  quantity: number;
  notes?: string;
  price?: number;
}

export interface KotData {
  orderNumber?: string;
  tableName: string;
  customerName: string;
  waiterName?: string;
  items: KotItem[] | OrderItem[];
  notes?: string;
  paymentMethod?: string;
  brand?: 'JB Cafe' | 'KUNAFA' | string;
  date?: string;
  time?: string;
}

export interface BillData extends KotData {
  cafeName?: string;
  taxConfig?: string;
  subtotal?: number;
  tax?: number;
  total?: number;
}

/**
 * Formats dates like "2026-11-05" into readable "05 Nov 2026".
 */
function formatKotDate(dateStr?: string): string {
  if (!dateStr) {
    return new Date().toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  }
  if (/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    const [y, m, d] = dateStr.split('-');
    const dateObj = new Date(Number(y), Number(m) - 1, Number(d));
    return dateObj.toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  }
  return dateStr;
}

/**
 * Builds a styled 80mm Kitchen Order Ticket (KOT) PDF document.
 * Excludes Order, Waiter, and Payment as requested.
 * Sizes height dynamically to prevent blank space at the bottom.
 */
export function buildKotPdfDoc(data: KotData): jsPDF {
  const brandName = data.brand === 'KUNAFA' ? 'KUNAFA DESSERTS' : 'JB PAVILION & CAFE';
  const tableName = data.tableName || 'Takeaway';
  const customerName = data.customerName?.trim() || 'Guest';
  const formattedDate = formatKotDate(data.date);
  const timeStr =
    data.time ||
    new Date().toLocaleTimeString('en-IN', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    });
  const notes = data.notes?.trim() || '';

  // 1. Pre-measure height using a temporary doc to achieve exact tight fit
  const measureDoc = new jsPDF({ unit: 'mm', format: [80, 1000] });
  measureDoc.setFont('helvetica', 'bold');
  measureDoc.setFontSize(11.5);

  let calcY = 5;  // Compact top margin
  calcY += 5.5;   // Brand
  calcY += 6.5;   // Badge
  calcY += 4;     // Solid line gap
  calcY += 6.5;   // Table name
  calcY += 4.5;   // Date & Time
  calcY += 4.5;   // Name
  calcY += 3.5;   // Dashed line
  calcY += 3;     // ITEM & QTY header
  calcY += 4;     // Solid line gap

  data.items.forEach((item) => {
    measureDoc.setFont('helvetica', 'bold');
    measureDoc.setFontSize(11.5);
    const nameLines = measureDoc.splitTextToSize(item.name, 56);
    calcY += nameLines.length * 4.8;
    if (item.notes) {
      measureDoc.setFont('helvetica', 'bolditalic');
      measureDoc.setFontSize(9.5);
      const noteLines = measureDoc.splitTextToSize(`* ${item.notes}`, 56);
      calcY += noteLines.length * 4;
    }
    calcY += 1.5;
  });

  calcY += 1;     // Pre-divider gap
  calcY += 3.5;   // Dashed divider gap
  calcY += 4;     // Totals summary
  calcY += 3.5;   // Solid divider gap

  if (notes) {
    measureDoc.setFont('helvetica', 'bold');
    measureDoc.setFontSize(11);
    const wrappedNotes = measureDoc.splitTextToSize(notes, 66);
    const boxHeight = 6.5 + wrappedNotes.length * 4.5;
    calcY += boxHeight + 3.5;
    calcY += 3;
  }

  calcY += 4;     // SEND TO KITCHEN
  calcY += 4;     // Printed timestamp
  calcY += 3;     // Minimal bottom padding

  const totalHeight = Math.ceil(calcY);

  const doc = new jsPDF({
    unit: 'mm',
    format: [80, totalHeight],
  });

  const leftX = 4;
  const rightX = 76;
  const centerX = 40;
  let y = 5;

  // Helper: Draw Dashed Divider (pure black for sharp 203 DPI thermal output)
  const drawDashedDivider = (currY: number) => {
    doc.setDrawColor(0, 0, 0);
    doc.setLineWidth(0.35);
    (doc as any).setLineDashPattern([1.5, 1], 0);
    doc.line(leftX, currY, rightX, currY);
    (doc as any).setLineDashPattern([], 0);
  };

  // Helper: Draw Solid Divider
  const drawSolidDivider = (currY: number, width: number = 0.45) => {
    doc.setDrawColor(0, 0, 0);
    doc.setLineWidth(width);
    (doc as any).setLineDashPattern([], 0);
    doc.line(leftX, currY, rightX, currY);
  };

  // 1. BRAND & TICKET HEADER
  doc.setTextColor(0, 0, 0);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  doc.text(brandName, centerX, y, { align: 'center' });
  y += 5.5;

  // Badge: KITCHEN ORDER TICKET (KOT)
  doc.setFillColor(0, 0, 0);
  doc.roundedRect(centerX - 30, y - 3.8, 60, 6.2, 1, 1, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(10);
  doc.setFont('helvetica', 'bold');
  doc.text('KITCHEN ORDER TICKET (KOT)', centerX, y + 0.6, { align: 'center' });
  y += 6.5;

  drawSolidDivider(y);
  y += 4;

  // 2. TABLE & CUSTOMER INFO
  doc.setTextColor(0, 0, 0);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.text(tableName.toUpperCase(), centerX, y, { align: 'center' });
  y += 6.5;

  // Date & Time (One single clean line)
  doc.setFontSize(10);
  doc.setFont('helvetica', 'bold');
  doc.text(`Date: ${formattedDate}`, leftX, y);
  doc.text(`Time: ${timeStr}`, rightX, y, { align: 'right' });
  y += 4.5;

  // Customer Name (Pure black bold for high contrast)
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.text(`Name: ${customerName}`, leftX, y);
  y += 4.5;

  drawDashedDivider(y);
  y += 3.5;

  // 3. ITEMS HEADER
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(0, 0, 0);
  doc.text('ITEM', leftX, y);
  doc.text('QTY', rightX, y, { align: 'right' });
  y += 3;

  drawSolidDivider(y, 0.4);
  y += 4;

  // 4. ITEMS LIST
  let totalQty = 0;
  data.items.forEach((item) => {
    totalQty += item.quantity;

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11.5);
    doc.setTextColor(0, 0, 0);

    const nameLines = doc.splitTextToSize(item.name, 56);
    doc.text(nameLines, leftX, y);

    // Qty on the right aligned with first line of item name
    doc.setFontSize(13);
    doc.setFont('helvetica', 'bold');
    doc.text(String(item.quantity), rightX, y, { align: 'right' });

    y += nameLines.length * 4.8;

    if (item.notes) {
      doc.setFont('helvetica', 'bolditalic');
      doc.setFontSize(9.5);
      doc.setTextColor(0, 0, 0);
      const noteLines = doc.splitTextToSize(`* ${item.notes}`, 56);
      doc.text(noteLines, leftX + 2, y);
      y += noteLines.length * 4;
    }

    y += 1.5;
  });

  y += 1;
  drawDashedDivider(y);
  y += 3.5;

  // 5. TOTALS SUMMARY
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(0, 0, 0);
  doc.text(`Total Items: ${data.items.length}`, leftX, y);
  doc.text(`Total Qty: ${totalQty}`, rightX, y, { align: 'right' });
  y += 4;

  drawSolidDivider(y, 0.4);
  y += 3.5;

  // 6. SPECIAL NOTES (Customer notes / kitchen instructions)
  if (notes) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    const wrappedNotes = doc.splitTextToSize(notes, 66);
    const boxHeight = 6.5 + wrappedNotes.length * 4.5;

    doc.setDrawColor(0, 0, 0);
    doc.setLineWidth(0.4);
    doc.roundedRect(leftX, y, rightX - leftX, boxHeight, 1.5, 1.5, 'D');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(0, 0, 0);
    doc.text('NOTES / SPECIAL INSTRUCTIONS:', leftX + 2.5, y + 4.2);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.text(wrappedNotes, leftX + 2.5, y + 8.5);

    y += boxHeight + 3.5;
    drawDashedDivider(y);
    y += 3;
  }

  // 7. FOOTER
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(0, 0, 0);
  doc.text('*** SEND TO KITCHEN ***', centerX, y, { align: 'center' });
  y += 4;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(0, 0, 0);
  doc.text(`Printed: ${formattedDate} ${timeStr}`, centerX, y, { align: 'center' });

  return doc;
}

/**
 * Escapes special HTML characters to prevent XSS and formatting breakages.
 */
function escapeHtml(str?: string): string {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Generates clean, printer-optimized HTML for an 80mm thermal receipt.
 * Matches the layout and content of the KOT PDF ticket.
 */
export function generateKotPrintHtml(data: KotData): string {
  const brandName = data.brand === 'KUNAFA' ? 'KUNAFA DESSERTS' : 'JB PAVILION & CAFE';
  const tableName = data.tableName || 'Takeaway';
  const customerName = data.customerName?.trim() || 'Guest';
  const formattedDate = formatKotDate(data.date);
  const timeStr =
    data.time ||
    new Date().toLocaleTimeString('en-IN', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    });
  const notes = data.notes?.trim() || '';

  let totalQty = 0;
  const itemsHtml = data.items
    .map((item) => {
      totalQty += item.quantity;
      const notesHtml = item.notes
        ? `<div class="item-notes">* ${escapeHtml(item.notes)}</div>`
        : '';
      return `
        <tr>
          <td class="item-name">
            <div>${escapeHtml(item.name)}</div>
            ${notesHtml}
          </td>
          <td class="item-qty">${item.quantity}</td>
        </tr>
      `;
    })
    .join('');

  const notesSection = notes
    ? `
      <div class="notes-box">
        <div class="notes-label">NOTES / SPECIAL INSTRUCTIONS:</div>
        <div class="notes-text">${escapeHtml(notes)}</div>
      </div>
      <div class="divider-dashed"></div>
    `
    : '';

  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <title>KOT - ${escapeHtml(tableName)}</title>
  <style>
    @page {
      size: 80mm auto;
      margin: 0;
    }
    @media print {
      @page {
        size: 80mm auto;
        margin: 0;
      }
      html, body {
        width: 80mm !important;
        max-width: 80mm !important;
        margin: 0 !important;
        padding: 1.5mm 2.5mm !important;
        background: #fff !important;
        color: #000 !important;
        -webkit-print-color-adjust: exact !important;
        print-color-adjust: exact !important;
      }
    }
    * {
      box-sizing: border-box;
      margin: 0;
      padding: 0;
      -webkit-font-smoothing: antialiased;
    }
    body {
      width: 100%;
      max-width: 80mm;
      margin: 0 auto;
      padding: 1.5mm 2.5mm;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
      color: #000;
      background: #fff;
      font-size: 15px;
      line-height: 1.28;
    }
    .header-brand {
      font-size: 18px;
      font-weight: 900;
      letter-spacing: 0.4px;
      text-transform: uppercase;
      text-align: center;
      color: #000;
      margin-bottom: 2px;
    }
    .kot-badge {
      display: table;
      background: #000;
      color: #fff !important;
      font-size: 12px;
      font-weight: 900;
      padding: 3px 10px;
      border-radius: 3px;
      letter-spacing: 0.5px;
      margin: 2px auto 4px auto;
      text-align: center;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .divider-solid {
      border-top: 2px solid #000;
      margin: 4px 0;
    }
    .divider-dashed {
      border-top: 1.5px dashed #000;
      margin: 4px 0;
    }
    .table-title {
      font-size: 24px;
      font-weight: 900;
      text-transform: uppercase;
      letter-spacing: 0.5px;
      text-align: center;
      color: #000;
      margin: 2px 0 3px 0;
    }
    .meta-row {
      display: flex;
      justify-content: space-between;
      font-size: 13.5px;
      font-weight: 700;
      color: #000;
      margin-bottom: 2px;
    }
    .customer-row {
      font-size: 14.5px;
      font-weight: 700;
      color: #000;
      margin-bottom: 2px;
    }
    .customer-name {
      font-weight: 900;
      color: #000;
    }
    .items-table {
      width: 100%;
      border-collapse: collapse;
      margin-top: 2px;
    }
    .items-table th {
      font-size: 13.5px;
      font-weight: 900;
      padding: 3px 0;
      text-transform: uppercase;
      color: #000;
      border-bottom: 2px solid #000;
    }
    .items-table td {
      padding: 4px 0;
      vertical-align: top;
      border-bottom: 1px dashed #999;
    }
    .items-table tbody tr:last-child td {
      border-bottom: none;
    }
    .item-name {
      font-size: 16px;
      font-weight: 800;
      color: #000;
      line-height: 1.25;
      word-break: break-word;
      padding-right: 6px;
    }
    .item-notes {
      font-size: 12.5px;
      font-weight: 700;
      font-style: italic;
      color: #000;
      margin-top: 2px;
    }
    .item-qty {
      font-size: 19px;
      font-weight: 900;
      color: #000;
      text-align: right;
      white-space: nowrap;
      width: 40px;
    }
    .summary-row {
      display: flex;
      justify-content: space-between;
      font-size: 14.5px;
      font-weight: 900;
      color: #000;
      padding: 2px 0;
    }
    .notes-box {
      border: 1.5px solid #000;
      background: #fff;
      padding: 5px;
      border-radius: 3px;
      margin: 4px 0;
    }
    .notes-label {
      font-size: 11.5px;
      font-weight: 900;
      color: #000;
      text-transform: uppercase;
      margin-bottom: 2px;
    }
    .notes-text {
      font-size: 14.5px;
      font-weight: 800;
      color: #000;
      word-break: break-word;
    }
    .footer-title {
      text-align: center;
      font-size: 13px;
      font-weight: 900;
      color: #000;
      letter-spacing: 0.4px;
      margin-top: 4px;
    }
    .footer-time {
      text-align: center;
      font-size: 11.5px;
      font-weight: 700;
      color: #000;
      margin-top: 2px;
    }
  </style>
</head>
<body>
  <div class="header-brand">${escapeHtml(brandName)}</div>
  <div class="kot-badge">KITCHEN ORDER TICKET (KOT)</div>
  <div class="divider-solid"></div>

  <div class="table-title">${escapeHtml(tableName)}</div>
  <div class="meta-row">
    <span>Date: <strong>${escapeHtml(formattedDate)}</strong></span>
    <span>Time: <strong>${escapeHtml(timeStr)}</strong></span>
  </div>
  <div class="customer-row">
    <strong>Name: </strong><span class="customer-name">${escapeHtml(customerName)}</span>
  </div>

  <div class="divider-dashed"></div>

  <table class="items-table">
    <thead>
      <tr>
        <th style="text-align: left;">ITEM</th>
        <th style="text-align: right;">QTY</th>
      </tr>
    </thead>
    <tbody>
      ${itemsHtml}
    </tbody>
  </table>

  <div class="divider-dashed"></div>

  <div class="summary-row">
    <span>Total Items: ${data.items.length}</span>
    <span>Total Qty: ${totalQty}</span>
  </div>

  <div class="divider-solid"></div>

  ${notesSection}

  <div class="footer-title">*** SEND TO KITCHEN ***</div>
  <div class="footer-time">Printed: ${escapeHtml(formattedDate)} ${escapeHtml(timeStr)}</div>
</body>
</html>`;
}

/**
 * Triggers an immediate browser print dialog for the KOT ticket formatted for 80mm thermal printers.
 * Uses a temporary off-screen iframe to avoid altering user screen or disrupting UI state.
 */
export function printKotTicket(data: KotData): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return;
  }

  try {
    const html = generateKotPrintHtml(data);

    // Remove any leftover print iframe from previous prints
    const oldIframe = document.getElementById('kot-print-iframe');
    if (oldIframe) {
      oldIframe.remove();
    }

    const iframe = document.createElement('iframe');
    iframe.id = 'kot-print-iframe';
    iframe.style.position = 'fixed';
    iframe.style.top = '-9999px';
    iframe.style.left = '-9999px';
    iframe.style.width = '80mm';
    iframe.style.height = '100px';
    iframe.style.border = '0';
    iframe.style.opacity = '0';
    iframe.style.pointerEvents = 'none';

    document.body.appendChild(iframe);

    const iframeDoc = iframe.contentWindow?.document || iframe.contentDocument;
    if (!iframeDoc) {
      console.warn('Could not access iframe document for printing');
      return;
    }

    iframeDoc.open();
    iframeDoc.write(html);
    iframeDoc.close();

    // Short delay for the iframe DOM to finish layout before opening the print dialog
    setTimeout(() => {
      const cleanup = () => {
        try {
          iframe.remove();
        } catch (_) { }
      };

      try {
        if (iframe.contentWindow) {
          iframe.contentWindow.onafterprint = () => {
            setTimeout(cleanup, 1000);
          };
        }
        iframe.contentWindow?.focus();
        iframe.contentWindow?.print();
      } catch (printErr) {
        console.error('Failed to trigger KOT print dialog:', printErr);
      } finally {
        // Keep iframe alive long enough for non-blocking mobile print spoolers
        setTimeout(cleanup, 60000);
      }
    }, 250);
  } catch (err) {
    console.error('Failed to print KOT ticket:', err);
  }
}

/**
 * Triggers a test 80mm KOT receipt print via browser/Windows Default Printer.
 */
export function printTestKotTicket(): void {
  printKotTicket({
    tableName: 'KITCHEN TEST SLIP',
    customerName: 'TVS RP 3200 LITE (KITCHEN)',
    items: [
      { name: 'KITCHEN KOT Printer OK', quantity: 1, notes: '80mm Thermal Roll' },
      { name: 'Auto-Cutter Check', quantity: 1 },
    ],
    notes: 'TVS RP 3200 LITE KITCHEN KOT test print successful.',
  });
}

/**
 * Generates clean, printer-optimized HTML for an 80mm Customer Bill receipt (BILL printer).
 */
export function generateBillPrintHtml(data: BillData): string {
  const cafeTitle =
    data.cafeName ||
    (data.brand === 'KUNAFA' ? 'KUNAFA DESSERTS' : 'JB PAVILION & CAFE');
  const tableName = data.tableName || 'Takeaway';
  const customerName = data.customerName?.trim() || 'Guest';
  const formattedDate = formatKotDate(data.date);
  const timeStr =
    data.time ||
    new Date().toLocaleTimeString('en-IN', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    });
  const paymentStr = (data.paymentMethod || 'CASH').toUpperCase();
  const orderNumStr = data.orderNumber ? `${data.orderNumber}` : '';

  let computedSubtotal = 0;
  let totalQty = 0;
  const itemsHtml = data.items
    .map((item) => {
      const qty = item.quantity || 1;
      const price = Number(item.price || 0);
      const lineTotal = price * qty;
      computedSubtotal += lineTotal;
      totalQty += qty;
      return `
        <tr>
          <td class="item-name">${escapeHtml(item.name)}</td>
          <td class="item-qty">${qty}</td>
          <td class="item-rate">${price}</td>
          <td class="item-amt">${lineTotal}</td>
        </tr>
      `;
    })
    .join('');

  const subtotal = data.subtotal ?? computedSubtotal;
  const tax = data.tax ?? 0;
  const total = data.total ?? subtotal + tax;

  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <title>BILL - ${escapeHtml(orderNumStr || tableName)}</title>
  <style>
    @page { size: 80mm auto; margin: 0; }
    @media print {
      html, body {
        width: 80mm !important;
        max-width: 80mm !important;
        margin: 0 !important;
        padding: 1.5mm 2.5mm !important;
        background: #fff !important;
        color: #000 !important;
        -webkit-print-color-adjust: exact !important;
        print-color-adjust: exact !important;
      }
    }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      width: 100%;
      max-width: 80mm;
      margin: 0 auto;
      padding: 1.5mm 2.5mm;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif;
      color: #000;
      background: #fff;
      font-size: 13px;
      line-height: 1.3;
    }
    .header-brand { font-size: 18px; font-weight: 900; text-align: center; text-transform: uppercase; }
    .sub-badge { font-size: 11px; font-weight: 800; text-align: center; letter-spacing: 0.6px; margin-bottom: 4px; }
    .divider-solid { border-top: 2px solid #000; margin: 4px 0; }
    .divider-dashed { border-top: 1.5px dashed #000; margin: 4px 0; }
    .meta { display: flex; justify-content: space-between; font-size: 12px; font-weight: 700; margin-bottom: 2px; }
    table { width: 100%; border-collapse: collapse; margin-top: 3px; }
    th { font-size: 11.5px; font-weight: 900; padding: 3px 0; border-bottom: 1.5px solid #000; text-transform: uppercase; }
    td { padding: 4px 0; border-bottom: 1px dashed #aaa; vertical-align: top; font-size: 12.5px; font-weight: 700; }
    tbody tr:last-child td { border-bottom: none; }
    .item-name { text-align: left; padding-right: 4px; word-break: break-word; }
    .item-qty { text-align: center; width: 30px; }
    .item-rate { text-align: right; width: 44px; }
    .item-amt { text-align: right; width: 52px; font-weight: 900; }
    .total-row { display: flex; justify-content: space-between; font-size: 17px; font-weight: 900; padding: 3px 0; }
    .sub-row { display: flex; justify-content: space-between; font-size: 12.5px; font-weight: 700; padding: 1px 0; }
    .footer { text-align: center; font-size: 12px; font-weight: 800; margin-top: 5px; }
    .footer-sm { text-align: center; font-size: 10.5px; font-weight: 600; margin-top: 2px; }
  </style>
</head>
<body>
  <div class="header-brand">${escapeHtml(cafeTitle)}</div>
  <div class="sub-badge">CUSTOMER BILL / RECEIPT</div>
  <div class="divider-solid"></div>
  <div class="meta"><span>Table: ${escapeHtml(tableName)}</span>${orderNumStr ? `<span>Bill: ${escapeHtml(orderNumStr)}</span>` : ''}</div>
  <div class="meta"><span>Date: ${escapeHtml(formattedDate)}</span><span>Time: ${escapeHtml(timeStr)}</span></div>
  <div class="meta"><span>Customer: ${escapeHtml(customerName)}</span><span>Pay: ${escapeHtml(paymentStr)}</span></div>
  <div class="divider-dashed"></div>
  <table>
    <thead>
      <tr>
        <th style="text-align:left;">ITEM</th>
        <th style="text-align:center;">QTY</th>
        <th style="text-align:right;">RATE</th>
        <th style="text-align:right;">AMT</th>
      </tr>
    </thead>
    <tbody>${itemsHtml}</tbody>
  </table>
  <div class="divider-dashed"></div>
  <div class="sub-row"><span>Items: ${data.items.length} (Qty: ${totalQty})</span><span>Subtotal: Rs.${subtotal}</span></div>
  ${tax > 0 ? `<div class="sub-row"><span>Tax</span><span>Rs.${tax}</span></div>` : ''}
  <div class="divider-solid"></div>
  <div class="total-row"><span>TOTAL</span><span>Rs.${total}</span></div>
  ${data.taxConfig ? `<div class="footer-sm">${escapeHtml(data.taxConfig)}</div>` : ''}
  <div class="divider-dashed"></div>
  <div class="footer">THANK YOU! VISIT AGAIN</div>
  <div class="footer-sm">Printed: ${escapeHtml(formattedDate)} ${escapeHtml(timeStr)}</div>
</body>
</html>`;
}

/**
 * Triggers browser print dialog for an 80mm Customer Bill receipt (fallback when bridge is off).
 */
export function printBillTicket(data: BillData): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  try {
    const html = generateBillPrintHtml(data);
    const oldIframe = document.getElementById('bill-print-iframe');
    if (oldIframe) oldIframe.remove();

    const iframe = document.createElement('iframe');
    iframe.id = 'bill-print-iframe';
    iframe.style.position = 'fixed';
    iframe.style.top = '-9999px';
    iframe.style.left = '-9999px';
    iframe.style.width = '80mm';
    iframe.style.height = '100px';
    iframe.style.border = '0';
    iframe.style.opacity = '0';
    iframe.style.pointerEvents = 'none';
    document.body.appendChild(iframe);

    const iframeDoc = iframe.contentWindow?.document || iframe.contentDocument;
    if (!iframeDoc) return;

    iframeDoc.open();
    iframeDoc.write(html);
    iframeDoc.close();

    setTimeout(() => {
      const cleanup = () => {
        try { iframe.remove(); } catch (_) {}
      };
      try {
        if (iframe.contentWindow) {
          iframe.contentWindow.onafterprint = () => setTimeout(cleanup, 1000);
        }
        iframe.contentWindow?.focus();
        iframe.contentWindow?.print();
      } catch (printErr) {
        console.error('Failed to trigger Bill print dialog:', printErr);
      } finally {
        setTimeout(cleanup, 60000);
      }
    }, 250);
  } catch (err) {
    console.error('Failed to print Bill ticket:', err);
  }
}

export function printTestBillTicket(): void {
  printBillTicket({
    orderNumber: '#TEST',
    tableName: 'COUNTER',
    customerName: 'BILL PRINTER TEST',
    paymentMethod: 'cash',
    items: [
      { name: 'BILL Printer Connection', quantity: 1, price: 100 },
      { name: '80mm Customer Receipt', quantity: 1, price: 50 },
    ],
    subtotal: 150,
    total: 150,
  });
}

/**
 * Generates the KOT PDF and saves it to Downloads.
 * Silent/manual: autoPrint defaults to false so no unexpected browser dialog pops up.
 */
export function downloadKotPdf(data: KotData, autoPrint: boolean = false): string {
  try {
    const doc = buildKotPdfDoc(data);
    doc.autoPrint();

    const safeTable = (data.tableName || 'Table').replace(/[^a-zA-Z0-9]/g, '_');
    const safeOrder = (data.orderNumber || `${Date.now()}`).replace(/[^a-zA-Z0-9]/g, '_');
    const fileName = `KOT_${safeTable}_${safeOrder}.pdf`;

    // 1. Download/Save the PDF file
    doc.save(fileName);

    // 2. Automatically trigger thermal receipt print dialog
    if (autoPrint) {
      printKotTicket(data);
    }

    return fileName;
  } catch (error) {
    console.error('Failed to generate KOT PDF:', error);
    return '';
  }
}
