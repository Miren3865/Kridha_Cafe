/**
 * TVS RP 3200 LITE Dual LAN / Windows Printer Bridge (BILL + KITCHEN + RJ11)
 *
 * Routes:
 *   - Customer Bills  -> "BILL" printer (plus optional RJ11 cash drawer pulse)
 *   - Kitchen KOTs    -> "KITCHEN" printer (items & qty, no prices)
 *
 * Resolution order for each target printer:
 *   1. Explicit LAN IP (e.g. 192.168.1.101:9100) -> Direct RAW TCP ESC/POS socket
 *   2. Windows Printer Name ("BILL" / "KITCHEN")  -> Auto-resolves TCP/IP host from Windows Printer Port;
 *      if the port is WSD/USB/non-TCP, sends RAW ESC/POS bytes straight to the Windows Print Spooler (winspool.drv).
 */

const http = require('http');
const net = require('net');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFile } = require('child_process');

const CONFIG_FILE = path.join(__dirname, 'printer-config.json');
let config = {
  billPrinterName: process.env.BILL_PRINTER_NAME || 'BILL',
  billPrinterIp: process.env.BILL_PRINTER_IP || '',
  billPrinterPort: parseInt(process.env.BILL_PRINTER_PORT || '9100', 10),
  kitchenPrinterName: process.env.KITCHEN_PRINTER_NAME || 'KITCHEN',
  kitchenPrinterIp: process.env.KITCHEN_PRINTER_IP || process.env.PRINTER_IP || '',
  kitchenPrinterPort: parseInt(process.env.KITCHEN_PRINTER_PORT || process.env.PRINTER_PORT || '9100', 10),
  serverPort: parseInt(process.env.PORT || '8080', 10),
  autoCut: true,
  openDrawerOnCash: false,
};

if (fs.existsSync(CONFIG_FILE)) {
  try {
    const raw = fs.readFileSync(CONFIG_FILE, 'utf8');
    config = { ...config, ...JSON.parse(raw) };
  } catch {
    console.warn('[Config] Failed to parse printer-config.json, using defaults.');
  }
}

function saveConfig() {
  try {
    fs.writeFileSync(CONFIG_FILE, JSON.stringify(config, null, 2), 'utf8');
  } catch (err) {
    console.error('[Config] Failed to save printer-config.json:', err.message);
  }
}

const CMD = {
  INIT: Buffer.from([0x1b, 0x40]),                        // ESC @
  ALIGN_LEFT: Buffer.from([0x1b, 0x61, 0x00]),            // ESC a 0
  ALIGN_CENTER: Buffer.from([0x1b, 0x61, 0x01]),          // ESC a 1
  ALIGN_RIGHT: Buffer.from([0x1b, 0x61, 0x02]),           // ESC a 2
  TEXT_NORMAL: Buffer.from([0x1d, 0x21, 0x00]),           // GS ! 0x00
  TEXT_DOUBLE_HEIGHT: Buffer.from([0x1d, 0x21, 0x01]),    // GS ! 0x01
  TEXT_BOLD_ON: Buffer.from([0x1b, 0x45, 0x01]),          // ESC E 1
  TEXT_BOLD_OFF: Buffer.from([0x1b, 0x45, 0x00]),         // ESC E 0
  TEXT_DOUBLE: Buffer.from([0x1d, 0x21, 0x11]),           // GS ! 0x11
  INVERT_ON: Buffer.from([0x1d, 0x42, 0x01]),             // GS B 1
  INVERT_OFF: Buffer.from([0x1d, 0x42, 0x00]),            // GS B 0
  FEED_LINES: (n) => Buffer.from([0x1b, 0x64, n]),        // ESC d n
  FULL_CUT: Buffer.from([0x1d, 0x56, 0x00]),              // GS V 0
  OPEN_DRAWER_RJ11: Buffer.from([0x1b, 0x70, 0x00, 0x19, 0xfa]), // ESC p 0 25 250
};

const LINE_WIDTH = 48; // 80mm thermal paper (Font A 12x24)

function sanitizeAscii(text) {
  return String(text || '')
    .replace(/₹/g, 'Rs.')
    .replace(/[^\x20-\x7E\n]/g, ' ');
}

