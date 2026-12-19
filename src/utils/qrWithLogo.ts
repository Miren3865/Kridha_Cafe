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

/** Saves one code as a picture, with the table's name under it so the files are not mixed up when printing. */
export const downloadQr = async (qr: string, name: string) => {
  const img = new Image();
  img.src = qr;
  await img.decode();
  const size = img.naturalWidth;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = Math.round(size * 1.14);
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, 0, 0);
  ctx.fillStyle = '#14231c';
  ctx.font = `bold ${Math.round(size * 0.085)}px Arial, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(name, size / 2, size * 1.05, size * 0.9);
  const link = document.createElement('a');
  link.href = canvas.toDataURL('image/png');
  link.download = `kridha-${name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-')}-qr.png`;
  link.click();
};
