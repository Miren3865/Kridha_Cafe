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
  tokenNumber?: string | number;
  tableName: string;
  customerName: string;
  waiterName?: string;
  items: KotItem[] | OrderItem[];
  notes?: string;
  paymentMethod?: string;
  date?: string;
  time?: string;
  isDuplicate?: boolean;
}

export interface BillData extends KotData {
  cafeName?: string;
  cafeAddress?: string;
  cafePhone?: string;
  gstNumber?: string;
  taxConfig?: string;
  subtotal?: number;
  tax?: number;
  total?: number;
  /** Set only for orders from a table QR code: printed under the token number. */
  qrTableName?: string;
  /** Already paid by UPI from the table QR menu: the bill shows PAID instead of a pay QR. */
  paidOnline?: boolean;
}

export const DEFAULT_BILL_PROFILE = {
  cafeName: 'KRIDHA EMPIRE LLP',
  cafeAddress: '51/54, Dharmanandan Farm, Dabholi Char Rasta, Ved Road, Surat',
  cafePhone: '9723442203',
  gstNumber: '24ABCFK6606M1Z7',
};

const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function parseDateParts(dateStr?: string): { dd: string; mmm: string; yyyy: string; yy: string } {
  let d = new Date();
  if (dateStr && /^\d{4}-\d{2}-\d{2}$/.test(dateStr.trim())) {
    const [y, m, day] = dateStr.trim().split('-').map(Number);
    d = new Date(y, m - 1, day);
  }
  const dd = String(d.getDate()).padStart(2, '0');
  const mmm = MONTHS_SHORT[d.getMonth()] || 'Jan';
  const yyyy = String(d.getFullYear());
  const yy = yyyy.slice(-2);
  return { dd, mmm, yyyy, yy };
}

function formatCompactTime(timeStr?: string): string {
  const raw =
    timeStr?.trim() ||
    new Date().toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    });
  // Normalize e.g. "02:46 pm" -> "2:46PM"
  const match = raw.match(/(\d{1,2}):(\d{2})(?::\d{2})?\s*([aApP][mM])?/);
  if (!match) return raw.replace(/\s+/g, '').toUpperCase();
  let hr = parseInt(match[1], 10);
  const min = match[2];
  let ampm = match[3] ? match[3].toUpperCase() : '';
  if (!ampm) {
    ampm = hr >= 12 ? 'PM' : 'AM';
    hr = hr % 12 || 12;
  }
  return `${hr}:${min}${ampm}`;
}

export function formatBillDateTime(dateStr?: string, timeStr?: string): string {
  const { dd, mmm, yy } = parseDateParts(dateStr);
  return `${dd}-${mmm}-${yy} / ${formatCompactTime(timeStr)}`;
}

export function formatKotDateTime(dateStr?: string, timeStr?: string): string {
  const { dd, mmm, yyyy } = parseDateParts(dateStr);
  return `${dd}-${mmm}-${yyyy} / ${formatCompactTime(timeStr)}`;
}