function makeDivider(char = '-') {
  return char.repeat(LINE_WIDTH) + '\n';
}

function padLine(left, right, width = LINE_WIDTH) {
  const leftStr = sanitizeAscii(left);
  const rightStr = sanitizeAscii(right);
  const spaceCount = Math.max(1, width - leftStr.length - rightStr.length);
  return leftStr + ' '.repeat(spaceCount) + rightStr + '\n';
}

function formatBillRow(name, qty, rate, amt) {
  const qtyStr = String(qty).padStart(3, ' ');
  const rateStr = String(rate).padStart(6, ' ');
  const amtStr = String(amt).padStart(7, ' ');
  const rightCols = `${qtyStr} ${rateStr} ${amtStr}`; // 18 chars
  const maxNameLen = LINE_WIDTH - rightCols.length - 1; // 29 chars
  const cleanName = sanitizeAscii(name);
  if (cleanName.length <= maxNameLen) {
    return cleanName.padEnd(maxNameLen + 1, ' ') + rightCols + '\n';
  }
  const first = cleanName.slice(0, maxNameLen);
  const rest = cleanName.slice(maxNameLen);
  return first.padEnd(maxNameLen + 1, ' ') + rightCols + '\n' + rest + '\n';
}

/**
 * Builds raw ESC/POS binary KOT slip for KITCHEN printer (no prices).
 */
function buildKotEscPos(data) {
  const brandName = (data.brand === 'KUNAFA' ? 'KUNAFA DESSERTS' : 'JB PAVILION & CAFE').toUpperCase();
  const tableName = (data.tableName || 'Takeaway').toUpperCase();
  const customerName = (data.customerName || 'Guest').trim();
  const dateStr = data.date || new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
  const timeStr = data.time || new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true });
  const notes = (data.notes || '').trim();

  const buffers = [];
  const append = (buf) => buffers.push(Buffer.isBuffer(buf) ? buf : Buffer.from(sanitizeAscii(buf), 'utf8'));

  append(CMD.INIT);
  append(CMD.ALIGN_CENTER);
  append(CMD.TEXT_DOUBLE);
  append(CMD.TEXT_BOLD_ON);
  append(`${brandName}\n`);
  append(CMD.TEXT_NORMAL);
  append(CMD.TEXT_BOLD_OFF);

  append(CMD.INVERT_ON);
  append(CMD.TEXT_BOLD_ON);
  append('  KITCHEN ORDER TICKET (KOT)  \n');
  append(CMD.INVERT_OFF);
  append(CMD.TEXT_BOLD_OFF);

  append(CMD.ALIGN_LEFT);
  append(makeDivider('='));

  append(CMD.ALIGN_CENTER);
  append(CMD.TEXT_DOUBLE);
  append(CMD.TEXT_BOLD_ON);
  append(`${tableName}\n`);
  append(CMD.TEXT_NORMAL);
  append(CMD.TEXT_BOLD_OFF);

  append(CMD.ALIGN_LEFT);
  append(padLine(`Date: ${dateStr}`, `Time: ${timeStr}`));
  append(`Name: ${customerName}\n`);
  if (data.orderNumber) {
    append(`Order: ${data.orderNumber}\n`);
  }
  append(makeDivider('-'));

  append(CMD.TEXT_BOLD_ON);
  append(padLine('ITEM', 'QTY'));
  append(CMD.TEXT_BOLD_OFF);
  append(makeDivider('-'));

  let totalQty = 0;
  (data.items || []).forEach((item) => {
    const qty = item.quantity || 1;
    totalQty += qty;
    const name = item.name || 'Item';
    append(CMD.TEXT_DOUBLE_HEIGHT);
    append(CMD.TEXT_BOLD_ON);
    append(padLine(name, `x ${qty}`));
    append(CMD.TEXT_NORMAL);
    append(CMD.TEXT_BOLD_OFF);
    if (item.notes) {
      append(`  * Note: ${item.notes}\n`);
    }
  });

  append(makeDivider('-'));
  append(CMD.TEXT_BOLD_ON);
  append(padLine(`Total Items: ${(data.items || []).length}`, `Total Qty: ${totalQty}`));
  append(CMD.TEXT_BOLD_OFF);
  append(makeDivider('='));

  if (notes) {
    append(CMD.TEXT_BOLD_ON);
    append('*** SPECIAL INSTRUCTIONS ***\n');
    append(CMD.TEXT_DOUBLE_HEIGHT);
    append(`${notes}\n`);
    append(CMD.TEXT_NORMAL);
    append(CMD.TEXT_BOLD_OFF);
    append(makeDivider('-'));
  }

  append(CMD.ALIGN_CENTER);
  append(CMD.TEXT_BOLD_ON);
  append('*** KITCHEN COPY ***\n');
  append(CMD.TEXT_BOLD_OFF);
  append(`Printed: ${dateStr} ${timeStr}\n`);

  append(CMD.FEED_LINES(3));
  if (config.autoCut) {
    append(CMD.FULL_CUT);
  }

  return Buffer.concat(buffers);
}

