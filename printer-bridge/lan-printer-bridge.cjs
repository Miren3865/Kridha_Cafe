/**
 * TVS RP 3200 LITE (Ethernet / LAN RJ45 + RJ11 Cash Drawer) Printer Bridge
 *
 * Communicates directly with TVS RP 3200 LITE 3" (80mm) Thermal Printer
 * over local Ethernet / LAN (RJ45, RAW TCP Port 9100).
 * Runs a local HTTP endpoint on port 8080 for the Counter PC POS web app
 * (https://kridha-cafe.vercel.app/ & localhost) to trigger silent printing
 * and RJ11 cash drawer kick-out.
 *
 * Note: If your TVS RP 3200 LITE is connected via USB only, you do NOT need
 * this bridge — use launch-pos-silent-print.bat with Chrome --kiosk-printing.
 */

const http = require('http');
const net = require('net');
const fs = require('fs');
const path = require('path');

const CONFIG_FILE = path.join(__dirname, 'printer-config.json');
let config = {
  printerIp: process.env.PRINTER_IP || '192.168.1.100',
  printerPort: parseInt(process.env.PRINTER_PORT || '9100', 10),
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
  INIT: Buffer.from([0x1b, 0x40]),                        // ESC @ (Initialize printer)
  ALIGN_LEFT: Buffer.from([0x1b, 0x61, 0x00]),            // ESC a 0
  ALIGN_CENTER: Buffer.from([0x1b, 0x61, 0x01]),          // ESC a 1
  TEXT_NORMAL: Buffer.from([0x1d, 0x21, 0x00]),           // GS ! 0x00
  TEXT_BOLD_ON: Buffer.from([0x1b, 0x45, 0x01]),          // ESC E 1
  TEXT_BOLD_OFF: Buffer.from([0x1b, 0x45, 0x00]),         // ESC E 0
  TEXT_DOUBLE: Buffer.from([0x1d, 0x21, 0x11]),           // GS ! 0x11
  INVERT_ON: Buffer.from([0x1d, 0x42, 0x01]),             // GS B 1
  INVERT_OFF: Buffer.from([0x1d, 0x42, 0x00]),            // GS B 0
  FEED_LINES: (n) => Buffer.from([0x1b, 0x64, n]),        // ESC d n
  FULL_CUT: Buffer.from([0x1d, 0x56, 0x00]),              // GS V 0
  OPEN_DRAWER_RJ11: Buffer.from([0x1b, 0x70, 0x00, 0x19, 0xfa]), // ESC p 0 25 250 (RJ11 Cash Drawer Kick)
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

/**
 * Builds raw ESC/POS binary data for TVS RP 3200 LITE thermal printer.
 */
function buildKotEscPos(data, options = {}) {
  const brandName = (data.brand === 'KUNAFA' ? 'KUNAFA DESSERTS' : 'JB PAVILION & CAFE').toUpperCase();
  const tableName = (data.tableName || 'Takeaway').toUpperCase();
  const customerName = (data.customerName || 'Guest').trim();
  const dateStr = data.date || new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
  const timeStr = data.time || new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true });
  const notes = (data.notes || '').trim();

  const buffers = [];
  const append = (buf) => buffers.push(Buffer.isBuffer(buf) ? buf : Buffer.from(sanitizeAscii(buf), 'utf8'));

  append(CMD.INIT);

  // Brand Title
  append(CMD.ALIGN_CENTER);
  append(CMD.TEXT_DOUBLE);
  append(CMD.TEXT_BOLD_ON);
  append(`${brandName}\n`);
  append(CMD.TEXT_NORMAL);
  append(CMD.TEXT_BOLD_OFF);

  // KOT Badge
  append(CMD.INVERT_ON);
  append(CMD.TEXT_BOLD_ON);
  append('  KITCHEN ORDER TICKET (KOT)  \n');
  append(CMD.INVERT_OFF);
  append(CMD.TEXT_BOLD_OFF);

  append(CMD.ALIGN_LEFT);
  append(makeDivider('='));

  // Table Name
  append(CMD.ALIGN_CENTER);
  append(CMD.TEXT_DOUBLE);
  append(CMD.TEXT_BOLD_ON);
  append(`${tableName}\n`);
  append(CMD.TEXT_NORMAL);
  append(CMD.TEXT_BOLD_OFF);

  // Meta details
  append(CMD.ALIGN_LEFT);
  append(padLine(`Date: ${dateStr}`, `Time: ${timeStr}`));
  append(`Name: ${customerName}\n`);
  append(makeDivider('-'));

  // Items Header
  append(CMD.TEXT_BOLD_ON);
  append(padLine('ITEM', 'QTY'));
  append(CMD.TEXT_BOLD_OFF);
  append(makeDivider('-'));

  let totalQty = 0;
  (data.items || []).forEach((item) => {
    const qty = item.quantity || 1;
    totalQty += qty;
    const name = item.name || 'Item';
    append(CMD.TEXT_BOLD_ON);
    append(padLine(name, `x ${qty}`));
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
    append(CMD.TEXT_BOLD_OFF);
    append(`${notes}\n`);
    append(makeDivider('-'));
  }

  append(CMD.ALIGN_CENTER);
  append(CMD.TEXT_BOLD_ON);
  append('*** SEND TO KITCHEN ***\n');
  append(CMD.TEXT_BOLD_OFF);
  append(`Printed: ${dateStr} ${timeStr}\n`);

  append(CMD.FEED_LINES(4));
  if (config.autoCut) {
    append(CMD.FULL_CUT);
  }
  if (options.openCashDrawer) {
    append(CMD.OPEN_DRAWER_RJ11);
  }

  return Buffer.concat(buffers);
}

