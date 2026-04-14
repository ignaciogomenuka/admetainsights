import { useToasts } from '../../context/ToastContext';
import type { ToastVariant } from '../../context/ToastContext';

const VARIANT_STYLES: Record<ToastVariant, { wrapper: string; icon: string; iconPath: string }> = {
  success: {
    wrapper: 'bg-zinc-900 border-emerald-500/30 shadow-modal',
    icon: 'text-emerald-400',
    iconPath: 'M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z',
  },
  error: {
    wrapper: 'bg-zinc-900 border-red-500/30 shadow-modal',
    icon: 'text-red-400',
    iconPath: 'M10 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2m7-2a9 9 0 11-18 0 9 9 0 0118 0z',
  },
  warning: {
    wrapper: 'bg-zinc-900 border-amber-500/30 shadow-modal',
    icon: 'text-amber-400',
    iconPath: 'M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z',
  },
  info: {
    wrapper: 'bg-zinc-900 border-blue-500/30 shadow-modal',
    icon: 'text-blue-400',
    iconPath: 'M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z',
  },
};

export default function ToastContainer() {
  const toasts = useToasts();

  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 pointer-events-none"
    >
      {toasts.map(t => {
        const styles = VARIANT_STYLES[t.variant];
        return (
          <div
            key={t.id}
            role="alert"
            className={`flex items-center gap-3 px-4 py-3 rounded-xl border text-sm font-medium text-zinc-100 min-w-[260px] max-w-sm pointer-events-auto animate-in fade-in slide-in-from-bottom-2 duration-200 ${styles.wrapper}`}
          >
            <svg className={`w-4 h-4 flex-shrink-0 ${styles.icon}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={styles.iconPath} />
            </svg>
            <span className="text-zinc-200 text-sm">{t.message}</span>
          </div>
        );
      })}
    </div>
  );
}