/**
 * Builds raw ESC/POS binary Customer Bill receipt for BILL printer.
 */
function buildBillEscPos(data, options = {}) {
  const cafeTitle = (data.cafeName || (data.brand === 'KUNAFA' ? 'KUNAFA DESSERTS' : 'JB PAVILION & CAFE')).toUpperCase();
  const tableName = (data.tableName || 'Takeaway').toUpperCase();
  const customerName = (data.customerName || 'Guest').trim();
  const dateStr = data.date || new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
  const timeStr = data.time || new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true });
  const paymentStr = String(data.paymentMethod || 'CASH').toUpperCase();
  const orderNumStr = data.orderNumber ? String(data.orderNumber) : '';

  const buffers = [];
  const append = (buf) => buffers.push(Buffer.isBuffer(buf) ? buf : Buffer.from(sanitizeAscii(buf), 'utf8'));

  append(CMD.INIT);
  append(CMD.ALIGN_CENTER);
  append(CMD.TEXT_DOUBLE);
  append(CMD.TEXT_BOLD_ON);
  append(`${cafeTitle}\n`);
  append(CMD.TEXT_NORMAL);
  append(CMD.TEXT_BOLD_OFF);
  append('CUSTOMER BILL / RECEIPT\n');
  append(makeDivider('='));

  append(CMD.ALIGN_LEFT);
  append(padLine(`Table: ${tableName}`, orderNumStr ? `Bill: ${orderNumStr}` : ''));
  append(padLine(`Date: ${dateStr}`, `Time: ${timeStr}`));
  append(padLine(`Cust: ${customerName}`, `Pay: ${paymentStr}`));
  append(makeDivider('-'));

  append(CMD.TEXT_BOLD_ON);
  append(formatBillRow('ITEM', 'QTY', 'RATE', 'AMT'));
  append(CMD.TEXT_BOLD_OFF);
  append(makeDivider('-'));

  let computedSubtotal = 0;
  let totalQty = 0;
  (data.items || []).forEach((item) => {
    const qty = item.quantity || 1;
    const rate = Number(item.price || 0);
    const amt = qty * rate;
    computedSubtotal += amt;
    totalQty += qty;
    append(formatBillRow(item.name || 'Item', qty, rate, amt));
  });

  const subtotal = data.subtotal ?? computedSubtotal;
  const tax = data.tax ?? 0;
  const total = data.total ?? subtotal + tax;

  append(makeDivider('-'));
  append(padLine(`Items: ${(data.items || []).length} (Qty: ${totalQty})`, `Subtotal: Rs.${subtotal}`));
  if (tax > 0) {
    append(padLine('Tax', `Rs.${tax}`));
  }
  append(makeDivider('='));

  append(CMD.TEXT_DOUBLE);
  append(CMD.TEXT_BOLD_ON);
  append(padLine('TOTAL', `Rs.${total}`, Math.floor(LINE_WIDTH / 2)));
  append(CMD.TEXT_NORMAL);
  append(CMD.TEXT_BOLD_OFF);
  append(makeDivider('='));

  if (data.taxConfig) {
    append(CMD.ALIGN_CENTER);
    append(`${data.taxConfig}\n`);
  }

  append(CMD.ALIGN_CENTER);
  append(CMD.TEXT_BOLD_ON);
  append('THANK YOU! VISIT AGAIN\n');
  append(CMD.TEXT_BOLD_OFF);
  append(`Printed: ${dateStr} ${timeStr}\n`);

  append(CMD.FEED_LINES(3));
  if (config.autoCut) {
    append(CMD.FULL_CUT);
  }
  if (options.openCashDrawer) {
    append(CMD.OPEN_DRAWER_RJ11);
  }

  return Buffer.concat(buffers);
}

