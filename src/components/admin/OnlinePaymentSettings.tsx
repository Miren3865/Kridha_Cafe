import React, { useEffect, useState } from 'react';
import { doc, onSnapshot, setDoc } from 'firebase/firestore';
import { Smartphone } from 'lucide-react';
import { db } from '../../firebase';
import { useCafe } from '../../context/CafeContext';
import {
  PAYMENT_SETTINGS_ID,
  PUBLIC_SETTINGS,
  PaymentSettings,
  UPI_ID_PATTERN,
} from '../../services/customerOrders';
import { MID_PATTERN, loadPaytmMid, savePaytmMid } from '../../services/paymentCheck';

const DEFAULTS: PaymentSettings = { enabled: false, upiId: 'vyapar.178777295867@hdfcbank', payeeName: 'Kridha' };

const inputClass =
  'w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl font-bold text-stone-800 focus:outline-hidden focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 transition-all';

/** Admin: UPI payment for table QR orders, and this PC's Paytm MID for the automatic check. */
export const OnlinePaymentSettings: React.FC = () => {
  const { addToast, isAutoPrintStation } = useCafe();
  const [form, setForm] = useState<PaymentSettings>(DEFAULTS);
  const [mid, setMid] = useState(loadPaytmMid);
  const [saving, setSaving] = useState(false);

  useEffect(
    () =>
      onSnapshot(
        doc(db, PUBLIC_SETTINGS, PAYMENT_SETTINGS_ID),
        (snap) => snap.exists() && setForm({ ...DEFAULTS, ...(snap.data() as PaymentSettings) }),
        (err) => console.error(err)
      ),
    []
  );

  const save = async () => {
    const upiId = form.upiId.trim();
    const cleanMid = mid.trim();
    if (!UPI_ID_PATTERN.test(upiId)) {
      addToast('Please enter a valid UPI ID (like name@bank)', 'error');
      return;
    }
    if (cleanMid && !MID_PATTERN.test(cleanMid)) {
      addToast('Paytm MID should be letters and numbers only', 'error');
      return;
    }
    setSaving(true);
    try {
      await setDoc(doc(db, PUBLIC_SETTINGS, PAYMENT_SETTINGS_ID), {
        enabled: form.enabled,
        upiId,
        payeeName: form.payeeName.trim().slice(0, 40) || 'Kridha',
        googlePay: !!form.googlePay,
      });
      savePaytmMid(cleanMid);
      setMid(cleanMid);
      addToast('Online payment settings saved', 'success');
    } catch (err) {
      console.error(err);
      addToast('Could not save online payment settings', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="bg-white border border-stone-200/90 rounded-2xl p-5 shadow-xs space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="font-extrabold text-stone-900 text-sm flex items-center space-x-2">
          <Smartphone className="w-4 h-4 text-amber-600" />
          <span>Table QR Online Payment (UPI)</span>
        </h3>
        <button
          onClick={save}
          disabled={saving}
          className="px-4 py-1.5 bg-gradient-to-r from-amber-600 to-amber-700 hover:from-amber-700 hover:to-amber-800 disabled:opacity-50 text-white font-bold text-xs rounded-xl shadow-xs transition-colors"
        >
          {saving ? 'Saving...' : 'Save'}
        </button>
      </div>

      <label className="flex items-center gap-2 text-xs font-bold text-stone-800 cursor-pointer">
        <input
          type="checkbox"
          checked={form.enabled}
          onChange={(e) => setForm({ ...form, enabled: e.target.checked })}
          className="w-4 h-4 accent-amber-600"
        />
        Customers pay by UPI before the order goes to the kitchen ("Pay ₹X" instead of "Place Order")
      </label>

      <label className="flex items-center gap-2 text-xs font-bold text-stone-800 cursor-pointer">
        <input
          type="checkbox"
          checked={!!form.googlePay}
          onChange={(e) => setForm({ ...form, googlePay: e.target.checked })}
          className="w-4 h-4 accent-amber-600"
        />
        Show the direct Google Pay button (only if Google has approved this UPI ID, otherwise payments can fail)
      </label>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
        <div>
          <label className="block text-stone-500 font-semibold mb-1">UPI ID (money comes here)</label>
          <input value={form.upiId} onChange={(e) => setForm({ ...form, upiId: e.target.value })} className={inputClass} />
        </div>
        <div>
          <label className="block text-stone-500 font-semibold mb-1">Name shown in UPI app</label>
          <input value={form.payeeName} onChange={(e) => setForm({ ...form, payeeName: e.target.value })} className={inputClass} />
        </div>
        <div className="sm:col-span-2">
          <label className="block text-stone-500 font-semibold mb-1">Paytm for Business MID (saved on this PC only)</label>
          <input
            value={mid}
            onChange={(e) => setMid(e.target.value)}
            placeholder="Leave empty if not using Paytm for Business"
            autoComplete="off"
            className={inputClass}
          />
        </div>
      </div>

      <ul className="text-[11px] text-stone-600 leading-relaxed list-disc list-inside space-y-1">
        <li>
          <strong>Automatic check</strong> works only with a <strong>Paytm for Business</strong> UPI ID and its MID, on the
          Auto-Print Station PC with <code className="bg-stone-100 px-1 rounded font-mono">kridha-dual-printer.bat</code> running.
          {!isAutoPrintStation && ' This PC is not the Auto-Print Station.'}
        </li>
        <li>
          With any other UPI ID (like HDFC), orders wait in <strong>Payment Pending</strong> and staff press{' '}
          <strong>Mark Paid</strong> after seeing the money arrive.
        </li>
        <li>Orders not paid within 15 minutes are removed. Nothing is printed before the payment is confirmed.</li>
      </ul>
    </div>
  );
};
