import { CafeSettings } from '../types';
import {
  KotData,
  BillData,
  printKotTicket,
  printBillTicket,
  printTestKotTicket,
  printTestBillTicket,
} from './kotGenerator';

export interface PrintResponse {
  success: boolean;
  message: string;
  printerIp?: string;
  method?: 'usb_driver' | 'lan_bridge';
  fallbackToBrowser?: boolean;
}

export interface DetectedWindowsPrinter {
  name: string;
  portName: string;
  driverName: string;
  ip: string;
  port: number;
}

export type PrinterConnectionMode = 'usb' | 'lan';

const DEFAULT_BRIDGE_URL = 'http://localhost:8080';

/**
 * Resolves printer connection mode. Defaults to 'lan' for dual BILL + KITCHEN TVS RP 3200 LITE setup.
 */
export function resolvePrinterMode(settings?: Partial<CafeSettings>): PrinterConnectionMode {
  if (settings?.printerMode === 'usb') return 'usb';
  return 'lan';
}

function getBridgeUrl(settings?: Partial<CafeSettings>): string {
  return (settings?.printBridgeUrl || DEFAULT_BRIDGE_URL).replace(/\/$/, '');
}

/**
 * Fetches installed Windows printers (e.g. BILL and KITCHEN) and their LAN IPs from the local PC bridge.
 */
export async function detectWindowsPrinters(
  bridgeUrl?: string
): Promise<{ success: boolean; printers: DetectedWindowsPrinter[]; error?: string }> {
  const url = (bridgeUrl || DEFAULT_BRIDGE_URL).replace(/\/$/, '');
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 4000);
    const res = await fetch(`${url}/printers`, {
      method: 'GET',
      signal: controller.signal,
    });
    clearTimeout(timeout);
    const data = await res.json().catch(() => ({}));
    if (res.ok && data.success) {
      return { success: true, printers: data.printers || [] };
    }
    return { success: false, printers: [], error: data.error || 'Could not list printers.' };
  } catch {
    return {
      success: false,
      printers: [],
      error: 'PC Printer Bridge not running. Double-click start-lan-printer.bat first.',
    };
  }
}

/**
 * Sends a test print to either the BILL printer or the KITCHEN printer.
 */
export async function sendTestPrintForRole(
  role: 'bill' | 'kitchen',
  settings?: Partial<CafeSettings>
): Promise<PrintResponse> {
  const mode = resolvePrinterMode(settings);
  const isBill = role === 'bill';

  if (mode === 'usb') {
    if (isBill) printTestBillTicket();
    else printTestKotTicket();
    return {
      success: true,
      method: 'usb_driver',
      message: `Test slip sent to ${isBill ? 'BILL' : 'KITCHEN'} printer via Windows Default Printer.`,
    };
  }

  const url = getBridgeUrl(settings);
  const printerName = isBill
    ? settings?.billPrinterName || 'BILL'
    : settings?.kitchenPrinterName || 'KITCHEN';
  const printerIp = isBill
    ? settings?.billPrinterIp || ''
    : settings?.kitchenPrinterIp || settings?.printerIp || '';
  const printerPort = isBill
    ? settings?.billPrinterPort || 9100
    : settings?.kitchenPrinterPort || settings?.printerPort || 9100;

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);
    const res = await fetch(`${url}/test-print`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        role,
        printerName,
        printerIp: printerIp || undefined,
        printerPort,
      }),
      signal: controller.signal,
    });
    clearTimeout(timeout);

    const data = await res.json().catch(() => ({}));
    if (res.ok && data.success) {
      return {
        success: true,
        method: 'lan_bridge',
        message: data.message || `Test print sent to ${printerName}!`,
        printerIp: data.printerIp,
      };
    }
    return {
      success: false,
      message: data.error || data.message || `Failed to print test slip on ${printerName}.`,
    };
  } catch (error: any) {
    return {
      success: false,
      message:
        error.name === 'AbortError'
          ? `${printerName} printer timed out.`
          : 'PC LAN Bridge not running. Run start-lan-printer.bat on the Counter PC.',
    };
  }
}

/**
 * Triggers the RJ11 cash drawer connected to the BILL printer.
 */
