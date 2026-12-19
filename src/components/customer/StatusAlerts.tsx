/** The banner that drops in when an order's status changes, and the button that turns on phone notifications. */
import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { BellRing } from 'lucide-react';
import { STAGES } from '../../utils/boardStages';
import { StageName } from './OrderTracker';
import { StatusAlert, askToNotify, canAskToNotify, onStatusAlert, stageMessage, tokenLine, unlockVoiceOnTap } from './orderVoice';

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
            className="pointer-events-auto flex w-full items-center gap-3 rounded-2xl bg-[#14231c] p-3 text-left text-white shadow-[0_18px_40px_-12px_rgba(0,0,0,0.7)]"
          >
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-[#14231c]" style={{ background: stage.color }}>
              {stage.icon}
            </span>
            <span className="min-w-0 flex-1">
              <StageName stage={stage} className="text-sm font-extrabold leading-snug" />
              <span className="block text-xs font-semibold text-[#c6d3cb]">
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

/** Only while the phone has not been asked yet. */
export const NotifyButton: React.FC = () => {
  const [ask, setAsk] = useState(canAskToNotify);
  if (!ask) return null;
  return (
    <button
      type="button"
      onClick={() => askToNotify().then(() => setAsk(canAskToNotify()))}
      className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[#ffcf87] px-4 py-3 text-sm font-extrabold text-[#10201a]"
    >
      <BellRing className="h-4 w-4 shrink-0" />
      <span>Notify me when my order moves on</span>
    </button>
  );
};
