import { KotData } from './kotGenerator';

const LINE_WIDTH = 48; // 80mm thermal paper (TVS RP 3230 ABW, Font A 12x24)

const CMD = {
  INIT: [0x1b, 0x40], // ESC @
  ALIGN_LEFT: [0x1b, 0x61, 0x00], // ESC a 0
  ALIGN_CENTER: [0x1b, 0x61, 0x01], // ESC a 1
  ALIGN_RIGHT: [0x1b, 0x61, 0x02], // ESC a 2
  TEXT_NORMAL: [0x1d, 0x21, 0x00], // GS ! 0x00
  TEXT_DOUBLE_HEIGHT: [0x1d, 0x21, 0x01], // GS ! 0x01 (1x width, 2x height)
  TEXT_DOUBLE: [0x1d, 0x21, 0x11], // GS ! 0x11 (2x width + 2x height)
  TEXT_BOLD_ON: [0x1b, 0x45, 0x01], // ESC E 1
  TEXT_BOLD_OFF: [0x1b, 0x45, 0x00], // ESC E 0
  INVERT_ON: [0x1d, 0x42, 0x01], // GS B 1
  INVERT_OFF: [0x1d, 0x42, 0x00], // GS B 0
  FEED_LINES: (n: number) => [0x1b, 0x64, n], // ESC d n
  FULL_CUT: [0x1d, 0x56, 0x00], // GS V 0
  BEEP: [0x1b, 0x42, 0x02, 0x02], // ESC B 2 2
};

function sanitizeAscii(text: string): string {
  return String(text || '')
    .replace(/₹/g, 'Rs.')
    .replace(/[^\x20-\x7E\n]/g, ' ');
}

function makeDivider(char = '-'): string {
  return char.repeat(LINE_WIDTH) + '\n';
}

function padLine(left: string, right: string, width = LINE_WIDTH): string {
  const leftStr = sanitizeAscii(left);
  const rightStr = sanitizeAscii(right);
  const spaceCount = Math.max(1, width - leftStr.length - rightStr.length);
  return leftStr + ' '.repeat(spaceCount) + rightStr + '\n';
}

function formatKotDateSimple(dateStr?: string): string {
  if (!dateStr) {
    return new Date().toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  }
  const isoMatch = dateStr.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (isoMatch) {
    const [, year, month, day] = isoMatch;
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const mIdx = parseInt(month, 10) - 1;
    if (mIdx >= 0 && mIdx < 12) {
      return `${day} ${months[mIdx]} ${year}`;
    }
  }
  return dateStr;
}

class EscPosBuilder {
  private bytes: number[] = [];
  private encoder = new TextEncoder();

  cmd(seq: number[]): this {
    this.bytes.push(...seq);
    return this;
  }

  text(str: string): this {
    const clean = sanitizeAscii(str);
    const encoded = this.encoder.encode(clean);
    for (let i = 0; i < encoded.length; i++) {
      this.bytes.push(encoded[i]);
    }
    return this;
  }

  build(): Uint8Array {
    return new Uint8Array(this.bytes);
  }
}

/**
 * Generates raw 80mm ESC/POS bytes for TVS RP 3230 ABW directly in the browser.
 */
