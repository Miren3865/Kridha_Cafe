/** The banner that drops in when an order's status changes, and the button that turns on phone notifications. */
import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { BellOff, BellRing } from 'lucide-react';
import { STAGES } from '../../utils/boardStages';
import { StageName } from './OrderTracker';
import { askToNotify, useNotifyPermission } from '../../services/orderPush';
import { StatusAlert, onStatusAlert, stageMessage, tokenLine, unlockVoiceOnTap } from './orderVoice';

const SHOWN_MS = 7000;

export const StatusBanner: React.FC = () => {
  const [alert, setAlert] = useState<StatusAlert | null>(null);
  useEffect(() => onStatusAlert(setAlert), []);
  useEffect(() => unlockVoiceOnTap(), []);
  useEffect(() => {
    if (!alert) return;
    const timer = setTimeout(() => setAlert(null), SHOWN_MS);
    return () => clearTimeout(timer);
  }, [alert]);
  const stage = alert && STAGES.find((s) => s.id === alert.stage)!;
  return (
    <div role="status" className="pointer-events-none fixed inset-x-0 top-3 z-[200] mx-auto max-w-md px-3">
      <AnimatePresence mode="wait">
        {alert && stage && (
          <motion.button
            key={alert.key}
            type="button"
            onClick={() => setAlert(null)}
            initial={{ opacity: 0, y: -60 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -60 }}
            className="pointer-events-auto flex w-full items-center gap-3 rounded-2xl bg-night-247 p-3 text-left text-white shadow-[0_18px_40px_-12px_rgba(0,0,0,0.7)]"
          >
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-[#14231c]" style={{ background: stage.color }}>
              {stage.icon}
            </span>
            <span className="min-w-0 flex-1">
              <StageName stage={stage} className="text-sm font-extrabold leading-snug" />
              <span className="block text-xs font-semibold text-night-855">
                {alert.token != null && <span>{tokenLine(alert.token)} </span>}
                <span>{stageMessage(alert.stage)}</span>
              </span>
            </span>
          </motion.button>
        )}
      </AnimatePresence>
    </div>
  );
};

/** While the phone has not been asked yet; and how to turn them on again where they were refused. */
export const NotifyButton: React.FC = () => {
  const permission = useNotifyPermission();
  if (permission === 'denied')
    return (
      <p className="flex w-full items-center gap-3 rounded-2xl bg-night-247 px-4 py-3 text-left text-xs font-semibold text-night-855">
        <BellOff className="h-4 w-4 shrink-0 text-glow-881" />
        <span>Notifications are off. Allow them for Kridha in your phone settings.</span>
      </p>
    );
  if (permission !== 'default') return null;
  return (
    <button
      type="button"
      onClick={askToNotify}
      className="flex w-full items-center justify-center gap-2 rounded-2xl bg-glow-881 px-4 py-3 text-sm font-extrabold text-night-227"
    >
      <BellRing className="h-4 w-4 shrink-0" />
      <span>Notify me when my order moves on</span>
    </button>
  );
};
