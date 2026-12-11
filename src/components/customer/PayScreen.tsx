import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Clock } from 'lucide-react';
import { PaymentSettings, buildUpiLink, formatAmount } from '../../services/customerOrders';

interface Props {
  settings: PaymentSettings;
  amount: number;
  orderId: string;
  tableName: string;
  onBack: () => void;
}

/** Shown after "Pay": opens the customer's UPI app and waits for the counter to confirm the payment. */
export const PayScreen: React.FC<Props> = ({ settings, amount, orderId, tableName, onBack }) => {
  const link = buildUpiLink(settings, amount, orderId, `Kridha ${tableName}`);
  const [qr, setQr] = useState('');

  useEffect(() => {
    QRCode.toDataURL(link, { width: 360, margin: 1 }).then(setQr).catch(() => setQr(''));
  }, [link]);

  return (
    <div className="flex-1 flex flex-col items-center justify-center text-center px-8 py-10 gap-3">
      <Clock className="w-12 h-12 text-[#c9a24b] animate-pulse" />
      <h1 className="text-2xl font-extrabold">Pay ₹{formatAmount(amount).replace(/\.00$/, '')}</h1>
      <p className="text-sm text-[#5c6b63]">
        {tableName}. Your order goes to the kitchen as soon as the payment is received.
      </p>

      <a
        href={link}
        className="mt-2 w-full py-4 rounded-full bg-[#c9a24b] text-white text-sm font-black tracking-wider"
      >
        PAY WITH UPI APP
      </a>
      <p className="text-[11px] text-[#8a968f]">GPay, PhonePe, Paytm, BHIM or any UPI app</p>

      {qr && (
        <div className="mt-2 flex flex-col items-center gap-1">
          <img src={qr} alt="UPI payment QR code" className="w-40 h-40 rounded-xl bg-white p-2" />
          <span className="text-[11px] text-[#8a968f]">Or scan with another phone</span>
        </div>
      )}

      <p className="mt-2 text-xs font-bold text-[#5c6b63]">
        After paying, keep this page open. Waiting for payment…
      </p>
      <p className="text-[11px] text-[#8a968f]">Money deducted but order not placed? Show your payment at the counter.</p>
      <button onClick={onBack} className="mt-2 text-xs font-bold underline underline-offset-4 text-[#5c6b63]">
        Back to menu
      </button>
    </div>
  );
};
