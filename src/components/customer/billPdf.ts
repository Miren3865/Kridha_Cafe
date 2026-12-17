/**
 * The customer's bill as a PDF, made on their phone (no server). Same layout and GST split as
 * the printed counter bill: menu prices include 5% GST, shown as 2.5% SGST + 2.5% CGST.
 * jsPDF is loaded only once an order is sent, so the menu stays fast.
 */
import { PastOrder } from '../../services/customerSession';
import { CustomerOrder } from '../../services/customerOrders';

export interface BillPdfInput {
  order: PastOrder;
  live?: CustomerOrder;
}

const load = () =>
  Promise.all([
    import('jspdf'),
    import('../../utils/kotGenerator'),
    // A JPEG goes into the PDF as it is. A PNG is unpacked and packed again pixel by pixel, which
    // takes seconds on a phone and makes the bill 1 MB. Without the logo the bill is still made.
    import('./bill-logo.jpg?inline').then((m) => m.default).catch(() => null),
  ]);

let parts: ReturnType<typeof load> | null = null;

/** Gets everything for the bill ready in the background, so that the download itself is quick. */
export const prepareBillPdf = () => {
  parts ??= load().catch((err) => {
    parts = null; // try again on the next tap
    throw err;
  });
  return parts;
};

const paymentLine = (live?: CustomerOrder) => {
  if (live?.paidVia) return live.paymentRef ? `PAID ONLINE (UPI) - Ref ${live.paymentRef}` : 'PAID ONLINE (UPI)';
  if (live?.orderStatus === 'completed') return 'PAID AT COUNTER';
  return 'PAYMENT AT COUNTER';
};

export async function downloadBillPdf({ order, live }: BillPdfInput): Promise<void> {
  const [{ jsPDF }, { calculateGstBreakdown, DEFAULT_BILL_PROFILE }, logo] = await prepareBillPdf();

  const profile = DEFAULT_BILL_PROFILE;
  const items = order.items.map((i) => ({ name: i.name, quantity: i.quantity, price: i.price }));
  const gst = calculateGstBreakdown(items, order.total);
  const billNo = live?.orderNumber || '-';
  const placed = new Date(order.placedAt);
  const date = placed.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
  const time = placed.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });

  const W = 80; // mm, like the counter receipt
  const M = 5;
  const R = W - M;

  // Lay the bill out twice: once to measure its height, once on a page of exactly that height.
  const draw = (doc: InstanceType<typeof jsPDF>) => {
    let y = 6;
    const center = (text: string, size: number, style: 'normal' | 'bold' = 'normal', gap = 4.5) => {
      doc.setFont('helvetica', style).setFontSize(size);
      doc.splitTextToSize(text, W - 2 * M).forEach((line: string) => {
        doc.text(line, W / 2, y, { align: 'center' });
        y += gap;
      });
    };
    const rule = (dashed = false) => {
      doc.setLineDashPattern(dashed ? [1, 1] : [], 0).setLineWidth(0.25).line(M, y, R, y);
      doc.setLineDashPattern([], 0);
      y += 4;
    };
    const pair = (left: string, right: string, size = 8.5, style: 'normal' | 'bold' = 'normal') => {
      doc.setFont('helvetica', style).setFontSize(size);
      doc.text(left, M, y);
      doc.text(right, R, y, { align: 'right' });
      y += 4.5;
    };

    if (logo) {
      doc.addImage(logo, 'JPEG', W / 2 - 11, y, 22, 22);
      y += 26;
    }
    center(profile.cafeName, 12, 'bold', 5.5);
    center(profile.cafeAddress, 8, 'normal', 3.8);
    center(`Phone: ${profile.cafePhone}`, 8, 'normal', 4);
    center(`GST No: ${profile.gstNumber}`, 8, 'bold', 5);
    rule();
    center('TAX INVOICE', 10, 'bold', 5.5);
    pair(`Bill No: ${billNo}`, `${date}  ${time}`);
    pair(`${order.tableName}`, live?.tokenNumber != null ? `Token: ${live.tokenNumber}` : '');
    pair(`Customer: ${order.name ? `${order.name}, ` : ''}+91 ${order.phone}`, '');
    rule();

    // items
    doc.setFont('helvetica', 'bold').setFontSize(8);
    doc.text('DESCRIPTION', M, y);
    doc.text('QT', 47, y, { align: 'right' });
    doc.text('RATE', 60, y, { align: 'right' });
    doc.text('AMT', R, y, { align: 'right' });
    y += 2;
    rule(true);
    doc.setFont('helvetica', 'normal').setFontSize(8.5);
    gst.rows.forEach((row) => {
      const lines: string[] = doc.splitTextToSize(row.name, 36);
      doc.text(String(row.qty), 47, y, { align: 'right' });
      doc.text(row.rateStr, 60, y, { align: 'right' });
      doc.text(Number(row.amtStr).toFixed(2), R, y, { align: 'right' });
      lines.forEach((line) => {
        doc.text(line, M, y);
        y += 4;
      });
      y += 0.8;
    });
    rule(true);

    pair('TOTAL', gst.taxableTotalStr);
    pair(`+ SGST @ 2.5%`, gst.sgstStr, 8);
    pair(`+ CGST @ 2.5%`, gst.cgstStr, 8);
    rule();
    pair('NET TOTAL', `Rs. ${gst.netTotalStr}`, 11, 'bold');
    y += 0.5;
    rule();
    center(paymentLine(live), 8.5, 'bold', 4.5);
    y += 1;
    center('Thank You...Visit Again', 9, 'bold', 4.5);
    center('Prices include GST', 7, 'normal', 4);
    return y + 3;
  };

  const height = Math.ceil(draw(new jsPDF({ unit: 'mm', format: [W, 1000] })));
  const doc = new jsPDF({ unit: 'mm', format: [W, Math.max(height, 100)] });
  draw(doc);
  doc.setProperties({ title: `Kridha Bill ${billNo}`, author: profile.cafeName });
  doc.save(`Kridha-Bill-${billNo}.pdf`);
}