/**
 * Builds a LAN test print slip for TVS RP 3200 LITE.
 */
function buildTestEscPos(ip, port) {
  const buffers = [];
  const append = (buf) => buffers.push(Buffer.isBuffer(buf) ? buf : Buffer.from(buf, 'utf8'));

  append(CMD.INIT);
  append(CMD.ALIGN_CENTER);
  append(CMD.TEXT_DOUBLE);
  append(CMD.TEXT_BOLD_ON);
  append('TVS RP 3200 LITE\n');
  append(CMD.TEXT_NORMAL);
  append(CMD.TEXT_BOLD_OFF);
  append('3" (80mm) Thermal Receipt Printer\n');
  append(makeDivider('='));

  append(CMD.ALIGN_LEFT);
  append(CMD.TEXT_BOLD_ON);
  append('LAN CONNECTION TEST: SUCCESSFUL!\n');
  append(CMD.TEXT_BOLD_OFF);
  append('Printer Model : TVS RP 3200 LITE\n');
  append('Interface     : Ethernet / LAN (RJ45)\n');
  append(`Printer IP    : ${ip}\n`);
  append(`Printer Port  : ${port}\n`);
  append('Printer Mode  : RAW TCP ESC/POS\n');
  append(`Test Time     : ${new Date().toLocaleString('en-IN')}\n`);
  append(makeDivider('-'));

  append(CMD.ALIGN_CENTER);
  append('Counter PC POS Printing Active\n');

  append(CMD.FEED_LINES(4));
  append(CMD.FULL_CUT);

  return Buffer.concat(buffers);
}

/**
 * Sends raw ESC/POS Buffer directly to printer LAN IP via TCP Socket on Port 9100.
 */
