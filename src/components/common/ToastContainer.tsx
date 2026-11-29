import { CheckCircle2, Info, AlertTriangle, XCircle, X } from 'lucide-react';
import { useToast } from '../../hooks/useToast';
import { cn } from '../../utils/cn';

export function ToastContainer() {
  const { toasts, dismissToast } = useToast();

  if (toasts.length === 0) return null;

  return (
    <div
      className="fixed top-4 right-4 z-[60] flex flex-col gap-2 w-[calc(100%-2rem)] max-w-sm pointer-events-none"
      aria-live="polite"
    >
      {toasts.map((toast) => {
        const Icon =
          toast.variant === 'error'
            ? XCircle
            : toast.variant === 'warning'
              ? AlertTriangle
              : toast.variant === 'info'
                ? Info
                : CheckCircle2;

        const iconColor =
          toast.variant === 'error'
            ? 'text-rose-600'
            : toast.variant === 'warning'
              ? 'text-amber-600'
              : toast.variant === 'info'
                ? 'text-[#E60073]'
                : 'text-emerald-600';

        return (
          <div
            key={toast.id}
            className={cn(
              'pointer-events-auto flex items-start gap-3 bg-white border rounded-2xl px-4 py-3 shadow-lg',
              toast.variant === 'error' ? 'border-rose-200' : 'border-[#F3D2E3]'
            )}
          >
            <Icon className={cn('w-5 h-5 shrink-0 mt-0.5', iconColor)} />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-[#1D1219] leading-snug">{toast.title}</p>
              {toast.description && (
                <p className="text-xs text-[#665560] mt-0.5 leading-relaxed">{toast.description}</p>
              )}
            </div>
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              className="p-1 text-[#8A7582] hover:text-[#1D1219] transition-colors shrink-0"
              aria-label="Close notification"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