/**
 * Builds a LAN/Windows test slip for either BILL or KITCHEN printer.
 */
function buildTestEscPos(role, targetLabel, port) {
  const isBill = role === 'bill';
  const buffers = [];
  const append = (buf) => buffers.push(Buffer.isBuffer(buf) ? buf : Buffer.from(sanitizeAscii(buf), 'utf8'));

  append(CMD.INIT);
  append(CMD.ALIGN_CENTER);
  append(CMD.TEXT_DOUBLE);
  append(CMD.TEXT_BOLD_ON);
  append('TVS RP 3200 LITE\n');
  append(CMD.TEXT_NORMAL);
  append(CMD.TEXT_BOLD_OFF);
  append(`${isBill ? 'BILL PRINTER' : 'KITCHEN KOT PRINTER'} TEST\n`);
  append(makeDivider('='));

  append(CMD.ALIGN_LEFT);
  append(CMD.TEXT_BOLD_ON);
  append('CONNECTION TEST: SUCCESSFUL!\n');
  append(CMD.TEXT_BOLD_OFF);
  append(`Role          : ${isBill ? 'Customer Bill (BILL)' : 'Kitchen KOT (KITCHEN)'}\n`);
  append(`Target        : ${targetLabel}\n`);
  append(`TCP Port      : ${port}\n`);
  append(`Tested At     : ${new Date().toLocaleString('en-IN')}\n`);
  append(makeDivider('-'));

  append(CMD.ALIGN_CENTER);
  append('Kridha Cafe Counter PC POS Ready\n');

  append(CMD.FEED_LINES(3));
  if (config.autoCut) {
    append(CMD.FULL_CUT);
  }

  return Buffer.concat(buffers);
}

// Cache resolved Windows Printer Name -> { ip, port, isTcp }
const windowsPrinterCache = new Map();

function listWindowsPrinters() {
  return new Promise((resolve) => {
    if (process.platform !== 'win32') {
      resolve([]);
      return;
    }

    const psScript = `
      $ports = @{}
      Get-PrinterPort -ErrorAction SilentlyContinue | ForEach-Object {
        $ports[$_.Name] = $_
      }
      $list = Get-Printer -ErrorAction SilentlyContinue | ForEach-Object {
        $p = $ports[$_.PortName]
        [PSCustomObject]@{
          name = $_.Name
          portName = $_.PortName
          driverName = $_.DriverName
          ip = if ($p -and $p.PrinterHostAddress) { $p.PrinterHostAddress } else { '' }
          port = if ($p -and $p.PortNumber) { [int]$p.PortNumber } else { 9100 }
        }
      }
      $list | ConvertTo-Json -Compress
    `;

    execFile('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', psScript], { timeout: 8000 }, (err, stdout) => {
      if (err || !stdout || !stdout.trim()) {
        resolve([]);
        return;
      }
      try {
        const parsed = JSON.parse(stdout.trim());
        const arr = Array.isArray(parsed) ? parsed : [parsed];
        arr.forEach((item) => {
          if (item && item.name) {
            windowsPrinterCache.set(item.name.toLowerCase(), {
              name: item.name,
              ip: item.ip || '',
              port: item.port || 9100,
            });
          }
        });
        resolve(arr);
      } catch {
        resolve([]);
      }
    });
  });
}

function sendViaTcpSocket(rawBuffer, ip, port) {
  return new Promise((resolve, reject) => {
    console.log(`[Printer] Sending ${rawBuffer.length} bytes via TCP to ${ip}:${port}...`);
    const socket = new net.Socket();
    socket.setTimeout(6000);

    socket.connect(port, ip, () => {
      socket.write(rawBuffer, () => {
        socket.end();
        resolve({ success: true, target: `${ip}:${port}`, method: 'tcp_9100' });
      });
    });

    socket.on('timeout', () => {
      socket.destroy();
      reject(new Error(`Connection to TVS RP 3200 LITE at ${ip}:${port} timed out.`));
    });

    socket.on('error', (err) => {
      reject(new Error(`TVS RP 3200 LITE TCP error (${ip}:${port}): ${err.message}`));
    });
  });
}