function sendToPrinter(rawBuffer, targetIp, targetPort) {
  return new Promise((resolve, reject) => {
    const ip = targetIp || config.printerIp;
    const port = targetPort || config.printerPort;

    console.log(`[Printer] Connecting to TVS RP 3200 LITE at ${ip}:${port}...`);
    const socket = new net.Socket();
    socket.setTimeout(6000);

    socket.connect(port, ip, () => {
      console.log(`[Printer] Connected! Sending ${rawBuffer.length} bytes...`);
      socket.write(rawBuffer, () => {
        console.log('[Printer] Data sent successfully. Closing socket.');
        socket.end();
        resolve({ success: true, message: `Printed successfully to TVS RP 3200 LITE (${ip}:${port})` });
      });
    });

    socket.on('timeout', () => {
      console.error(`[Printer] Connection timed out (${ip}:${port})`);
      socket.destroy();
      reject(new Error(`Connection to TVS RP 3200 LITE at ${ip}:${port} timed out. Check printer power and Ethernet cable.`));
    });

    socket.on('error', (err) => {
      console.error(`[Printer] Socket error: ${err.message}`);
      reject(new Error(`TVS RP 3200 LITE error (${ip}:${port}): ${err.message}`));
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
      interface: 'Ethernet / LAN (RJ45)',
      printerIp: config.printerIp,
      printerPort: config.printerPort,
      serverPort: config.serverPort,
    }));
    return;
  }

  if (req.method === 'POST' && req.url === '/test-print') {
    let body = '';
    req.on('data', (chunk) => { body += chunk; });
    req.on('end', async () => {
      try {
        const payload = body ? JSON.parse(body) : {};
        const targetIp = payload.printerIp || config.printerIp;
        const targetPort = payload.printerPort || config.printerPort;

        if (payload.printerIp && payload.printerIp !== config.printerIp) {
          config.printerIp = payload.printerIp;
          saveConfig();
        }

        const testBuf = buildTestEscPos(targetIp, targetPort);
        await sendToPrinter(testBuf, targetIp, targetPort);

        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({
          success: true,
          message: `Test print successful on TVS RP 3200 LITE (${targetIp}:${targetPort})`,
          printerIp: targetIp,
        }));
      } catch (err) {
        res.writeHead(500, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: false, error: err.message }));
      }
    });
    return;
  }

  if (req.method === 'POST' && req.url === '/open-drawer') {
    let body = '';
    req.on('data', (chunk) => { body += chunk; });
    req.on('end', async () => {
      try {
        const payload = body ? JSON.parse(body) : {};
        const targetIp = payload.printerIp || config.printerIp;
        const targetPort = payload.printerPort || config.printerPort;

        await sendToPrinter(CMD.OPEN_DRAWER_RJ11, targetIp, targetPort);

        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({
          success: true,
          message: `RJ11 Cash Drawer opened via TVS RP 3200 LITE (${targetIp})`,
          printerIp: targetIp,
        }));
      } catch (err) {
        res.writeHead(500, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: false, error: err.message }));
      }
    });
    return;
  }

  if (req.method === 'POST' && req.url === '/print-kot') {
    let body = '';
    req.on('data', (chunk) => { body += chunk; });
    req.on('end', async () => {
      try {
        const payload = JSON.parse(body);
        const kotData = payload.kotData || payload;
        const targetIp = payload.printerIp || config.printerIp;
        const targetPort = payload.printerPort || config.printerPort;
        const shouldOpenDrawer = Boolean(payload.openCashDrawer ?? config.openDrawerOnCash);

        if (payload.printerIp && payload.printerIp !== config.printerIp) {
          config.printerIp = payload.printerIp;
          saveConfig();
        }

        const rawBuf = buildKotEscPos(kotData, { openCashDrawer: shouldOpenDrawer });
        await sendToPrinter(rawBuf, targetIp, targetPort);

        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({
          success: true,
          message: `KOT printed on TVS RP 3200 LITE (${targetIp}:${targetPort})`,
          printerIp: targetIp,
        }));
      } catch (err) {
        res.writeHead(500, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: false, error: err.message }));
      }
    });
    return;
  }

  if (req.method === 'POST' && req.url === '/config') {
    let body = '';
    req.on('data', (chunk) => { body += chunk; });
    req.on('end', () => {
      try {
        const payload = JSON.parse(body);
        if (payload.printerIp) config.printerIp = payload.printerIp;
        if (payload.printerPort) config.printerPort = parseInt(payload.printerPort, 10);
        if (typeof payload.autoCut === 'boolean') config.autoCut = payload.autoCut;
        if (typeof payload.openDrawerOnCash === 'boolean') config.openDrawerOnCash = payload.openDrawerOnCash;
        saveConfig();

        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: true, config }));
      } catch (err) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: false, error: err.message }));
      }
    });
    return;
  }

  res.writeHead(404, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify({ error: 'Endpoint not found' }));
});

server.listen(config.serverPort, () => {
  console.log('===============================================================');
  console.log('  TVS RP 3200 LITE LAN / RJ11 Printer Bridge - Kridha Cafe POS');
  console.log('===============================================================');
  console.log(`[Bridge Server] Running on http://localhost:${config.serverPort}`);
  console.log(`[Target Printer] TVS RP 3200 LITE @ ${config.printerIp}:${config.printerPort}`);
  console.log('Endpoints:');
  console.log(`  - Health Check : GET  http://localhost:${config.serverPort}/health`);
  console.log(`  - Test Print   : POST http://localhost:${config.serverPort}/test-print`);
  console.log(`  - Print KOT    : POST http://localhost:${config.serverPort}/print-kot`);
  console.log(`  - Open Drawer  : POST http://localhost:${config.serverPort}/open-drawer`);
  console.log('===============================================================');
  console.log('Ready to receive print jobs from Counter PC POS...\n');
});
