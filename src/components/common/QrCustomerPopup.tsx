import React from 'react';
import { createPortal } from 'react-dom';
import { Phone, QrCode, X } from 'lucide-react';
import { useCafe } from '../../context/CafeContext';
import { useModalClose } from '../../hooks/useModalClose';
import { Browsing } from '../../services/tablePresence';
import { Table } from '../../types';

interface Props {
  table: Table;
  /** Phones with this table's menu open now. */
  people: Browsing[];
  onClose: () => void;
  onOpenTable?: () => void;
}

const minutesAgo = (at?: number) => Math.max(0, Math.floor((Date.now() - (at ?? Date.now())) / 60000));

/** Staff: who is ordering from this table's QR code right now, and why the table is marked "QR order". */
export const QrCustomerPopup: React.FC<Props> = ({ table, people, onClose, onOpenTable }) => {
  const { awaitingPayments } = useCafe();
  useModalClose(onClose);
  const rows = [
    ...awaitingPayments
      .filter((r) => r.tableId === table.id)
      .map((r) => ({ key: r.id, name: r.name, phone: r.phone, at: r.createdAt?.toMillis(), amount: r.amount, paying: true })),
    ...people.map((p, i) => ({ key: `menu-${i}`, name: p.name, phone: p.phone, at: p.at, amount: undefined, paying: false })),
  ];

  return createPortal(
    <div className="fixed inset-0 z-[95] flex items-center justify-center bg-black/60 p-4" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        className="flex max-h-[85vh] w-full max-w-sm flex-col overflow-hidden rounded-3xl bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3 border-b border-stone-200 bg-stone-50 px-5 py-4">
          <div>
            <h3 className="flex items-center gap-2 text-base font-extrabold text-stone-900">
              <QrCode className="h-4 w-4 text-amber-600" /> <span>{table.name}</span>
            </h3>
            <p className="mt-0.5 text-xs text-stone-500">Who is ordering here</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="rounded-xl p-2 text-stone-500 hover:bg-stone-200">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-3 overflow-y-auto p-5">
          {rows.length === 0 && <p className="text-sm text-stone-600">The customer has just left the menu.</p>}
          {rows.map((row) => (
            <div key={row.key} className="space-y-1.5 rounded-2xl border border-stone-200 p-4">
              <p className="text-base font-extrabold text-stone-900">{row.name || 'Name not known'}</p>
              {row.phone ? (
                <a href={`tel:+91${row.phone}`} className="flex items-center gap-1.5 text-sm font-bold text-amber-700">
                  <Phone className="h-4 w-4" /> <span>+91 {row.phone}</span>
                </a>
              ) : (
                <p className="text-xs text-stone-500">
                  This phone has an older menu page open. The name shows after the page is opened again.
                </p>
              )}
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-semibold text-stone-600">
                <span className={`rounded-lg px-2 py-1 ${row.paying ? 'bg-amber-100 text-amber-900' : 'bg-emerald-50 text-emerald-800'}`}>
                  {row.paying ? 'Payment pending' : 'Menu is open on the phone'}
                </span>
                {row.amount !== undefined && <span>₹{row.amount}</span>}
                {row.paying && <span>{`${minutesAgo(row.at)} min ago`}</span>}
              </div>
            </div>
          ))}
        </div>

        {onOpenTable && (
          <div className="border-t border-stone-200 p-4">
            <button type="button" onClick={onOpenTable} className="kridha-gold-flat w-full rounded-xl py-3 text-sm font-bold">
              Open table
            </button>
          </div>
        )}
      </div>
    </div>,
    document.body
  );
};
