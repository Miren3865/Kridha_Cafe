import { KotData } from './kotGenerator';
import {
  buildKotEscPosBytes,
  buildTestEscPosBytes,
  uint8ArrayToBase64,
} from './escPosGenerator';

export interface WifiPrintResponse {
  success: boolean;
  message: string;
  printerIp?: string;
  method?: 'rawbt_ws' | 'rawbt_link' | 'pc_bridge' | 'browser_fallback';
  fallbackToBrowser?: boolean;
}

export interface WifiPrintOptions {
  printerMode?: 'tablet_mobile' | 'pc_bridge';
  allowRawBtDeepLink?: boolean;
}

const DEFAULT_BRIDGE_URL = 'http://localhost:8080';
const RAWBT_WS_URL = 'ws://localhost:40213/';

export function isAndroidDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  if (/Android/i.test(ua)) return true;
  // Chrome on large Android tablets (e.g. Redmi Pad 2) in "Desktop site" mode reports "X11; Linux x86_64" with touch
  if (/Linux/i.test(ua) && !/Win|Mac|CrOS/i.test(ua) && (navigator.maxTouchPoints || 0) > 0) {
    return true;
  }
  return false;
}

export function isMobileOrTabletDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  if (isAndroidDevice()) return true;
  return /iPhone|iPad|iPod|Mobile|Tablet/i.test(navigator.userAgent || '') ||
    (/Macintosh/i.test(navigator.userAgent || '') && (navigator.maxTouchPoints || 0) > 1);
}

/**
 * Checks if RawBT Android Direct Print is enabled for this specific device.
 */
export function isRawBtDeviceEnabled(): boolean {
  if (typeof localStorage === 'undefined') return false;
  return localStorage.getItem('jb_cafe_rawbt_enabled') === 'true';
}

export function setRawBtDeviceEnabled(enabled: boolean): void {
  if (typeof localStorage === 'undefined') return;
  localStorage.setItem('jb_cafe_rawbt_enabled', enabled ? 'true' : 'false');
}

/**
 * Sends raw ESC/POS bytes to RawBT local WebSocket server (ws://localhost:40213/).
 * Works silently in background on Android Tablets & Mobiles without page redirects.
 */
export function sendBytesToRawBtWebSocket(bytes: Uint8Array, timeoutMs: number = 400): Promise<boolean> {
  return new Promise((resolve) => {
    if (typeof window === 'undefined' || typeof WebSocket === 'undefined') {
      resolve(false);
      return;
    }

    let settled = false;
    let socket: WebSocket | null = null;

    const finish = (ok: boolean) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(ok);
    };

    const timer = setTimeout(() => {
      try {
        socket?.close();
      } catch (_) {}
      finish(false);
    }, timeoutMs);

    try {
      socket = new WebSocket(RAWBT_WS_URL);
      socket.binaryType = 'arraybuffer';

      socket.onopen = () => {
        try {
          socket?.send(bytes.buffer);
          setTimeout(() => {
            try {
              socket?.close(1000, 'Printed');
            } catch (_) {}
            finish(true);
          }, 120);
        } catch {
          finish(false);
        }
      };

      socket.onerror = () => {
        finish(false);
      };
    } catch {
      // Blocked (e.g. mixed content on some browsers) -> fail cleanly
      finish(false);
    }
  });
}

/**
 * Triggers Android RawBT custom URL scheme (rawbt:base64,...) synchronously during a user gesture.
 */
export function triggerRawBtDeepLink(bytes: Uint8Array): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const base64 = uint8ArrayToBase64(bytes);
    window.location.href = `rawbt:base64,${base64}`;
    return true;
  } catch {
    return false;
  }
}

/**
 * Checks if the local PC Wi-Fi Print Bridge is active and reachable.
 */
