import QRCode from 'qrcode';

let logo: Promise<HTMLImageElement> | null = null;

const loadLogo = () => {
  logo ??= new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => {
      logo = null; // try again next time
      reject(new Error('Logo could not be loaded'));
    };
    img.src = '/logo-round.png';
  });
  return logo;
};

/** The logo's circle: this part of the code's width. The code can lose far more and still scan. */
const LOGO_WIDTH = 0.26;

/** A QR code for print with the café's round logo in the middle. Level "H" repairs what the logo covers. */
export const qrWithLogo = async (text: string): Promise<string> => {
  const canvas = document.createElement('canvas');
  await QRCode.toCanvas(canvas, text, { errorCorrectionLevel: 'H', margin: 2, scale: 24 });
  const img = await loadLogo().catch(() => null);
  if (!img) return canvas.toDataURL(); // still a working code
  const ctx = canvas.getContext('2d')!;
  const mid = canvas.width / 2;
  const radius = (canvas.width * LOGO_WIDTH) / 2;
  const disc = (r: number, color: string) => {
    ctx.beginPath();
    ctx.arc(mid, mid, r, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
  };
  disc(radius, '#ffffff');
  disc(radius * 0.93, '#b8862b');
  disc(radius * 0.88, '#ffffff');
  ctx.save();
  ctx.beginPath();
  ctx.arc(mid, mid, radius * 0.88, 0, Math.PI * 2);
  ctx.clip();
  // the file has a wide white edge: only its middle is drawn, so the name is readable on paper
  const part = img.naturalWidth * 0.76;
  const from = (img.naturalWidth - part) / 2;
  ctx.drawImage(img, from, from, part, part, mid - radius * 0.88, mid - radius * 0.88, radius * 1.76, radius * 1.76);
  ctx.restore();
  return canvas.toDataURL();
};

/** Saves one code as a picture with the same words as the "Print All" cards: Kridha, the code, the table, what to do. */
export const downloadQr = async (qr: string, name: string) => {
  const img = new Image();
  img.src = qr;
  await img.decode();
  const size = img.naturalWidth;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = Math.round(size * 1.48);
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, 0, Math.round(size * 0.2));
  ctx.fillStyle = '#000000';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  // sizes and places are parts of the code's width
  const write = (text: string, font: string, height: number, y: number) => {
    ctx.font = `${font} ${Math.round(size * height)}px Arial, sans-serif`;
    ctx.fillText(text, size / 2, size * y, size * 0.92);
  };
  write('Kridha', 'bold', 0.14, 0.13);
  write(name, 'bold', 0.115, 1.265);
  write('Scan to order from your table', 'normal', 0.064, 1.39);
  const link = document.createElement('a');
  link.href = canvas.toDataURL('image/png');
  link.download = `kridha-${name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-')}-qr.png`;
  link.click();
};
