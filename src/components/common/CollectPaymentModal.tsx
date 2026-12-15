import React, { useState } from 'react';
import { Banknote, CheckCircle2, QrCode, X } from 'lucide-react';
import { Order, PaymentMethod } from '../../types';
import { useModalClose } from '../../hooks/useModalClose';

interface CollectPaymentModalProps {
  order: Order;
  onConfirm: (method: PaymentMethod) => void;
  onCancel: () => void;
}

const METHODS = [
  { id: 'cash', label: 'Cash', Icon: Banknote, active: 'border-orange-400 bg-orange-50 text-orange-900 ring-2 ring-orange-400/40', icon: 'text-orange-600' },
  { id: 'upi', label: 'UPI', Icon: QrCode, active: 'border-teal-400 bg-teal-50 text-teal-900 ring-2 ring-teal-400/40', icon: 'text-teal-600' },
] as const;

/** Asked when an order that is not paid yet is served. Nothing is preselected, so the sales report stays right. */
export const CollectPaymentModal: React.FC<CollectPaymentModalProps> = ({ order, onConfirm, onCancel }) => {
  const [method, setMethod] = useState<PaymentMethod | null>(null);
  const [cash, setCash] = useState<number | ''>(order.total);
  useModalClose(onCancel);

  const change = (cash || 0) - order.total;

  return (
    <div
      className="fixed inset-0 z-[90] bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onCancel}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="collect-payment-title"
        className="bg-white rounded-t-3xl sm:rounded-3xl w-full max-w-md max-h-[92vh] overflow-y-auto shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-5 pb-4 flex items-start justify-between bg-gradient-to-r from-amber-50 via-[#FAF7F2] to-orange-50/80">
          <div>
            <h3 id="collect-payment-title" className="font-black text-stone-900 text-lg">Collect Payment</h3>
            <p className="text-xs text-stone-500">
              {order.tableNumber} • Bill {order.orderNumber}
            </p>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Close"
            className="p-1.5 rounded-xl text-stone-400 hover:text-stone-700 hover:bg-stone-200 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-stone-500 uppercase tracking-wider">Total Due</span>
            <span className="text-3xl font-black text-amber-700">₹{order.total}</span>
          </div>

          <div>
            <p className="text-sm font-bold text-stone-700 mb-2">How did the customer pay?</p>
            <div className="grid grid-cols-2 gap-3">
              {METHODS.map(({ id, label, Icon, active, icon }) => (
                <button
                  key={id}
                  type="button"
                  id={`collect-${id}`}
                  aria-pressed={method === id}
                  onClick={() => setMethod(id)}
                  className={`py-5 rounded-2xl border flex flex-col items-center gap-1.5 font-extrabold text-base transition-all active:scale-95 cursor-pointer ${
                    method === id ? active : 'border-stone-200 bg-white text-stone-700 hover:bg-stone-50'
                  }`}
                >
                  <Icon className={`w-7 h-7 ${icon}`} />
                  {label}
                </button>
              ))}
            </div>
          </div>

          {method === 'cash' && (
            <div className="bg-stone-50 rounded-2xl p-3.5 flex items-center justify-between gap-3 text-sm">
              <label className="flex items-center gap-2 font-bold text-stone-600">
                Cash received
                <input
                  type="number"
                  value={cash}
                  onChange={(e) => setCash(e.target.value === '' ? '' : Number(e.target.value))}
                  className="w-24 px-2.5 py-1.5 text-right bg-white border border-stone-300 rounded-lg font-bold font-mono"
                />
              </label>
              <span className={`font-black font-mono ${change >= 0 ? 'text-emerald-700' : 'text-red-600'}`}>
                {change >= 0 ? `Change: ₹${change}` : `Short: ₹${-change}`}
              </span>
            </div>
          )}

          <button
            type="button"
            id="collect-payment-confirm"
            disabled={!method}
            onClick={() => method && onConfirm(method)}
            className="w-full py-3.5 bg-emerald-600 hover:bg-emerald-700 disabled:bg-stone-300 disabled:cursor-not-allowed text-white font-black rounded-xl text-sm shadow-md flex items-center justify-center gap-2 transition-all active:scale-95 cursor-pointer"
          >
            <CheckCircle2 className="w-5 h-5" />
            {method ? 'PAYMENT RECEIVED & SERVE' : 'SELECT CASH OR UPI'}
          </button>
        </div>
      </div>
    </div>
  );
};
