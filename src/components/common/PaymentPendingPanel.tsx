import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown, Clock, CheckCircle2, XCircle } from 'lucide-react';
import { useCafe } from '../../context/CafeContext';
import { PAYMENT_WINDOW_MS } from '../../services/customerOrders';

/**
 * Counter PC: table QR orders paid online that are still waiting for the payment.
 * Nothing is printed for these until the payment is confirmed, automatically or with Mark Paid.
 */
export const PaymentPendingPanel: React.FC = () => {
  const { awaitingPayments, paymentNotes, markQrOrderPaid, markQrOrderNotPaid, tables, showConfirm } = useCafe();
  const [now, setNow] = useState(Date.now());
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 15000);
    return () => clearInterval(timer);
  }, []);

  // folded to its title so the page behind it can be used; a new payment opens it again
  const [open, setOpen] = useState(true);
  const known = useRef(0);
  useEffect(() => {
    if (awaitingPayments.length > known.current) setOpen(true);
    known.current = awaitingPayments.length;
  }, [awaitingPayments.length]);

  if (awaitingPayments.length === 0) return null;

  const run = async (id: string, action: (id: string) => Promise<void>) => {
    setBusy(id);
    try {
      await action(id);
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className={`fixed bottom-4 right-4 z-[90] ${open ? 'w-[22rem]' : ''} max-w-[calc(100vw-2rem)] max-h-[70vh] overflow-y-auto rounded-2xl border border-amber-300 bg-amber-50 shadow-xl`}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="sticky top-0 z-10 flex min-h-11 w-full items-center gap-2 bg-amber-100 px-4 text-left text-xs font-extrabold text-amber-900"
      >
        <Clock className="w-4 h-4" />
        <span>PAYMENT PENDING ({awaitingPayments.length})</span>
        <ChevronDown className={`ml-auto h-4 w-4 transition-transform ${open ? '' : 'rotate-180'}`} />
      </button>
      {open && <div className="p-3 space-y-2">
        {awaitingPayments.map((request) => {
          const table = tables.find((t) => t.id === request.tableId);
          const startedAt = request.createdAt?.toMillis() ?? now;
          const minutes = Math.max(0, Math.floor((now - startedAt) / 60000));
          const left = Math.max(0, Math.ceil((startedAt + PAYMENT_WINDOW_MS - now) / 60000));
          const tableName = table?.name ?? 'Table';
          return (
            <div key={request.id} className="bg-white rounded-xl border border-amber-200 p-3 space-y-2 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-extrabold text-stone-900">
                  {tableName} · ₹{request.amount ?? '?'}
                </span>
                <span className="text-stone-500 font-semibold">
                  {minutes} min ago{left > 0 ? ` · ${left} min left` : ''}
                </span>
              </div>
              <div className="text-stone-500">
                {request.name ? `${request.name} · ` : ''}+91 {request.phone} · {request.items.reduce((n, i) => n + (i.quantity || 0), 0)} items
              </div>
              {paymentNotes[request.id] && (
                <div className="rounded-lg bg-rose-50 text-rose-700 font-semibold p-2">{paymentNotes[request.id]}</div>
              )}
              <div className="flex gap-2">
                <button
                  disabled={busy === request.id}
                  onClick={() =>
                    showConfirm(
                      'Mark Paid',
                      `Did ₹${request.amount ?? '?'} for ${tableName} arrive in your UPI app / soundbox? The order will go to the kitchen and KOT + Bill will print.`,
                      () => run(request.id, markQrOrderPaid),
                      { confirmText: 'Yes, money received' }
                    )
                  }
                  className="flex-1 min-h-10 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-bold flex items-center justify-center gap-1"
                >
                  <CheckCircle2 className="w-4 h-4" /> Mark Paid
                </button>
                <button
                  disabled={busy === request.id}
                  onClick={() =>
                    showConfirm(
                      'Not Paid',
                      `Remove the ${tableName} order? The customer will see "Order not placed".`,
                      () => run(request.id, markQrOrderNotPaid),
                      { isDestructive: true, confirmText: 'Remove order' }
                    )
                  }
                  className="min-h-10 px-3 rounded-lg border border-stone-300 hover:bg-stone-100 disabled:opacity-50 text-stone-700 font-bold flex items-center gap-1"
                >
                  <XCircle className="w-4 h-4" /> Not Paid
                </button>
              </div>
            </div>
          );
        })}
      </div>}
    </div>
  );
};
