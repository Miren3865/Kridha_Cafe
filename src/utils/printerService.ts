import { KotData, printKotTicket, printTestKotTicket } from './kotGenerator';

export interface PrintResponse {
  success: boolean;
  message: string;
  printerIp?: string;
  method?: 'usb_driver' | 'lan_bridge';
  fallbackToBrowser?: boolean;
}

export type PrinterConnectionMode = 'usb' | 'lan';

export interface PrinterServiceOptions {
  printerMode?: PrinterConnectionMode | string;
  openCashDrawerOnCash?: boolean;
}

const DEFAULT_BRIDGE_URL = 'http://localhost:8080';

/**
 * Normalizes legacy or stored printerMode values to TVS RP 3200 LITE modes ('usb' | 'lan').
 */
export function resolvePrinterMode(
  mode?: string,
  printerIp?: string
): PrinterConnectionMode {
  if (mode === 'lan') return 'lan';
  if (mode === 'pc_bridge' && printerIp?.trim()) return 'lan';
  return 'usb';
}

/**
 * Checks if the local PC LAN Print Bridge is active and reachable.
 */
export async function checkLanBridgeStatus(bridgeUrl?: string): Promise<boolean> {
  const url = (bridgeUrl || DEFAULT_BRIDGE_URL).replace(/\/$/, '');
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 2000);
    const res = await fetch(`${url}/health`, {
      method: 'GET',
      signal: controller.signal,
    });
    clearTimeout(timeout);
    return res.ok;
  } catch {
    return false;
  }
}

/**
 * Sends a test print to the TVS RP 3200 LITE thermal printer.
 * - USB mode: Prints directly via Windows Default Printer (supports Chrome --kiosk-printing).
 * - LAN mode: Sends ESC/POS test slip via local PC LAN Bridge (Port 9100 over RJ45 Ethernet).
 */
export async function sendTestPrint(
  bridgeUrl?: string,
  printerIp?: string,
  printerPort?: number,
  options?: PrinterServiceOptions
): Promise<PrintResponse> {
  const mode = resolvePrinterMode(options?.printerMode, printerIp);

  if (mode === 'usb') {
    printTestKotTicket();
    return {
      success: true,
      method: 'usb_driver',
      message: 'Test slip sent to TVS RP 3200 LITE via Windows USB Printer!',
    };
  }

  const url = (bridgeUrl || DEFAULT_BRIDGE_URL).replace(/\/$/, '');
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 7000);

    const res = await fetch(`${url}/test-print`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        printerIp: printerIp || undefined,
        printerPort: printerPort || 9100,
      }),
      signal: controller.signal,
    });
    clearTimeout(timeout);

    const data = await res.json().catch(() => ({}));
    if (res.ok && data.success) {
      return {
        success: true,
        method: 'lan_bridge',
        message: data.message || 'Test print sent to TVS RP 3200 LITE over LAN!',
        printerIp: data.printerIp,
      };
    }
    return {
      success: false,
      message: data.error || data.message || 'Failed to send test print over LAN.',
    };
  } catch (error: any) {
    return {
      success: false,
      message:
        error.name === 'AbortError'
          ? 'LAN printer connection timed out. Check printer power & Ethernet cable.'
          : 'PC LAN Print Bridge not reachable. Run start-lan-printer.bat on the Counter PC or switch to USB mode.',
    };
  }
}

/**
 * Triggers the RJ11 cash drawer connected to TVS RP 3200 LITE (Ethernet LAN bridge mode).
 */
export async function openCashDrawerViaLan(
  bridgeUrl?: string,
  printerIp?: string,
  printerPort?: number
): Promise<PrintResponse> {
  const url = (bridgeUrl || DEFAULT_BRIDGE_URL).replace(/\/$/, '');
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);

    const res = await fetch(`${url}/open-drawer`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        printerIp: printerIp || undefined,
        printerPort: printerPort || 9100,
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
        printerIp: data.printerIp,
      };
    }
    return {
      success: false,
      message: data.error || data.message || 'Failed to open RJ11 cash drawer.',
    };
  } catch {
    return {
      success: false,
      message: 'PC LAN Print Bridge not reachable. Start start-lan-printer.bat first.',
    };
  }
}

/**
 * Sends KOT data to the TVS RP 3200 LITE thermal printer.
 * - USB mode: Immediately triggers Windows Default Printer / Chrome silent kiosk print.
 * - LAN mode: Sends ESC/POS over RJ45 Ethernet (Port 9100) via PC LAN Bridge, falling back to browser print if unreachable.
 */
export async function sendKotToPrinter(
  kotData: KotData,
  bridgeUrl?: string,
  printerIp?: string,
  printerPort?: number,
  options?: PrinterServiceOptions
): Promise<PrintResponse> {
  const mode = resolvePrinterMode(options?.printerMode, printerIp);

  // 1. USB Direct Mode (Windows Default Printer / Chrome --kiosk-printing)
  if (mode === 'usb') {
    printKotTicket(kotData);
    return {
      success: true,
      method: 'usb_driver',
      message: 'KOT sent to TVS RP 3200 LITE (USB).',
    };
  }

  // 2. Ethernet / LAN (RJ45) via PC LAN Bridge
  const url = (bridgeUrl || DEFAULT_BRIDGE_URL).replace(/\/$/, '');
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 7000);

    const res = await fetch(`${url}/print-kot`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        kotData,
        printerIp: printerIp || undefined,
        printerPort: printerPort || 9100,
        openCashDrawer:
          Boolean(options?.openCashDrawerOnCash) &&
          String(kotData.paymentMethod || '').toLowerCase() === 'cash',
      }),
      signal: controller.signal,
    });
    clearTimeout(timeout);

    const data = await res.json().catch(() => ({}));
    if (res.ok && data.success) {
      return {
        success: true,
        method: 'lan_bridge',
        message: data.message || 'KOT printed on TVS RP 3200 LITE (LAN).',
        printerIp: data.printerIp,
      };
    }
    return {
      success: false,
      fallbackToBrowser: true,
      message: data.error || data.message || 'LAN printer bridge returned error.',
    };
  } catch (error: any) {
    return {
      success: false,
      fallbackToBrowser: true,
      message:
        error.name === 'AbortError'
          ? 'LAN printer response timed out.'
          : 'LAN Print Bridge not reachable.',
    };
  }
}
