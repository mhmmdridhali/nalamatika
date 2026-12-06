'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { AlertCircle, AlertTriangle, CheckCircle2, Info, RotateCcw, X } from 'lucide-react';

export type ToastTone = 'info' | 'success' | 'warning' | 'error';

export interface ToastAction {
  label: string;
  onClick: () => void;
}

export interface ToastInput {
  title: string;
  description?: string;
  tone?: ToastTone;
  durationMs?: number;
  action?: ToastAction;
}

export interface UndoableActionInput {
  label: string;
  description?: string;
  delayMs?: number;
  onCommit: () => Promise<void> | void;
  onUndo?: () => void;
}

interface ToastItem {
  id: string;
  title: string;
  description?: string;
  tone: ToastTone;
  durationMs: number;
  action?: ToastAction;
  showProgress?: boolean;
}

interface ToastContextValue {
  toast: (input: ToastInput) => string;
  dismissToast: (id: string) => void;
  scheduleUndoableAction: (input: UndoableActionInput) => string;
}

const ToastContext = createContext<ToastContextValue | null>(null);

const TONE_STYLES: Record<ToastTone, { border: string; iconBg: string; iconColor: string }> = {
  info: {
    border: 'border-[var(--line-strong)]',
    iconBg: 'bg-[var(--forest-soft)]',
    iconColor: 'text-[var(--forest)]',
  },
  success: {
    border: 'border-[var(--ok)]',
    iconBg: 'bg-[var(--ok-soft)]',
    iconColor: 'text-[var(--ok)]',
  },
  warning: {
    border: 'border-[var(--gold-press)]',
    iconBg: 'bg-[var(--gold-soft)]',
    iconColor: 'text-[var(--lvl-2-fg)]',
  },
  error: {
    border: 'border-[var(--bad)]',
    iconBg: 'bg-[var(--bad-soft)]',
    iconColor: 'text-[var(--bad)]',
  },
};

