/**
 * The toast messages, kept outside React state of the café context: showing or hiding a
 * toast redraws only the toast list, not every screen of the app.
 */
import { playSound } from './uiSounds';

export type ToastKind = 'success' | 'error' | 'info' | 'delete';
export interface Toast {
  id: string;
  message: string;
  type: ToastKind;
}

export const TOAST_MS = 4000;
const MAX = 4;

let toasts: Toast[] = [];
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export const toastStore = {
  subscribe(l: () => void) {
    listeners.add(l);
    return () => listeners.delete(l);
  },
  get: () => toasts,

  /** Shows a toast with its sound. The same message again within a second and a half is not repeated. */
  push(message: string, type: ToastKind = 'success') {
    const now = Date.now();
    if (toasts.some((t) => t.message === message && now - Number(t.id.split('-')[1]) < 1500)) return;
    const id = `toast-${now}-${Math.random().toString(36).slice(2, 7)}`;
    toasts = [...toasts, { id, message, type }].slice(-MAX);
    emit();
    playSound(type);
    setTimeout(() => toastStore.remove(id), TOAST_MS);
  },

  remove(id: string) {
    if (!toasts.some((t) => t.id === id)) return;
    toasts = toasts.filter((t) => t.id !== id);
    emit();
  },
};