export function extractTokenNumber(orderNumber?: string, explicitToken?: string | number): string {
  if (explicitToken !== undefined && explicitToken !== null && String(explicitToken).trim() !== '') {
    return String(explicitToken).trim();
  }
  const firstOrder = (orderNumber || '').split(',')[0].replace(/^#/, '').trim();
  if (!firstOrder || firstOrder.toUpperCase() === 'TEST') return '3';
  const seqMatch = firstOrder.match(/^\d{6}(\d+)$/);
  if (seqMatch) {
    return String(parseInt(seqMatch[1], 10));
  }
  return firstOrder;
}

function extractBillNumber(orderNumber?: string): string {
  const clean = (orderNumber || '').replace(/^#/, '').trim();
  if (!clean) return '1';
  if (clean.toUpperCase() === 'TEST') return 'TEST';
  return clean;
}

/**
 * Computes pre-GST base rates and 2.5% SGST + 2.5% CGST breakdown matching 5% GST-inclusive menu pricing.
 */
export function calculateGstBreakdown(items: (KotItem | OrderItem)[], explicitTotal?: number) {
  let inclusiveSum = 0;
  let taxableSum = 0;

  const rows = items.map((item) => {
    const qty = Number(item.quantity || 1);
    const inclusivePrice = Number(item.price || 0);
    inclusiveSum += inclusivePrice * qty;

    const baseRate = Number((inclusivePrice / 1.05).toFixed(2));
    const baseAmt = Number((baseRate * qty).toFixed(2));
    taxableSum += baseAmt;

    return {
      name: String(item.name || 'Item').toUpperCase(),
      qty,
      rateStr: baseRate.toFixed(2),
      amtStr: String(Number(baseAmt.toFixed(2))),
    };
  });

  const taxableTotal = Number(taxableSum.toFixed(2));
  const sgst = Number((taxableTotal * 0.025).toFixed(2));
  const cgst = Number((taxableTotal * 0.025).toFixed(2));
  const netTotal = explicitTotal !== undefined && explicitTotal > 0 ? explicitTotal : inclusiveSum;

  return {
    rows,
    taxableTotalStr: taxableTotal.toFixed(2),
    taxableLabelStr: taxableTotal.toFixed(1),
    sgstStr: sgst.toFixed(2),
    cgstStr: cgst.toFixed(2),
    netTotalStr: Number(netTotal).toFixed(2),
  };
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
 * Builds an 80mm KOT PDF document matching the exact Token / Date / QTY DESCRIPTION layout.
 */
export function buildKotPdfDoc(data: KotData): jsPDF {
  const tokenNo = extractTokenNumber(data.orderNumber, data.tokenNumber);
  const dateTimeStr = formatKotDateTime(data.date, data.time);
  const notes = data.notes?.trim() || '';

  const measureDoc = new jsPDF({ unit: 'mm', format: [80, 1000] });
  measureDoc.setFont('helvetica', 'normal');
  measureDoc.setFontSize(10.5);

  let calcY = 9; // Top + Token No
  calcY += 7;    // Date line
  calcY += 4;    // Dashed line
  calcY += 5;    // Header QTY DESCRIPTION
  calcY += 4;    // Dashed line

  data.items.forEach((item) => {
    const label = `${String(item.name || '').toUpperCase()}${item.notes ? ` - ${item.notes.toUpperCase()}` : ' -'}`;
    const lines = measureDoc.splitTextToSize(label, 58);
    calcY += lines.length * 4.8 + 1.5;
  });

  if (notes) {
    const noteLines = measureDoc.splitTextToSize(`* ${notes}`, 68);
    calcY += noteLines.length * 4.5 + 3;
  }

  calcY += 6; // Short divider
  if (data.isDuplicate) calcY += 6;
  calcY += 4; // Bottom padding

  const doc = new jsPDF({ unit: 'mm', format: [80, Math.ceil(calcY)] });
  const leftX = 4;
  const rightX = 76;
  const centerX = 40;
  let y = 9;

  const drawDashed = (currY: number, x1 = leftX, x2 = rightX) => {
    doc.setDrawColor(0, 0, 0);
    doc.setLineWidth(0.35);
    (doc as any).setLineDashPattern([1, 1], 0);
    doc.line(x1, currY, x2, currY);
    (doc as any).setLineDashPattern([], 0);
  };

  doc.setTextColor(0, 0, 0);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.text(`Token No : ${tokenNo}`, centerX, y, { align: 'center' });
  y += 8;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10.5);
  doc.text(`Date :  ${dateTimeStr}`, leftX, y);
  y += 2.8;

  drawDashed(y);
  y += 4.5;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.text('QTY', leftX, y);
  doc.text('DESCRIPTION', leftX + 22, y);
  y += 2;

  drawDashed(y);
  y += 4.5;

  data.items.forEach((item) => {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.text(String(item.quantity || 1), leftX + 2, y);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10.5);
    const label = `${String(item.name || '').toUpperCase()}${item.notes ? ` - ${item.notes.toUpperCase()}` : ' -'}`;
    const lines = doc.splitTextToSize(label, 58);
    doc.text(lines, leftX + 14, y);
    y += lines.length * 4.8 + 1.5;
  });

  if (notes) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    const noteLines = doc.splitTextToSize(`* Note: ${notes}`, 68);
    doc.text(noteLines, leftX, y);
    y += noteLines.length * 4.5 + 2;
  }

  y += 2;
  drawDashed(y, centerX - 16, centerX + 16);
  y += 5;

  if (data.isDuplicate) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.text('DUPLICATE', centerX, y, { align: 'center' });
  }

  return doc;
}