export async function checkWifiBridgeStatus(bridgeUrl?: string): Promise<boolean> {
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
 * Sends a test print command to the TVS RP 3230 thermal printer.
 * Supports Android Mobile/Tablet (RawBT WebSocket & Deep Link) and Windows PC Bridge.
 */
export async function sendTestPrintToWifi(
  bridgeUrl?: string,
  printerIp?: string,
  printerPort?: number,
  options?: WifiPrintOptions
): Promise<WifiPrintResponse> {
  const isMobile = isMobileOrTabletDevice();
  const mode = !isMobile ? 'pc_bridge' : (options?.printerMode || 'tablet_mobile');
  const testBytes = buildTestEscPosBytes(printerIp, printerPort || 9100);

  // 1. Mobile / Tablet Mode: Direct synchronous RawBT deep-link on user tap (no blocking dialog!)
  if (mode === 'tablet_mobile' && isMobile) {
    if (isAndroidDevice() && options?.allowRawBtDeepLink !== false) {
      const triggered = triggerRawBtDeepLink(testBytes);
      if (triggered) {
        return {
          success: true,
          method: 'rawbt_link',
          printerIp,
          message: 'Test print sent directly to RawBT for TVS RP 3230!',
        };
      }
    }

    const wsOk = await sendBytesToRawBtWebSocket(testBytes);
    if (wsOk) {
      return {
        success: true,
        method: 'rawbt_ws',
        printerIp,
        message: 'Test print sent to TVS RP 3230 via Tablet/Mobile RawBT Service!',
      };
    }

    return {
      success: false,
      fallbackToBrowser: !isAndroidDevice(),
      message: isAndroidDevice()
        ? 'Could not launch RawBT app. Make sure RawBT is installed on this tablet.'
        : 'On iPhone/iPad, use the browser Print option (AirPrint / Wi-Fi Print Service).',
    };
  }

  // 2. Windows PC Bridge Mode (http://localhost:8080)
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
        method: 'pc_bridge',
        message: data.message || 'Test print sent to TVS RP 3230 printer successfully!',
        printerIp: data.printerIp,
      };
    }
    return {
      success: false,
      message: data.error || data.message || 'Failed to send test print to printer.',
    };
  } catch (error: any) {
    return {
      success: false,
      message:
        error.name === 'AbortError'
          ? 'Connection timed out. Ensure the print bridge is running and the printer is on.'
          : 'Could not connect to PC Print Bridge. Switch to Tablet/Mobile Mode or run start-wifi-printer.bat on PC.',
    };
  }
}

/**
 * Sends KOT data to the TVS RP 3230 thermal printer.
 * Automatically picks Tablet/Mobile RawBT Wi-Fi printing or PC Bridge based on device & settings.
 */
export async function sendKotToWifiPrinter(
  kotData: KotData,
  bridgeUrl?: string,
  printerIp?: string,
  printerPort?: number,
  options?: WifiPrintOptions
): Promise<WifiPrintResponse> {
  const isMobile = isMobileOrTabletDevice();
  const mode = !isMobile ? 'pc_bridge' : (options?.printerMode || 'tablet_mobile');
  const escPosBytes = buildKotEscPosBytes(kotData);

  // 1. Mobile / Tablet (No PC required)
  if (mode === 'tablet_mobile' && isMobile) {
    // 1A. On direct user tap on Android tablet/phone, fire rawbt:base64,... SYNCHRONOUSLY (before any await!)
    // so Chrome / HyperOS never blocks the user gesture or opens the "Select Printer" dialog.
    if (isAndroidDevice() && options?.allowRawBtDeepLink) {
      const triggered = triggerRawBtDeepLink(escPosBytes);
      if (triggered) {
        return {
          success: true,
          method: 'rawbt_link',
          printerIp,
          message: 'KOT sent directly to RawBT.',
        };
      }
    }

    // 1B. Background auto-print fallback via RawBT WebSocket (when no user tap)
    const wsOk = await sendBytesToRawBtWebSocket(escPosBytes);
    if (wsOk) {
      return {
        success: true,
        method: 'rawbt_ws',
        printerIp,
        message: 'KOT printed on TVS RP 3230 via Tablet/Mobile RawBT.',
      };
    }

    return {
      success: false,
      // On Android in tablet_mobile mode, avoid popping up the Android "Select Printer" dialog
      fallbackToBrowser: !isAndroidDevice(),
      message: 'RawBT WebSocket not active on this device.',
    };
  }

  // 2. Desktop / Windows PC Bridge Mode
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
      }),
      signal: controller.signal,
    });
    clearTimeout(timeout);

    const data = await res.json().catch(() => ({}));
    if (res.ok && data.success) {
      return {
        success: true,
        method: 'pc_bridge',
        message: data.message || 'KOT printed on TVS RP 3230 printer.',
        printerIp: data.printerIp,
      };
    }
    return {
      success: false,
      fallbackToBrowser: true,
      message: data.error || data.message || 'Printer bridge returned error.',
    };
  } catch (error: any) {
    return {
      success: false,
      fallbackToBrowser: true,
      message:
        error.name === 'AbortError'
          ? 'Printer response timed out.'
          : 'Wi-Fi Print Bridge not reachable.',
    };
  }
}