function ToastIcon({ tone }: { tone: ToastTone }) {
  const props = { size: 18, strokeWidth: 2, 'aria-hidden': true as const };
  switch (tone) {
    case 'success':
      return <CheckCircle2 {...props} />;
    case 'warning':
      return <AlertTriangle {...props} />;
    case 'error':
      return <AlertCircle {...props} />;
    case 'info':
      return <Info {...props} />;
  }
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const dismissTimersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());
  const commitTimersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());
  const counterRef = useRef(0);

  const clearTimers = useCallback((id: string) => {
    const dismissTimer = dismissTimersRef.current.get(id);
    if (dismissTimer) {
      clearTimeout(dismissTimer);
      dismissTimersRef.current.delete(id);
    }
    const commitTimer = commitTimersRef.current.get(id);
    if (commitTimer) {
      clearTimeout(commitTimer);
      commitTimersRef.current.delete(id);
    }
  }, []);

  const dismissToast = useCallback(
    (id: string) => {
      clearTimers(id);
      setToasts((prev) => prev.filter((item) => item.id !== id));
    },
    [clearTimers],
  );

  const toast = useCallback(
    (input: ToastInput) => {
      counterRef.current += 1;
      const id = `nala-toast-${counterRef.current}`;
      const durationMs = input.durationMs ?? 4200;

      const item: ToastItem = {
        id,
        title: input.title,
        description: input.description,
        tone: input.tone ?? 'info',
        durationMs,
        action: input.action,
        showProgress: Boolean(input.action && durationMs > 0),
      };

      setToasts((prev) => [...prev.slice(-3), item]);

      if (durationMs > 0) {
        const timer = setTimeout(() => {
          dismissToast(id);
        }, durationMs);
        dismissTimersRef.current.set(id, timer);
      }

      return id;
    },
    [dismissToast],
  );

  const scheduleUndoableAction = useCallback(
    ({ label, description, delayMs = 5000, onCommit, onUndo }: UndoableActionInput) => {
      counterRef.current += 1;
      const id = `nala-undo-${counterRef.current}`;
      let undone = false;

      const item: ToastItem = {
        id,
        title: label,
        description: description ?? 'Tindakan akan disimpan dalam beberapa detik.',
        tone: 'warning',
        durationMs: delayMs,
        showProgress: true,
        action: {
          label: 'Urungkan',
          onClick: () => {
            if (undone) return;
            undone = true;
            clearTimers(id);
            setToasts((prev) => prev.filter((t) => t.id !== id));
            onUndo?.();
            toast({
              title: 'Tindakan dibatalkan',
              tone: 'info',
              durationMs: 2500,
            });
          },
        },
      };

      setToasts((prev) => [...prev.slice(-3), item]);

      const commitTimer = setTimeout(async () => {
        commitTimersRef.current.delete(id);
        setToasts((prev) => prev.filter((t) => t.id !== id));
        if (undone) return;
        try {
          await onCommit();
        } catch {
          toast({
            title: 'Gagal menyimpan tindakan',
            description: 'Silakan coba lagi.',
            tone: 'error',
          });
        }
      }, delayMs);

      commitTimersRef.current.set(id, commitTimer);
      return id;
    },
    [clearTimers, toast],
  );

  useEffect(() => {
    const dismissMap = dismissTimersRef.current;
    const commitMap = commitTimersRef.current;
    return () => {
      for (const timer of dismissMap.values()) clearTimeout(timer);
      for (const timer of commitMap.values()) clearTimeout(timer);
      dismissMap.clear();
      commitMap.clear();
    };
  }, []);

  const value = useMemo<ToastContextValue>(
    () => ({ toast, dismissToast, scheduleUndoableAction }),
    [toast, dismissToast, scheduleUndoableAction],
  );

  return (
    <ToastContext.Provider value={value}>
      {children}

      <div
        aria-live="polite"
        aria-atomic="false"
        className="pointer-events-none fixed right-4 bottom-24 left-4 z-50 flex flex-col items-end gap-2.5 min-[900px]:bottom-6 min-[900px]:left-auto"
      >
        {toasts.map((item) => {
          const style = TONE_STYLES[item.tone];
          return (
            <div
              key={item.id}
              role={item.tone === 'error' ? 'alert' : 'status'}
              className={[
                'animate-nala-pop-in pointer-events-auto relative w-full max-w-[390px] overflow-hidden rounded-[16px] border bg-[var(--surface)] p-3.5 text-[var(--ink)] shadow-[var(--shadow-md)]',
                style.border,
              ].join(' ')}
            >
              <div className="flex items-start gap-3">
                <span
                  className={[
                    'mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full',
                    style.iconBg,
                    style.iconColor,
                  ].join(' ')}
                >
                  <ToastIcon tone={item.tone} />
                </span>

                <div className="min-w-0 flex-1">
                  <p className="text-sm font-bold leading-snug text-[var(--ink)]">{item.title}</p>
                  {item.description && (
                    <p className="mt-0.5 text-xs leading-relaxed text-[var(--ink-muted)]">
                      {item.description}
                    </p>
                  )}

                  {item.action && (
                    <div className="mt-2">
                      <button
                        type="button"
                        onClick={() => {
                          item.action?.onClick();
                          dismissToast(item.id);
                        }}
                        className="inline-flex min-h-[36px] items-center gap-1.5 rounded-[10px] border border-[var(--line-strong)] bg-[var(--surface-soft)] px-3 py-1 text-xs font-bold text-[var(--ink)] transition-colors hover:bg-[var(--forest-soft)]"
                      >
                        {item.action.label === 'Urungkan' && (
                          <RotateCcw size={13} strokeWidth={2} aria-hidden="true" />
                        )}
                        <span>{item.action.label}</span>
                      </button>
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => dismissToast(item.id)}
                  aria-label="Tutup notifikasi"
                  className="inline-flex min-h-[36px] min-w-[36px] shrink-0 items-center justify-center rounded-[10px] text-[var(--ink-muted)] hover:bg-[var(--surface-soft)] hover:text-[var(--ink)]"
                >
                  <X size={16} strokeWidth={2} aria-hidden="true" />
                </button>
              </div>

              {item.showProgress && item.durationMs > 0 && (
                <div
                  aria-hidden="true"
                  style={{
                    animation: `nala-toast-progress ${item.durationMs}ms linear forwards`,
                    transformOrigin: 'left center',
                  }}
                  className="absolute inset-x-0 bottom-0 h-1 bg-[var(--forest)]"
                />
              )}
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error('useToast harus digunakan di dalam <ToastProvider>.');
  }
  return ctx;
}
