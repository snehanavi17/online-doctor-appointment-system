import { CheckCircle2, Info, AlertCircle, X } from 'lucide-react';
import { useClinic } from '../store/ClinicContext';

export function ToastContainer() {
  const { toasts, dismissToast } = useClinic();
  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="fixed bottom-5 right-5 z-50 flex flex-col gap-2 max-w-sm w-[calc(100vw-2.5rem)]"
    >
      {toasts.map((toast) => {
        const Icon =
          toast.tone === 'error'
            ? AlertCircle
            : toast.tone === 'info'
              ? Info
              : CheckCircle2;
        const iconColor =
          toast.tone === 'error'
            ? 'text-red-700'
            : toast.tone === 'info'
              ? 'text-[#0B6B6B]'
              : 'text-emerald-700';

        return (
          <div
            key={toast.id}
            className="flex items-start gap-3 bg-white border border-[#CBD5DC] rounded-lg px-4 py-3 shadow-sm text-sm text-[#0F2933]"
          >
            <Icon className={`w-4 h-4 mt-0.5 shrink-0 ${iconColor}`} />
            <p className="flex-1 leading-snug">{toast.message}</p>
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              aria-label="Dismiss notification"
              className="text-[#6E828B] hover:text-[#0F2933] transition-colors shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
