import React, { useEffect, useState } from 'react';
import { collection, doc, getDocs, setDoc } from 'firebase/firestore';
import { Check, Download, Pencil, Printer } from 'lucide-react';
import { db } from '../../firebase';
import { TABLE_CODES, TABLE_CODE_PATTERN } from '../../services/customerOrders';
import { t } from '../../i18n';
import { Table } from '../../types';
import { useCafe } from '../../context/CafeContext';
import { downloadQr, qrWithLogo } from '../../utils/qrWithLogo';

const LIVE_URL = 'https://kridha-cafe.vercel.app';

/** Older versions remembered the address on one PC only. */
const STORAGE_KEY = 'kridha_customer_menu_url';

const cleanUrl = (url: string) => url.trim().replace(/\/+$/, '');

/** Before anything is saved: this PC's old address, else this website. A phone cannot open "localhost". */
const fallbackBaseUrl = () =>
  localStorage.getItem(STORAGE_KEY) ||
  (/^(localhost|127\.|\[::1\])/.test(window.location.hostname) ? LIVE_URL : window.location.origin);

const randomCode = () => {
  // 10 characters without look-alikes such as 0/O and 1/l
  const letters = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
  return Array.from(crypto.getRandomValues(new Uint32Array(10)), (n) => letters[n % letters.length]).join('');
};

/** Reads each table's secret code, creating the ones that do not exist yet. */
const loadTableCodes = async (tables: Table[]) => {
  const snap = await getDocs(collection(db, TABLE_CODES));
  const codes = new Map<string, string>();
  snap.docs.forEach((d) => {
    if (TABLE_CODE_PATTERN.test(d.id)) codes.set(d.data().tableId, d.id);
  });
  for (const table of tables) {
    if (codes.has(table.id)) continue;
    const code = randomCode();
    await setDoc(doc(db, TABLE_CODES, code), { tableId: table.id });
    codes.set(table.id, code);
  }
  return codes;
};

export const TableQrCodes: React.FC<{ tables: Table[] }> = ({ tables }) => {
  const { settings, settingsReady, updateSettings } = useCafe();
  const savedUrl = settings?.customerMenuUrl || '';
  const [baseUrl, setBaseUrl] = useState(savedUrl);
  const isSaved = !!savedUrl && cleanUrl(baseUrl) === cleanUrl(savedUrl);
  // The address is printed inside every code, so once saved it is locked against a slip of the keyboard.
  const [editing, setEditing] = useState(false);
  const locked = isSaved && !editing;

  // The saved address arrives from the database after the screen opens; it never replaces what is being typed.
  // A guess is shown only when the database itself says that none is saved.
  useEffect(() => {
    if (editing) return;
    if (savedUrl) {
      setBaseUrl(savedUrl);
      if (settingsReady) localStorage.removeItem(STORAGE_KEY);
    } else if (settingsReady) {
      setBaseUrl((typed) => typed || fallbackBaseUrl());
    }
  }, [savedUrl, settingsReady]);

  const saveUrl = () => {
    const url = cleanUrl(baseUrl);
    if (!/^https?:\/\/[^\s/]+/.test(url)) return;
    updateSettings({ customerMenuUrl: url });
    setBaseUrl(url);
    setEditing(false);
  };

  const unlock = () => {
    if (window.confirm(t('QR codes already printed keep the old address. Change it only if the customer website has moved. Continue?'))) setEditing(true);
  };
  const [codes, setCodes] = useState<{ table: Table; url: string; image: string }[]>([]);

  const [tableCodes, setTableCodes] = useState<Map<string, string> | null>(null);
  const [error, setError] = useState('');

  // Load once: table status changes must not create or reload codes.
  useEffect(() => {
    loadTableCodes(tables)
      .then(setTableCodes)
      .catch((err) => {
        console.error(err);
        setError('QR codes could not be loaded. Check the internet and open this screen again.');
      });
  }, []);

  useEffect(() => {
    if (!tableCodes || !baseUrl) return;
    let cancelled = false;
    const base = baseUrl.trim().replace(/\/+$/, '');
    Promise.all(
      tables.filter((table) => tableCodes.has(table.id)).map(async (table) => {
        const url = `${base}/?t=${tableCodes.get(table.id)}`;
        return { table, url, image: await qrWithLogo(url) };
      })
    ).then((result) => {
      if (!cancelled) setCodes(result);
    });
    return () => {
      cancelled = true;
    };
  }, [tables, tableCodes, baseUrl]);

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
          Customer menu website (inside the QR codes)
          <input
            value={baseUrl}
            readOnly={locked || !settingsReady}
            placeholder={settingsReady ? undefined : t('Loading...')}
            onChange={(e) => {
              setEditing(true);
              setBaseUrl(e.target.value);
            }}
            className="mt-1 w-full px-3 py-2 border border-stone-300 rounded-xl text-sm font-medium text-stone-900 read-only:bg-stone-50 read-only:text-stone-600"
          />
        </label>
        <button
          onClick={locked ? unlock : saveUrl}
          disabled={!settingsReady || !/^https?:\/\/[^\s/]+/.test(cleanUrl(baseUrl))}
          className="btn-interactive px-4 py-2.5 rounded-xl bg-stone-900 hover:bg-stone-800 disabled:opacity-50 text-white text-sm font-black flex items-center justify-center gap-2"
        >
          {locked ? <Pencil className="w-4 h-4" /> : <Check className="w-4 h-4" />}
          {locked ? 'Change address' : 'Save Address'}
        </button>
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
        QR orders arrive while the counter PC is logged in, and that PC prints the KOT and bill.
      </p>
      {settingsReady && !isSaved && (
        <p className="text-xs font-bold text-amber-700">
          This address is not saved yet. Press Save Address so every PC uses it.
        </p>
      )}
      {cleanUrl(baseUrl) === LIVE_URL && (
        <p className="text-xs font-bold text-rose-600">
          This is the staff website. Enter the separate customer website address before printing.
        </p>
      )}
      {error && <p className="text-xs font-bold text-rose-600">{error}</p>}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        {codes.map((c) => (
          <div key={c.table.id} className="border border-stone-200 rounded-2xl p-3 text-center hover:border-amber-400">
            <a href={c.url} target="_blank" rel="noreferrer" className="block">
              <img src={c.image} alt={`QR code for ${c.table.name}`} className="w-full" />
              <span className="text-sm font-extrabold text-stone-900">{c.table.name}</span>
            </a>
            <button
              type="button"
              onClick={() => downloadQr(c.image, c.table.name)}
              className="btn-interactive mt-2 w-full px-3 py-2 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-900 text-xs font-extrabold flex items-center justify-center gap-1.5"
            >
              <Download className="w-4 h-4" />
              <span>Download</span>
            </button>
          </div>
        ))}
      </div>
    </div>
  );
};
