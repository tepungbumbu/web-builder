/**
 * @file Transient success/error notifications. Separate from the document
 * store since toasts are ephemeral UI state, not part of the editor document.
 */

import { create } from 'zustand';

export interface ToastItem {
  id: string;
  type: 'success' | 'error';
  message: string;
}

interface ToastState {
  toasts: ToastItem[];
  showToast: (type: ToastItem['type'], message: string) => void;
  dismissToast: (id: string) => void;
}

const TOAST_DURATION_MS = 3000;

export const useToastStore = create<ToastState>((set) => ({
  toasts: [],
  showToast: (type, message) => {
    const id = crypto.randomUUID();
    set((state) => ({ toasts: [...state.toasts, { id, type, message }] }));
    setTimeout(() => {
      set((state) => ({ toasts: state.toasts.filter((t) => t.id !== id) }));
    }, TOAST_DURATION_MS);
  },
  dismissToast: (id) => set((state) => ({ toasts: state.toasts.filter((t) => t.id !== id) })),
}));
