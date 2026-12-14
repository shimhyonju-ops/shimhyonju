import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { useStore } from '../hooks/useStore';

export function ToastContainer() {
  const { toasts, dismissToast } = useStore();

  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="fixed bottom-5 right-5 z-50 flex flex-col gap-2.5 max-w-sm w-full pointer-events-none px-4 sm:px-0"
    >
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className="pointer-events-auto flex items-start gap-3 border border-[#D8CEBE] bg-[#FAF8F5] px-4 py-3 text-sm text-[#231B15] shadow-md"
        >
          {toast.tone === 'success' && <CheckCircle2 className="h-4 w-4 text-[#3F5347] mt-0.5 shrink-0" />}
          {toast.tone === 'error' && <AlertCircle className="h-4 w-4 text-[#7F342D] mt-0.5 shrink-0" />}
          {toast.tone === 'info' && <Info className="h-4 w-4 text-[#785A3C] mt-0.5 shrink-0" />}
          <span className="flex-1 leading-snug">{toast.message}</span>
          <button
            type="button"
            onClick={() => dismissToast(toast.id)}
            aria-label="Закрыть уведомление"
            className="text-[#766658] hover:text-[#231B15] transition-colors shrink-0"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      ))}
    </div>
  );
}
