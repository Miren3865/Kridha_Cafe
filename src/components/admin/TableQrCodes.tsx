import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Printer } from 'lucide-react';
import { Table } from '../../types';

const LIVE_URL = 'https://kridha-cafe.vercel.app';

/** A phone cannot open "localhost", so QR codes made on the counter PC point to the live site. */
const defaultBaseUrl = () =>
  /^(localhost|127\.|\[::1\])/.test(window.location.hostname) ? LIVE_URL : window.location.origin;

export const TableQrCodes: React.FC<{ tables: Table[] }> = ({ tables }) => {
  const [baseUrl, setBaseUrl] = useState(defaultBaseUrl);
  const [codes, setCodes] = useState<{ table: Table; url: string; image: string }[]>([]);

  useEffect(() => {
    let cancelled = false;
    const base = baseUrl.trim().replace(/\/+$/, '');
    Promise.all(
      tables.map(async (table) => {
        const url = `${base}/?table=${encodeURIComponent(table.number)}`;
        return { table, url, image: await QRCode.toDataURL(url, { width: 600, margin: 1 }) };
      })
    ).then((result) => {
      if (!cancelled) setCodes(result);
    });
    return () => {
      cancelled = true;
    };
  }, [tables, baseUrl]);

  const handlePrint = () => {
    const win = window.open('', '_blank');
    if (!win) return;
    const cards = codes
      .map(
        (c) => `<div class="card"><h1>Kridha</h1><img src="${c.image}" alt=""><h2>Table ${Number(c.table.number)}</h2><p>Scan to order from your table</p></div>`
      )
      .join('');
    win.document.write(`<!DOCTYPE html><title>Table QR Codes</title><style>
      body{margin:0;font-family:Arial,sans-serif;display:grid;grid-template-columns:repeat(2,1fr);gap:8mm;padding:8mm}
      .card{border:2px solid #14251f;border-radius:6mm;text-align:center;padding:6mm;break-inside:avoid}
      h1{margin:0;font-size:22pt}h2{margin:2mm 0 0;font-size:18pt}p{margin:2mm 0 0;font-size:10pt}img{width:55mm;height:55mm}
    </style>${cards}`);
    win.document.close();
    // give the images a moment to render before the print dialog
    setTimeout(() => win.print(), 500);
  };

  return (
    <div className="bg-white border border-stone-200/90 rounded-2xl p-4 shadow-sm space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-end gap-3">
        <label className="flex-1 text-xs font-bold text-stone-600">
          Website address inside the QR codes
          <input
            value={baseUrl}
            onChange={(e) => setBaseUrl(e.target.value)}
            className="mt-1 w-full px-3 py-2 border border-stone-300 rounded-xl text-sm font-medium text-stone-900"
          />
        </label>
        <button
          onClick={handlePrint}
          disabled={codes.length === 0}
          className="btn-interactive px-4 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-sm font-black flex items-center justify-center gap-2"
        >
          <Printer className="w-4 h-4" />
          Print All QR Codes
        </button>
      </div>
      <p className="text-xs text-stone-500">
        QR orders are placed while any staff screen is logged in. KOT and bill print on the PC with Auto-Print Station (Settings) ON.
      </p>
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        {codes.map((c) => (
          <a
            key={c.table.id}
            href={c.url}
            target="_blank"
            rel="noreferrer"
            className="border border-stone-200 rounded-2xl p-3 text-center hover:border-amber-400"
          >
            <img src={c.image} alt={`QR code for ${c.table.name}`} className="w-full" />
            <span className="text-sm font-extrabold text-stone-900">{c.table.name}</span>
          </a>
        ))}
      </div>
    </div>
  );
};