export function buildKotEscPosBytes(data: KotData): Uint8Array {
  const brandName = (data.brand === 'KUNAFA' ? 'KUNAFA DESSERTS' : 'JB PAVILION & CAFE').toUpperCase();
  const tableName = (data.tableName || 'Takeaway').toUpperCase();
  const customerName = (data.customerName || 'Guest').trim();
  const dateStr = formatKotDateSimple(data.date);
  const timeStr =
    data.time ||
    new Date().toLocaleTimeString('en-IN', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    });
  const notes = (data.notes || '').trim();

  const b = new EscPosBuilder();

  b.cmd(CMD.INIT);

  // Brand Title
  b.cmd(CMD.ALIGN_CENTER)
    .cmd(CMD.TEXT_DOUBLE)
    .cmd(CMD.TEXT_BOLD_ON)
    .text(`${brandName}\n`)
    .cmd(CMD.TEXT_NORMAL)
    .cmd(CMD.TEXT_BOLD_OFF);

  // KOT Badge
  b.cmd(CMD.INVERT_ON)
    .cmd(CMD.TEXT_BOLD_ON)
    .text('  KITCHEN ORDER TICKET (KOT)  \n')
    .cmd(CMD.INVERT_OFF)
    .cmd(CMD.TEXT_BOLD_OFF);

  b.cmd(CMD.ALIGN_LEFT).text(makeDivider('='));

  // Table Title
  b.cmd(CMD.ALIGN_CENTER)
    .cmd(CMD.TEXT_DOUBLE)
    .cmd(CMD.TEXT_BOLD_ON)
    .text(`${tableName}\n`)
    .cmd(CMD.TEXT_NORMAL)
    .cmd(CMD.TEXT_BOLD_OFF);

  // Meta Details
  b.cmd(CMD.ALIGN_LEFT)
    .text(padLine(`Date: ${dateStr}`, `Time: ${timeStr}`))
    .text(`Name: ${sanitizeAscii(customerName)}\n`)
    .text(makeDivider('-'));

  // Items Header
  b.cmd(CMD.TEXT_BOLD_ON)
    .text(padLine('ITEM', 'QTY'))
    .cmd(CMD.TEXT_BOLD_OFF)
    .text(makeDivider('-'));

  // Items (2x height + bold for instant readability in kitchen)
  let totalQty = 0;
  (data.items || []).forEach((item) => {
    const qty = item.quantity || 1;
    totalQty += qty;
    const itemName = sanitizeAscii(item.name || 'Item');
    const qtyLabel = `x ${qty}`;
    const maxNameWidth = LINE_WIDTH - qtyLabel.length - 2;

    b.cmd(CMD.TEXT_DOUBLE_HEIGHT).cmd(CMD.TEXT_BOLD_ON);
    if (itemName.length <= maxNameWidth) {
      b.text(padLine(itemName, qtyLabel));
    } else {
      // Wrap long names cleanly while aligning QTY on the first line
      const firstLine = itemName.slice(0, maxNameWidth);
      const rest = itemName.slice(maxNameWidth).trim();
      b.text(padLine(firstLine, qtyLabel));
      if (rest) {
        b.text(`${rest}\n`);
      }
    }
    b.cmd(CMD.TEXT_NORMAL).cmd(CMD.TEXT_BOLD_OFF);

    if (item.notes) {
      b.cmd(CMD.TEXT_BOLD_ON)
        .text(`  * Note: ${sanitizeAscii(item.notes)}\n`)
        .cmd(CMD.TEXT_BOLD_OFF);
    }
  });

  b.text(makeDivider('-'));

  // Summary
  b.cmd(CMD.TEXT_BOLD_ON)
    .text(padLine(`Total Items: ${(data.items || []).length}`, `Total Qty: ${totalQty}`))
    .cmd(CMD.TEXT_BOLD_OFF)
    .text(makeDivider('='));

  // Notes (2x height + bold so kitchen never misses special instructions)
  if (notes) {
    b.cmd(CMD.TEXT_BOLD_ON)
      .text('*** SPECIAL INSTRUCTIONS ***\n')
      .cmd(CMD.TEXT_DOUBLE_HEIGHT)
      .text(`${sanitizeAscii(notes)}\n`)
      .cmd(CMD.TEXT_NORMAL)
      .cmd(CMD.TEXT_BOLD_OFF)
      .text(makeDivider('-'));
  }

  // Footer (compact spacing)
  b.cmd(CMD.ALIGN_CENTER)
    .cmd(CMD.TEXT_BOLD_ON)
    .text('*** SEND TO KITCHEN ***\n')
    .cmd(CMD.TEXT_BOLD_OFF)
    .text(`Printed: ${dateStr} ${timeStr}\n`);

  // Minimal 2-line feed before auto-cut to save paper + Kitchen Buzzer
  b.cmd(CMD.FEED_LINES(2)).cmd(CMD.FULL_CUT).cmd(CMD.BEEP);

  return b.build();
}

/**
 * Generates raw 80mm ESC/POS test slip bytes for TVS RP 3230 ABW.
 */
export function buildTestEscPosBytes(printerIp?: string, printerPort: number = 9100): Uint8Array {
  const b = new EscPosBuilder();
  const nowStr = new Date().toLocaleString('en-IN');

  b.cmd(CMD.INIT)
    .cmd(CMD.ALIGN_CENTER)
    .cmd(CMD.TEXT_DOUBLE)
    .cmd(CMD.TEXT_BOLD_ON)
    .text('TVS RP 3230\n')
    .cmd(CMD.TEXT_NORMAL)
    .cmd(CMD.TEXT_BOLD_OFF)
    .cmd(CMD.TEXT_BOLD_ON)
    .text('JB PAVILION & CAFE\n')
    .cmd(CMD.TEXT_BOLD_OFF)
    .text('Wi-Fi Mobile/Tablet Test Print OK!\n')
    .cmd(CMD.ALIGN_LEFT)
    .text(makeDivider('='))
    .text(`Printer IP : ${printerIp || 'Configured in App'}\n`)
    .text(`TCP Port   : ${printerPort}\n`)
    .text(`Paper Width: 80mm (3 inch, 48 cols)\n`)
    .text(`Tested At  : ${nowStr}\n`)
    .text(makeDivider('='))
    .cmd(CMD.ALIGN_CENTER)
    .cmd(CMD.TEXT_BOLD_ON)
    .text('Ready for Kitchen KOT Printing!\n')
    .cmd(CMD.TEXT_BOLD_OFF)
    .cmd(CMD.FEED_LINES(4))
    .cmd(CMD.FULL_CUT)
    .cmd(CMD.BEEP);

  return b.build();
}

/**
 * Encodes ESC/POS bytes to Base64 for RawBT deep-link / WebSocket transport.
 */
export function uint8ArrayToBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

/**
 * Generates a rawbt: URL scheme string for Android RawBT one-tap Wi-Fi printing.
 */
export function buildKotRawBtUrl(data: KotData): string {
  const bytes = buildKotEscPosBytes(data);
  return `rawbt:base64,${uint8ArrayToBase64(bytes)}`;
}

export function buildTestRawBtUrl(printerIp?: string, printerPort?: number): string {
  const bytes = buildTestEscPosBytes(printerIp, printerPort);
  return `rawbt:base64,${uint8ArrayToBase64(bytes)}`;
}
