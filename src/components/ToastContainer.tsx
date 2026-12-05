import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';

export type ToastType = 'success' | 'error' | 'info';

export interface ToastItem {
  id: string;
  type: ToastType;
  title: string;
  message?: string;
}

interface ToastContainerProps {
  toasts: ToastItem[];
  onDismiss: (id: string) => void;
}

export function ToastContainer({ toasts, onDismiss }: ToastContainerProps) {
  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed top-4 right-4 left-4 z-[100] flex flex-col items-end gap-2.5 sm:left-auto sm:w-96"
    >
      {toasts.map((toast) => {
        const styles =
          toast.type === 'success'
            ? {
                wrap: 'border-emerald-200 bg-white text-slate-900 shadow-lg shadow-emerald-950/5 dark:border-emerald-900 dark:bg-slate-900 dark:text-slate-100',
                iconWrap: 'bg-emerald-100 text-emerald-600 dark:bg-emerald-950 dark:text-emerald-400',
                bar: 'bg-emerald-500',
                Icon: CheckCircle2,
              }
            : toast.type === 'error'
            ? {
                wrap: 'border-rose-200 bg-white text-slate-900 shadow-lg shadow-rose-950/5 dark:border-rose-900 dark:bg-slate-900 dark:text-slate-100',
                iconWrap: 'bg-rose-100 text-rose-600 dark:bg-rose-950 dark:text-rose-400',
                bar: 'bg-rose-500',
                Icon: AlertCircle,
              }
            : {
                wrap: 'border-indigo-200 bg-white text-slate-900 shadow-lg shadow-indigo-950/5 dark:border-indigo-900 dark:bg-slate-900 dark:text-slate-100',
                iconWrap: 'bg-indigo-100 text-indigo-600 dark:bg-indigo-950 dark:text-indigo-400',
                bar: 'bg-indigo-500',
                Icon: Info,
              };

        const Icon = styles.Icon;

        return (
          <div
            key={toast.id}
            role="status"
            className={`pointer-events-auto relative w-full overflow-hidden rounded-2xl border p-3.5 pr-9 transition-all duration-200 ${styles.wrap}`}
          >
            <div className={`absolute top-0 bottom-0 left-0 w-1 ${styles.bar}`} />
            <div className="flex items-start gap-3 pl-1">
              <div
                className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-xl ${styles.iconWrap}`}
              >
                <Icon className="h-4 w-4" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold text-slate-900 dark:text-slate-100">{toast.title}</p>
                {toast.message && (
                  <p className="mt-0.5 text-[11px] leading-relaxed text-slate-600 dark:text-slate-300">
                    {toast.message}
                  </p>
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={() => onDismiss(toast.id)}
              aria-label="Tutup notifikasi"
              className="absolute top-2.5 right-2.5 rounded-lg p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