function sendRawBytesToWindowsSpooler(rawBuffer, printerName) {
  return new Promise((resolve, reject) => {
    if (process.platform !== 'win32') {
      reject(new Error('Windows raw spooler printing is only supported on Windows.'));
      return;
    }

    const tmpFile = path.join(os.tmpdir(), `kridha_raw_${Date.now()}_${Math.random().toString(36).slice(2)}.bin`);
    fs.writeFileSync(tmpFile, rawBuffer);

    const safeName = String(printerName).replace(/'/g, "''");
    const safeFile = tmpFile.replace(/'/g, "''");

    const psScript = `
      Add-Type -TypeDefinition @"
      using System;
      using System.Runtime.InteropServices;
      public class RawPrinterHelper {
        [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Ansi)]
        public class DOCINFOA {
          [MarshalAs(UnmanagedType.LPStr)] public string pDocName;
          [MarshalAs(UnmanagedType.LPStr)] public string pOutputFile;
          [MarshalAs(UnmanagedType.LPStr)] public string pDataType;
        }
        [DllImport("winspool.Drv", EntryPoint = "OpenPrinterA", SetLastError = true, CharSet = CharSet.Ansi)]
        public static extern bool OpenPrinter(string szPrinter, out IntPtr hPrinter, IntPtr pd);
        [DllImport("winspool.Drv", EntryPoint = "ClosePrinter", SetLastError = true)]
        public static extern bool ClosePrinter(IntPtr hPrinter);
        [DllImport("winspool.Drv", EntryPoint = "StartDocPrinterA", SetLastError = true, CharSet = CharSet.Ansi)]
        public static extern bool StartDocPrinter(IntPtr hPrinter, int level, [In, MarshalAs(UnmanagedType.LPStruct)] DOCINFOA di);
        [DllImport("winspool.Drv", EntryPoint = "EndDocPrinter", SetLastError = true)]
        public static extern bool EndDocPrinter(IntPtr hPrinter);
        [DllImport("winspool.Drv", EntryPoint = "StartPagePrinter", SetLastError = true)]
        public static extern bool StartPagePrinter(IntPtr hPrinter);
        [DllImport("winspool.Drv", EntryPoint = "EndPagePrinter", SetLastError = true)]
        public static extern bool EndPagePrinter(IntPtr hPrinter);
        [DllImport("winspool.Drv", EntryPoint = "WritePrinter", SetLastError = true)]
        public static extern bool WritePrinter(IntPtr hPrinter, IntPtr pBytes, int dwCount, out int dwWritten);

        public static void SendBytes(string printerName, byte[] bytes) {
          IntPtr hPrinter = IntPtr.Zero;
          DOCINFOA di = new DOCINFOA();
          di.pDocName = "Kridha Cafe POS";
          di.pDataType = "RAW";
          if (!OpenPrinter(printerName, out hPrinter, IntPtr.Zero)) {
            throw new Exception("OpenPrinter failed for " + printerName + " (Win32 Error " + Marshal.GetLastWin32Error() + ")");
          }
          try {
            if (!StartDocPrinter(hPrinter, 1, di)) throw new Exception("StartDocPrinter failed");
            if (!StartPagePrinter(hPrinter)) throw new Exception("StartPagePrinter failed");
            IntPtr pUnmanagedBytes = Marshal.AllocCoTaskMem(bytes.Length);
            try {
              Marshal.Copy(bytes, 0, pUnmanagedBytes, bytes.Length);
              int written = 0;
              if (!WritePrinter(hPrinter, pUnmanagedBytes, bytes.Length, out written)) {
                throw new Exception("WritePrinter failed");
              }
            } finally {
              Marshal.FreeCoTaskMem(pUnmanagedBytes);
              EndPagePrinter(hPrinter);
            }
            EndDocPrinter(hPrinter);
          } finally {
            ClosePrinter(hPrinter);
          }
        }
      }
"@
      $bytes = [System.IO.File]::ReadAllBytes('${safeFile}')
      [RawPrinterHelper]::SendBytes('${safeName}', $bytes)
    `;

    execFile('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', psScript], { timeout: 10000 }, (err, stdout, stderr) => {
      try { fs.unlinkSync(tmpFile); } catch {}
      if (err) {
        reject(new Error((stderr || err.message || 'Windows spooler print failed').trim()));
        return;
      }
      resolve({ success: true, target: printerName, method: 'windows_spooler_raw' });
    });
  });
}

async function resolveTargetForRole(role, overrideIp, overridePort, overrideName) {
  const isBill = role === 'bill';
  const name = (overrideName || (isBill ? config.billPrinterName : config.kitchenPrinterName) || (isBill ? 'BILL' : 'KITCHEN')).trim();
  const explicitIp = (overrideIp || (isBill ? config.billPrinterIp : config.kitchenPrinterIp) || '').trim();
  const port = Number(overridePort || (isBill ? config.billPrinterPort : config.kitchenPrinterPort) || 9100);

  if (explicitIp) {
    return { ip: explicitIp, port, name };
  }

  let cached = windowsPrinterCache.get(name.toLowerCase());
  if (!cached) {
    await listWindowsPrinters();
    cached = windowsPrinterCache.get(name.toLowerCase());
  }

  if (cached && cached.ip) {
    return { ip: cached.ip, port: cached.port || port, name: cached.name };
  }

  return { ip: '', port, name: cached?.name || name };
}

async function sendToRolePrinter(rawBuffer, role, overrideIp, overridePort, overrideName) {
  const target = await resolveTargetForRole(role, overrideIp, overridePort, overrideName);
  if (target.ip) {
    return await sendViaTcpSocket(rawBuffer, target.ip, target.port);
  }
  console.log(`[Printer] No static IP found for "${target.name}", sending RAW ESC/POS via Windows Spooler...`);
  return await sendRawBytesToWindowsSpooler(rawBuffer, target.name);
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', (chunk) => { body += chunk; });
    req.on('end', () => {
      try {
        resolve(body ? JSON.parse(body) : {});
      } catch (err) {
        reject(err);
      }
    });
  });
}

