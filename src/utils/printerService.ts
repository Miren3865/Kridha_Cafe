import { CafeSettings } from '../types';
import {
  KotData,
  BillData,
  printKotTicket,
  printBillTicket,
  printTestBillTicket,
} from './kotGenerator';

export interface PrintResponse {
  success: boolean;
  message: string;
  mode?: 'local-service' | 'browser-dialog';
}

const LOCAL_DUAL_PRINTER_URL = 'http://localhost:8080';

/**
 * Sends a print job to kridha-dual-printer.bat.
 * `ok`: printed. `busy`: the service has the job but did not answer in time (a bill with a
 * UPI QR code takes a few seconds to draw): it will still print, so nothing may be printed again.
 * Otherwise the service is not running or failed, and the browser print is the fallback.
 */
async function postToLocalPrinterService(
  endpoint: string,
  payload: Record<string, unknown>,
  timeoutMs = 20000
): Promise<{ ok: boolean; busy?: boolean; message?: string }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(`${LOCAL_DUAL_PRINTER_URL}${endpoint}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });

    const data = await response.json().catch(() => null);
    if (response.ok && data?.success) {
      return { ok: true, message: data.message };
    }
    return { ok: false, message: data?.error || data?.message };
  } catch (err) {
    // timed out = the service took the job and is still printing; never print it a second time
    if ((err as Error)?.name === 'AbortError') return { ok: false, busy: true };
    return { ok: false };
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Checks if the Kridha Dual Printer Windows service (kridha-dual-printer.bat) is running locally.
 */
export async function checkLocalDualPrinterService(): Promise<{ online: boolean; model?: string }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 1200);

  try {
    const response = await fetch(`${LOCAL_DUAL_PRINTER_URL}/health`, {
      method: 'GET',
      signal: controller.signal,
    });
    if (!response.ok) return { online: false };
    const data = await response.json().catch(() => null);
    return {
      online: data?.status === 'online',
      model: typeof data?.model === 'string' ? data.model : undefined,
    };
  } catch {
    return { online: false };
  } finally {
    clearTimeout(timer);
  }
}

function enrichBillData(billData: BillData, settings?: Partial<CafeSettings>): BillData {
  return {
    ...billData,
    cafeName: billData.cafeName || settings?.cafeName,
    cafeAddress: billData.cafeAddress || settings?.cafeAddress,
    cafePhone: billData.cafePhone || settings?.cafePhone,
    gstNumber: billData.gstNumber || settings?.gstNumber,
    taxConfig: billData.taxConfig || settings?.taxConfig,
  };
}

/**
 * Prints a Kitchen Order Ticket (KOT) via the local Dual Printer service first,
 * falling back to the browser print dialog if the local .bat helper is not running.
 */
export async function sendKotToPrinter(
  kotData: KotData,
  settings?: Partial<CafeSettings>,
  onAfterPrint?: () => void
): Promise<PrintResponse> {
  const kitchenPrinterName = settings?.kitchenPrinterName?.trim() || 'KITCHEN';
  const localRes = await postToLocalPrinterService('/print-kot', {
    kitchenPrinterName,
    kotData,
  });

  if (localRes.ok || localRes.busy) {
    onAfterPrint?.();
    return {
      success: true,
      message: localRes.message || `KOT silently printed on ${kitchenPrinterName}.`,
      mode: 'local-service',
    };
  }

  printKotTicket(kotData, onAfterPrint);
  return {
    success: true,
    message: `KOT print preview opened (select ${kitchenPrinterName} printer).`,
    mode: 'browser-dialog',
  };
}

/**
 * Prints a Customer Bill receipt via the local Dual Printer service first,
 * falling back to the browser print dialog if the local .bat helper is not running.
 */
export async function sendBillToPrinter(
  billData: BillData,
  settings?: Partial<CafeSettings>,
  onAfterPrint?: () => void
): Promise<PrintResponse> {
  const billPrinterName = settings?.billPrinterName?.trim() || 'BILL';
  const enrichedBill = enrichBillData(billData, settings);

  const localRes = await postToLocalPrinterService('/print-bill', {
    billPrinterName,
    billData: enrichedBill,
  });

  if (localRes.ok || localRes.busy) {
    onAfterPrint?.();
    return {
      success: true,
      message: localRes.message || `Customer Bill silently printed on ${billPrinterName}.`,
      mode: 'local-service',
    };
  }

  printBillTicket(enrichedBill, onAfterPrint);
  return {
    success: true,
    message: `Customer Bill print preview opened (select ${billPrinterName} printer).`,
    mode: 'browser-dialog',
  };
}

/**
 * Automatic printing of a new order happens at most once per bill number on this PC, even when
 * more than one screen asks for it (the counter screen that took the order, the Auto-Print
 * Station, a second tab). Kept in localStorage so every tab of the PC sees it.
 * The Print Bill / Print KOT buttons do not go through here, so reprints always work.
 */
const AUTO_PRINTED_KEY = 'kridha_auto_printed_bills';
const AUTO_PRINT_MEMORY_MS = 10 * 60 * 1000;

function claimAutoPrint(kotData: KotData): boolean {
  const bill = String(kotData.orderNumber ?? '').trim();
  if (!bill) return true;
  const key = `${bill}|${kotData.tokenNumber ?? ''}|${kotData.date ?? ''}`;
  try {
    const now = Date.now();
    const seen: Record<string, number> = JSON.parse(localStorage.getItem(AUTO_PRINTED_KEY) || '{}');
    if (seen[key] && now - seen[key] < AUTO_PRINT_MEMORY_MS) return false;
    const kept = Object.fromEntries(Object.entries(seen).filter(([, at]) => now - at < AUTO_PRINT_MEMORY_MS));
    localStorage.setItem(AUTO_PRINTED_KEY, JSON.stringify({ ...kept, [key]: now }));
  } catch {
    // storage blocked: print anyway
  }
  return true;
}

/**
 * Prints enabled order documents (KOT -> Bill) for a NEW order, once.
 * Uses silent dual-printer routing via localhost:8080 when kridha-dual-printer.bat is running,
 * otherwise falls back to sequential browser print dialogs.
 */
export async function printOrderDocuments(
  kotData: KotData,
  billData: BillData,
  settings?: Partial<CafeSettings>
): Promise<void> {
  const wantKot = settings?.autoPrintKot !== false;
  const wantBill = settings?.autoPrintBill !== false;
  if (!wantKot && !wantBill) return;
  if (!claimAutoPrint(kotData)) {
    console.info(`[print] bill ${kotData.orderNumber} was already printed on this PC, skipped the copy`);
    return;
  }

  const billPrinterName = settings?.billPrinterName?.trim() || 'BILL';
  const kitchenPrinterName = settings?.kitchenPrinterName?.trim() || 'KITCHEN';
  const enrichedBill = enrichBillData(billData, settings);

  const localRes = await postToLocalPrinterService('/print-both', {
    billPrinterName,
    kitchenPrinterName,
    printKot: wantKot,
    printBill: wantBill,
    kotData,
    billData: enrichedBill,
  });

  if (localRes.ok || localRes.busy) return; // busy: still printing, a browser print would be a 2nd copy

  if (wantKot && wantBill) {
    printKotTicket(kotData, () => {
      printBillTicket(enrichedBill);
    });
  } else if (wantKot) {
    printKotTicket(kotData);
  } else if (wantBill) {
    printBillTicket(enrichedBill);
  }
}

/**
 * Single test print action that sends BOTH Customer Bill (BILL) and Kitchen KOT (KITCHEN).
 * Uses kridha-dual-printer.bat silently if running, otherwise opens sequential browser dialogs.
 */
export async function sendTestPrintBoth(
  settings?: Partial<CafeSettings>
): Promise<PrintResponse> {
  const billPrinterName = settings?.billPrinterName?.trim() || 'BILL';
  const kitchenPrinterName = settings?.kitchenPrinterName?.trim() || 'KITCHEN';

  const localRes = await postToLocalPrinterService(
    '/test-print',
    {
      billPrinterName,
      kitchenPrinterName,
      cafeName: settings?.cafeName,
      cafeAddress: settings?.cafeAddress,
      cafePhone: settings?.cafePhone,
      gstNumber: settings?.gstNumber,
    }
  );

  if (localRes.ok || localRes.busy) {
    return {
      success: true,
      message:
        localRes.message ||
        `Silent test print sent to both ${billPrinterName} and ${kitchenPrinterName}!`,
      mode: 'local-service',
    };
  }

  const testKot: KotData = {
    orderNumber: '8286',
    tokenNumber: 3,
    tableName: 'COUNTER',
    customerName: 'Guest',
    items: [
      {
        menuItemId: 'test-kot',
        name: '1 LTR CLEAR PANI BOTTLE',
        price: 20,
        quantity: 1,
      },
    ],
    isDuplicate: true,
  };

  printKotTicket(testKot, () => {
    printTestBillTicket(settings);
  });

  return {
    success: true,
    message: `Local .bat helper offline — opened browser test slips for ${kitchenPrinterName} then ${billPrinterName}. Run kridha-dual-printer.bat on PC for 1-click silent dual print.`,
    mode: 'browser-dialog',
  };
}
