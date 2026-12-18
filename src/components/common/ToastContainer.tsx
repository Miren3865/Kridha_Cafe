import React, { useSyncExternalStore } from 'react';
import { AlertCircle, CheckCircle2, Info, Trash2, X } from 'lucide-react';
import { TOAST_MS, ToastKind, toastStore } from '../../utils/toastStore';

const LOOK: Record<ToastKind, { title: string; icon: React.ElementType; chip: string; bar: string }> = {
  success: { title: 'Done', icon: CheckCircle2, chip: 'bg-emerald-100 text-emerald-700', bar: 'bg-emerald-500' },
  delete: { title: 'Removed', icon: Trash2, chip: 'bg-rose-100 text-rose-700', bar: 'bg-rose-500' },
  error: { title: 'Something went wrong', icon: AlertCircle, chip: 'bg-rose-100 text-rose-700', bar: 'bg-rose-500' },
  info: { title: 'Note', icon: Info, chip: 'bg-amber-100 text-amber-800', bar: 'bg-amber-500' },
};

/** The toast list, top right. It follows the toast store on its own. */
export const ToastContainer: React.FC = () => {
  const toasts = useSyncExternalStore(toastStore.subscribe, toastStore.get, toastStore.get);

  return (
    <div className="pointer-events-none fixed right-4 top-4 z-[200] flex w-[min(380px,calc(100vw-2rem))] flex-col gap-2">
      {toasts.map((toast) => {
        const look = LOOK[toast.type] ?? LOOK.info;
        const Icon = look.icon;
        return (
          <div
            key={toast.id}
            role={toast.type === 'error' ? 'alert' : 'status'}
            className="toast-in pointer-events-auto relative overflow-hidden rounded-2xl bg-white py-3 pl-3 pr-10 shadow-[0_18px_40px_-18px_rgba(20,35,28,0.45)] ring-1 ring-stone-200"
          >
            <div className="flex items-start gap-3">
              <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${look.chip}`}>
                <Icon className="h-[18px] w-[18px]" />
              </span>
              <div className="min-w-0 pt-0.5">
                <p className="text-[11px] font-bold uppercase tracking-wider text-stone-400">{look.title}</p>
                <p className="text-sm font-bold leading-snug text-stone-900">{toast.message}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => toastStore.remove(toast.id)}
              aria-label="Close"
              className="absolute right-2 top-2 rounded-lg p-1.5 text-stone-400 transition-colors hover:bg-stone-100 hover:text-stone-700"
            >
              <X className="h-4 w-4" />
            </button>
            {/* time left */}
            <span className={`toast-bar absolute bottom-0 left-0 h-[3px] w-full origin-left ${look.bar}`} style={{ animationDuration: `${TOAST_MS}ms` }} />
          </div>
        );
      })}
    </div>
  );
};