const server = http.createServer(async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  res.setHeader('Access-Control-Allow-Private-Network', 'true');

  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  if (req.method === 'GET' && req.url === '/health') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({
      status: 'online',
      model: 'TVS RP 3200 LITE',
      billPrinterName: config.billPrinterName,
      billPrinterIp: config.billPrinterIp,
      kitchenPrinterName: config.kitchenPrinterName,
      kitchenPrinterIp: config.kitchenPrinterIp,
      serverPort: config.serverPort,
    }));
    return;
  }

  if (req.method === 'GET' && req.url === '/printers') {
    const printers = await listWindowsPrinters();
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({
      success: true,
      printers,
    }));
    return;
  }

  if (req.method === 'POST' && req.url === '/test-print') {
    try {
      const payload = await readJsonBody(req);
      const role = payload.role === 'bill' ? 'bill' : 'kitchen';
      const target = await resolveTargetForRole(role, payload.printerIp, payload.printerPort, payload.printerName);
      const label = target.ip ? `${target.name} (${target.ip})` : target.name;
      const testBuf = buildTestEscPos(role, label, target.port);
      const result = await sendToRolePrinter(testBuf, role, payload.printerIp, payload.printerPort, payload.printerName);

      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({
        success: true,
        message: `Test print successful on ${role.toUpperCase()} printer (${result.target})`,
        printerIp: target.ip || undefined,
      }));
    } catch (err) {
      res.writeHead(500, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ success: false, error: err.message }));
    }
    return;
  }

  if (req.method === 'POST' && req.url === '/open-drawer') {
    try {
      const payload = await readJsonBody(req);
      const result = await sendToRolePrinter(
        CMD.OPEN_DRAWER_RJ11,
        'bill',
        payload.printerIp,
        payload.printerPort,
        payload.printerName
      );
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({
        success: true,
        message: `RJ11 Cash Drawer opened via BILL printer (${result.target})`,
      }));
    } catch (err) {
      res.writeHead(500, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ success: false, error: err.message }));
    }
    return;
  }

  if (req.method === 'POST' && req.url === '/print-kot') {
    try {
      const payload = await readJsonBody(req);
      const kotData = payload.kotData || payload;
      const rawBuf = buildKotEscPos(kotData);
      const result = await sendToRolePrinter(
        rawBuf,
        'kitchen',
        payload.printerIp,
        payload.printerPort,
        payload.printerName
      );
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({
        success: true,
        message: `KOT printed on KITCHEN printer (${result.target})`,
      }));
    } catch (err) {
      res.writeHead(500, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ success: false, error: err.message }));
    }
    return;
  }

  if (req.method === 'POST' && req.url === '/print-bill') {
    try {
      const payload = await readJsonBody(req);
      const billData = payload.billData || payload;
      const shouldOpenDrawer = Boolean(payload.openCashDrawer ?? config.openDrawerOnCash);
      const rawBuf = buildBillEscPos(billData, { openCashDrawer: shouldOpenDrawer });
      const result = await sendToRolePrinter(
        rawBuf,
        'bill',
        payload.printerIp,
        payload.printerPort,
        payload.printerName
      );
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({
        success: true,
        message: `Customer Bill printed on BILL printer (${result.target})`,
      }));
    } catch (err) {
      res.writeHead(500, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ success: false, error: err.message }));
    }
    return;
  }

  if (req.method === 'POST' && req.url === '/config') {
    try {
      const payload = await readJsonBody(req);
      if (typeof payload.billPrinterName === 'string') config.billPrinterName = payload.billPrinterName;
      if (typeof payload.billPrinterIp === 'string') config.billPrinterIp = payload.billPrinterIp;
      if (payload.billPrinterPort) config.billPrinterPort = parseInt(payload.billPrinterPort, 10);
      if (typeof payload.kitchenPrinterName === 'string') config.kitchenPrinterName = payload.kitchenPrinterName;
      if (typeof payload.kitchenPrinterIp === 'string') config.kitchenPrinterIp = payload.kitchenPrinterIp;
      if (payload.kitchenPrinterPort) config.kitchenPrinterPort = parseInt(payload.kitchenPrinterPort, 10);
      if (typeof payload.autoCut === 'boolean') config.autoCut = payload.autoCut;
      if (typeof payload.openDrawerOnCash === 'boolean') config.openDrawerOnCash = payload.openDrawerOnCash;
      saveConfig();

      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ success: true, config }));
    } catch (err) {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ success: false, error: err.message }));
    }
    return;
  }

  res.writeHead(404, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify({ error: 'Endpoint not found' }));
});