/**
 * Generates exact 80mm KOT HTML matching the client's Kitchen slip layout.
 */
export function generateKotPrintHtml(data: KotData): string {
  const tokenNo = extractTokenNumber(data.orderNumber, data.tokenNumber);
  const dateTimeStr = formatKotDateTime(data.date, data.time);
  const notes = data.notes?.trim() || '';

  const itemsHtml = data.items
    .map((item) => {
      const qty = item.quantity || 1;
      const itemLabel = `${String(item.name || '').toUpperCase()}${
        item.notes ? ` - ${item.notes.toUpperCase()}` : ' -'
      }`;
      return `
        <tr>
          <td class="kot-qty">${qty}</td>
          <td class="kot-desc">${escapeHtml(itemLabel)}</td>
        </tr>
      `;
    })
    .join('');

  const orderNotesHtml = notes
    ? `<div class="kot-order-notes">* Note: ${escapeHtml(notes)}</div>`
    : '';

  const duplicateHtml = data.isDuplicate
    ? `<div class="kot-duplicate">DUPLICATE</div>`
    : '';

  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <title>KOT [Select KITCHEN] - Token ${escapeHtml(tokenNo)}</title>
  <style>
    @page { size: 80mm auto; margin: 0; }
    @media print {
      @page { size: 80mm auto; margin: 0; }
      html, body {
        width: 80mm !important;
        max-width: 80mm !important;
        margin: 0 !important;
        padding: 3mm 4mm !important;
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
      padding: 3mm 4mm;
      font-family: "Segoe UI", Roboto, Arial, sans-serif;
      color: #000;
      background: #fff;
      font-size: 13px;
      line-height: 1.3;
    }
    .kot-token {
      text-align: center;
      font-size: 20px;
      font-weight: 800;
      margin-bottom: 12px;
      color: #000;
    }
    .kot-date {
      font-size: 13px;
      font-weight: 500;
      margin-bottom: 4px;
      color: #000;
    }
    .kot-dashed {
      border-top: 1.5px dashed #000;
      margin: 3px 0;
    }
    table.kot-table {
      width: 100%;
      border-collapse: collapse;
    }
    table.kot-table th {
      font-size: 13px;
      font-weight: 800;
      text-transform: uppercase;
      padding: 3px 0;
      color: #000;
    }
    .th-qty {
      text-align: left;
      width: 48px;
    }
    .th-desc {
      text-align: center;
      padding-right: 20px;
    }
    .kot-head-row th {
      border-top: 1.5px dashed #000;
      border-bottom: 1.5px dashed #000;
    }
    table.kot-table td {
      padding: 5px 0 3px 0;
      vertical-align: top;
      font-size: 13px;
      color: #000;
    }
    .kot-qty {
      width: 48px;
      padding-left: 8px !important;
      font-weight: 800;
    }
    .kot-desc {
      font-weight: 500;
      word-break: break-word;
    }
    .kot-order-notes {
      margin-top: 6px;
      font-size: 12.5px;
      font-weight: 700;
      color: #000;
    }
    .kot-short-divider {
      width: 46%;
      border-top: 1.5px dashed #000;
      margin: 14px auto 6px auto;
    }
    .kot-duplicate {
      text-align: center;
      font-size: 14px;
      font-weight: 800;
      letter-spacing: 0.4px;
      color: #000;
      margin-top: 2px;
    }
  </style>
</head>
<body>
  <div class="kot-token">Token No : ${escapeHtml(tokenNo)}</div>
  <div class="kot-date">Date : &nbsp;${escapeHtml(dateTimeStr)}</div>
  <table class="kot-table">
    <thead>
      <tr class="kot-head-row">
        <th class="th-qty">QTY</th>
        <th class="th-desc">DESCRIPTION</th>
      </tr>
    </thead>
    <tbody>
      ${itemsHtml}
    </tbody>
  </table>
  ${orderNotesHtml}
  <div class="kot-short-divider"></div>
  ${duplicateHtml}
</body>
</html>`;
}

/**
 * Shared hidden-iframe 80mm thermal print helper with optional completion callback
 * for sequential browser printing (e.g. KOT on KITCHEN -> Bill on BILL).
 */
function printHtmlInIframe(
  iframeId: string,
  html: string,
  onAfterPrint?: () => void
): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    onAfterPrint?.();
    return;
  }

  try {
    const oldIframe = document.getElementById(iframeId);
    if (oldIframe) oldIframe.remove();

    const iframe = document.createElement('iframe');
    iframe.id = iframeId;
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
      onAfterPrint?.();
      return;
    }

    iframeDoc.open();
    iframeDoc.write(html);
    iframeDoc.close();

    let notified = false;
    const notifyDone = () => {
      if (notified) return;
      notified = true;
      onAfterPrint?.();
    };

    const cleanup = () => {
      try {
        iframe.remove();
      } catch (_) {}
    };

    setTimeout(() => {
      try {
        if (iframe.contentWindow) {
          iframe.contentWindow.onafterprint = () => {
            setTimeout(() => {
              cleanup();
              notifyDone();
            }, 150);
          };
        }
        iframe.contentWindow?.focus();
        iframe.contentWindow?.print();
      } catch (printErr) {
        console.error('Failed to trigger print dialog:', printErr);
        notifyDone();
      } finally {
        setTimeout(cleanup, 60000);
      }
    }, 200);
  } catch (err) {
    console.error('Failed to print ticket:', err);
    onAfterPrint?.();
  }
}

/**
 * Triggers an immediate browser print dialog for the KOT ticket formatted for 80mm thermal printers.
 */
export function printKotTicket(data: KotData, onAfterPrint?: () => void): void {
  printHtmlInIframe('kot-print-iframe', generateKotPrintHtml(data), onAfterPrint);
}

/**
 * Triggers a test 80mm KOT receipt print via browser print dialog.
 */
export function printTestKotTicket(): void {
  printKotTicket({
    orderNumber: 'TEST',
    tokenNumber: 3,
    tableName: 'COUNTER',
    customerName: 'Guest',
    items: [
      { name: '1 LTR CLEAR PANI BOTTLE', quantity: 1 },
    ],
    isDuplicate: true,
  });
}

/**
 * Generates exact 80mm Customer Bill HTML matching the boxed KRIDHA EMPIRE LLP receipt format.
 */
export function generateBillPrintHtml(data: BillData): string {
  const tokenNo = extractTokenNumber(data.orderNumber, data.tokenNumber);
  const billNo = extractBillNumber(data.orderNumber);
  const dateTimeStr = formatBillDateTime(data.date, data.time);

  const firmName = (data.cafeName || DEFAULT_BILL_PROFILE.cafeName).trim();
  const addressRaw = (data.cafeAddress || DEFAULT_BILL_PROFILE.cafeAddress).trim();
  const phoneNo = (data.cafePhone || DEFAULT_BILL_PROFILE.cafePhone).trim();
  const gstNo = (data.gstNumber || DEFAULT_BILL_PROFILE.gstNumber).trim();

  // Format default Surat address nicely across two centered lines if comma-separated after Farm,
  const formattedAddressHtml = escapeHtml(addressRaw).replace(/Farm,\s*/i, 'Farm,<br/>');

  const gst = calculateGstBreakdown(data.items, data.total);

  const itemsHtml = gst.rows
    .map(
      (row) => `
        <tr>
          <td class="col-desc">${escapeHtml(row.name)}</td>
          <td class="col-qt">${row.qty}</td>
          <td class="col-rt">${row.rateStr}</td>
          <td class="col-amt">${row.amtStr}</td>
        </tr>
      `
    )
    .join('');

  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <title>BILL [Select BILL] - ${escapeHtml(billNo)}</title>
  <style>
    @page { size: 80mm auto; margin: 0; }
    @media print {
      @page { size: 80mm auto; margin: 0; }
      html, body {
        width: 80mm !important;
        max-width: 80mm !important;
        margin: 0 !important;
        padding: 1.5mm 3mm !important;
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
      padding: 1.5mm 4.5mm;
      font-family: "Segoe UI", Roboto, Arial, sans-serif;
      color: #000;
      background: #fff;
      font-size: 11px;
      line-height: 1.3;
    }
    .bill-box {
      width: 100%;
      border: 1px solid #000;
    }
    .bill-gap {
      height: 3.5mm;
    }
    .sec-header {
      text-align: center;
      padding: 10px 6px 6px 6px;
      border-bottom: 1px solid #000;
    }
    .token-no {
      font-size: 19px;
      font-weight: 800;
      margin-bottom: 10px;
      color: #000;
    }
    .firm-name {
      font-size: 14px;
      font-weight: 800;
      text-transform: uppercase;
      margin-bottom: 8px;
      color: #000;
    }
    .firm-address {
      font-size: 10.8px;
      font-weight: 500;
      line-height: 1.35;
      color: #000;
    }
    .firm-phone {
      font-size: 11px;
      font-weight: 500;
      margin-top: 2px;
      color: #000;
    }
    .sec-gst {
      padding: 5px 6px 14px 6px;
      border-bottom: 1px solid #000;
      font-size: 11px;
      font-weight: 500;
      color: #000;
    }
    .sec-bill-meta {
      padding: 14px 6px 5px 6px;
      display: flex;
      justify-content: flex-start;
      align-items: center;
      font-size: 11px;
      font-weight: 500;
      gap: 24px;
      color: #000;
    }
    table.bill-table {
      width: 100%;
      border-collapse: collapse;
    }
    table.bill-table thead th {
      font-size: 11.5px;
      font-weight: 800;
      text-transform: uppercase;
      padding: 4px 5px;
      border-bottom: 1px solid #000;
      color: #000;
    }
    table.bill-table tbody td {
      padding: 4.5px 5px;
      font-size: 10.2px;
      font-weight: 500;
      vertical-align: top;
      color: #000;
    }
    .col-desc {
      text-align: left;
      word-break: break-word;
      width: 53%;
    }
    .col-qt {
      text-align: right;
      width: 10%;
      white-space: nowrap;
    }
    .col-rt {
      text-align: right;
      width: 17%;
      white-space: nowrap;
    }
    .col-amt {
      text-align: right;
      width: 20%;
      white-space: nowrap;
    }
    .sec-totals {
      padding: 5px 6px 6px 6px;
    }
    .total-sub-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-size: 13px;
      font-weight: 800;
      margin-bottom: 3px;
      color: #000;
    }
    .gst-row {
      display: grid;
      grid-template-columns: 1fr 48px 60px;
      font-size: 10px;
      font-weight: 500;
      line-height: 1.4;
      color: #000;
    }
    .gst-pct { text-align: right; }
    .gst-val { text-align: right; }
    .sec-net-total {
      border-top: 1px solid #000;
      border-bottom: 1px solid #000;
      padding: 5px 6px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-size: 15px;
      font-weight: 800;
      color: #000;
    }
    .sec-footer {
      padding: 4px 6px 5px 6px;
      text-align: center;
      font-size: 12px;
      font-weight: 800;
      color: #000;
    }
  </style>
</head>
<body>
  <div class="bill-box">
    <div class="sec-header">
      <div class="token-no">Token No : ${escapeHtml(tokenNo)}${
        data.qrTableName
          ? ` / Table No : ${escapeHtml(data.qrTableName.match(/\d+/) ? String(Number(data.qrTableName.match(/\d+/)![0])) : data.qrTableName)}`
          : ''
      }</div>
      <div class="firm-name">${escapeHtml(firmName)}</div>
      ${addressRaw ? `<div class="firm-address">${formattedAddressHtml}</div>` : ''}
      ${phoneNo ? `<div class="firm-phone">Phone No : ${escapeHtml(phoneNo)}</div>` : ''}
    </div>

    ${gstNo ? `<div class="sec-gst">GST NO : ${escapeHtml(gstNo)}</div>` : ''}

    <div class="sec-bill-meta">
      <span>BILL : ${escapeHtml(billNo)}</span>
      <span>Date : &nbsp;${escapeHtml(dateTimeStr)}</span>
    </div>
  </div>

  <div class="bill-gap"></div>

  <div class="bill-box">
    <table class="bill-table">
      <thead>
        <tr>
          <th class="col-desc" style="text-align:center;">DESCRIPTION</th>
          <th class="col-qt">QT</th>
          <th class="col-rt">RT.</th>
          <th class="col-amt">AMT</th>
        </tr>
      </thead>
      <tbody>
        ${itemsHtml}
      </tbody>
    </table>

    <div class="sec-totals">
      <div class="total-sub-row">
        <span>TOTAL</span>
        <span>${gst.taxableTotalStr}</span>
      </div>
      <div class="gst-row">
        <span>+SGST @ ${gst.taxableLabelStr}</span>
        <span class="gst-pct">2.5%</span>
        <span class="gst-val">${gst.sgstStr}</span>
      </div>
      <div class="gst-row">
        <span>+CGST @ ${gst.taxableLabelStr}</span>
        <span class="gst-pct">2.5%</span>
        <span class="gst-val">${gst.cgstStr}</span>
      </div>
    </div>

    <div class="sec-net-total">
      <span>NET TOTAL</span>
      <span>${gst.netTotalStr}</span>
    </div>

    <div class="sec-footer">Thank You...Visit Again</div>
  </div>
</body>
</html>`;
}

/**
 * Triggers browser print dialog for an 80mm Customer Bill receipt.
 */
export function printBillTicket(data: BillData, onAfterPrint?: () => void): void {
  printHtmlInIframe('bill-print-iframe', generateBillPrintHtml(data), onAfterPrint);
}

export function printTestBillTicket(settings?: {
  cafeName?: string;
  cafeAddress?: string;
  cafePhone?: string;
  gstNumber?: string;
}): void {
  printBillTicket({
    orderNumber: '8286',
    tokenNumber: 3,
    tableName: 'COUNTER',
    customerName: 'Guest',
    paymentMethod: 'cash',
    cafeName: settings?.cafeName,
    cafeAddress: settings?.cafeAddress,
    cafePhone: settings?.cafePhone,
    gstNumber: settings?.gstNumber,
    items: [
      { name: '1 LTR CLEAR PANI BOTTE', quantity: 2, price: 20 },
      { name: 'SP. COLD COFFEE', quantity: 1, price: 130 },
      { name: 'HOT COFFEE', quantity: 2, price: 50 },
    ],
    subtotal: 270,
    total: 270,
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

    doc.save(fileName);

    if (autoPrint) {
      printKotTicket(data);
    }

    return fileName;
  } catch (error) {
    console.error('Failed to generate KOT PDF:', error);
    return '';
  }
}