export async function openCashDrawerViaLan(
  settings?: Partial<CafeSettings>
): Promise<PrintResponse> {
  const url = getBridgeUrl(settings);
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);
    const res = await fetch(`${url}/open-drawer`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        printerName: settings?.billPrinterName || 'BILL',
        printerIp: settings?.billPrinterIp || undefined,
        printerPort: settings?.billPrinterPort || 9100,
      }),
      signal: controller.signal,
    });
    clearTimeout(timeout);

    const data = await res.json().catch(() => ({}));
    if (res.ok && data.success) {
      return {
        success: true,
        method: 'lan_bridge',
        message: data.message || 'RJ11 Cash Drawer opened!',
      };
    }
    return {
      success: false,
      message: data.error || data.message || 'Failed to open RJ11 cash drawer.',
    };
  } catch {
    return {
      success: false,
      message: 'PC LAN Bridge not reachable. Run start-lan-printer.bat first.',
    };
  }
}

/**
 * Sends a KOT ticket to the KITCHEN printer.
 */
export async function sendKotToPrinter(
  kotData: KotData,
  settings?: Partial<CafeSettings>
): Promise<PrintResponse> {
  const mode = resolvePrinterMode(settings);

  if (mode === 'usb') {
    printKotTicket(kotData);
    return {
      success: true,
      method: 'usb_driver',
      message: 'KOT sent via Windows Default Printer.',
    };
  }

  const url = getBridgeUrl(settings);
  const printerName = settings?.kitchenPrinterName || 'KITCHEN';
  const printerIp = settings?.kitchenPrinterIp || settings?.printerIp || '';
  const printerPort = settings?.kitchenPrinterPort || settings?.printerPort || 9100;

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 7000);
    const res = await fetch(`${url}/print-kot`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        kotData,
        printerName,
        printerIp: printerIp || undefined,
        printerPort,
      }),
      signal: controller.signal,
    });
    clearTimeout(timeout);

    const data = await res.json().catch(() => ({}));
    if (res.ok && data.success) {
      return {
        success: true,
        method: 'lan_bridge',
        message: data.message || `KOT printed on ${printerName}.`,
      };
    }
    return {
      success: false,
      fallbackToBrowser: true,
      message: data.error || data.message || `Failed on ${printerName}.`,
    };
  } catch (error: any) {
    return {
      success: false,
      fallbackToBrowser: true,
      message:
        error.name === 'AbortError'
          ? `${printerName} printer timed out.`
          : 'PC LAN Bridge not reachable.',
    };
  }
}

/**
 * Sends a Customer Bill receipt to the BILL printer.
 */
export async function sendBillToPrinter(
  billData: BillData,
  settings?: Partial<CafeSettings>
): Promise<PrintResponse> {
  const mode = resolvePrinterMode(settings);
  const enrichedBill: BillData = {
    ...billData,
    cafeName: billData.cafeName || settings?.cafeName,
    taxConfig: billData.taxConfig || settings?.taxConfig,
  };

  if (mode === 'usb') {
    printBillTicket(enrichedBill);
    return {
      success: true,
      method: 'usb_driver',
      message: 'Customer Bill sent via Windows Default Printer.',
    };
  }

  const url = getBridgeUrl(settings);
  const printerName = settings?.billPrinterName || 'BILL';
  const printerIp = settings?.billPrinterIp || '';
  const printerPort = settings?.billPrinterPort || 9100;

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 7000);
    const res = await fetch(`${url}/print-bill`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        billData: enrichedBill,
        printerName,
        printerIp: printerIp || undefined,
        printerPort,
        openCashDrawer:
          Boolean(settings?.openCashDrawerOnCash) &&
          String(billData.paymentMethod || '').toLowerCase() === 'cash',
      }),
      signal: controller.signal,
    });
    clearTimeout(timeout);

    const data = await res.json().catch(() => ({}));
    if (res.ok && data.success) {
      return {
        success: true,
        method: 'lan_bridge',
        message: data.message || `Customer Bill printed on ${printerName}.`,
      };
    }
    return {
      success: false,
      fallbackToBrowser: true,
      message: data.error || data.message || `Failed on ${printerName}.`,
    };
  } catch (error: any) {
    return {
      success: false,
      fallbackToBrowser: true,
      message:
        error.name === 'AbortError'
          ? `${printerName} printer timed out.`
          : 'PC LAN Bridge not reachable.',
    };
  }
}