server.listen(config.serverPort, async () => {
  console.log('===============================================================');
  console.log('  TVS RP 3200 LITE Dual Printer Bridge (BILL + KITCHEN)');
  console.log('===============================================================');
  console.log(`[Bridge Server] Running on http://localhost:${config.serverPort}`);
  const detected = await listWindowsPrinters();
  console.log(`[Windows Printers Detected] ${detected.map((p) => `${p.name}${p.ip ? ` (${p.ip}:${p.port})` : ''}`).join(', ') || 'None'}`);
  console.log(`[BILL Printer]    Name="${config.billPrinterName}" ${config.billPrinterIp ? `IP=${config.billPrinterIp}:${config.billPrinterPort}` : '(Auto from Windows)'}`);
  console.log(`[KITCHEN Printer] Name="${config.kitchenPrinterName}" ${config.kitchenPrinterIp ? `IP=${config.kitchenPrinterIp}:${config.kitchenPrinterPort}` : '(Auto from Windows)'}`);
  console.log('Endpoints:');
  console.log(`  - Printers     : GET  http://localhost:${config.serverPort}/printers`);
  console.log(`  - Print BILL   : POST http://localhost:${config.serverPort}/print-bill`);
  console.log(`  - Print KOT    : POST http://localhost:${config.serverPort}/print-kot`);
  console.log(`  - Test Print   : POST http://localhost:${config.serverPort}/test-print`);
  console.log(`  - Open Drawer  : POST http://localhost:${config.serverPort}/open-drawer`);
  console.log('===============================================================\n');
});
