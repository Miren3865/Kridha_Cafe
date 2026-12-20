import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { Download, Loader2 } from 'lucide-react';
import { BillPdfInput, downloadBillPdf, prepareBillPdf } from './billPdf';

/** "Download bill (PDF)": makes the bill on the phone and saves it. */
export const DownloadBillButton: React.FC<BillPdfInput & { className?: string }> = ({ order, live, className = '' }) => {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    prepareBillPdf().catch(() => {}); // a failure is shown only if the customer asks for the bill
  }, []);

  const download = async () => {
    setBusy(true);
    setError('');
    try {
      await downloadBillPdf({ order, live });
    } catch (err) {
      console.error(err);
      setError('Bill could not be made. Please ask at the counter.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className={className}>
      <motion.button
        whileTap={{ scale: 0.97 }}
        onClick={download}
        disabled={busy}
        className="w-full flex items-center justify-center gap-2 py-3 rounded-2xl bg-paper-971 ring-1 ring-paper-884 text-sm font-extrabold text-night-227 disabled:opacity-60"
      >
        {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4 text-glow-654" />}
        {busy ? 'Making your bill…' : 'Download bill (PDF)'}
      </motion.button>
      {error && <p className="text-[11px] font-bold text-rose-600 text-center mt-1">{error}</p>}
    </div>
  );
};
