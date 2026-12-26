import React, { useEffect, useState } from 'react';
import { Clock } from 'lucide-react';
import { Order } from '../../types';
import { waitMinutes } from '../../utils/waitTime';

/** From these minutes on the badge turns gold, then red. */
const SLOW = 10;
const LATE = 20;

/** How long an order has been waiting, so the late ones stand out from across the room. */
export const WaitBadge: React.FC<{ order: Order; since?: string; className?: string }> = ({ order, since, className = 'text-xs' }) => {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 20_000);
    return () => clearInterval(t);
  }, []);
  const minutes = waitMinutes(order, now, since);
  if (minutes === null) return null;
  const look =
    minutes >= LATE ? 'bg-rose-600 text-white'
    : minutes >= SLOW ? 'bg-amber-200 text-amber-950'
    : 'bg-stone-900/[0.07] text-stone-700';
  return (
    <span title="Waiting time" className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-1 font-extrabold tabular-nums ${look} ${className}`}>
      <Clock className="h-3.5 w-3.5" /> <span>{`${minutes} min`}</span>
    </span>
  );
};
