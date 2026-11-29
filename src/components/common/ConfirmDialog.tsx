import { AlertTriangle, CheckCircle2, Loader2 } from 'lucide-react';
import { Modal } from './Modal';
import { cn } from '../../utils/cn';

interface ConfirmDialogProps {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void | Promise<void>;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: 'danger' | 'primary' | 'success';
  loading?: boolean;
}

export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel = 'নিশ্চিত করুন',
  cancelLabel = 'বাতিল',
  tone = 'primary',
  loading = false,
}: ConfirmDialogProps) {
  return (
    <Modal open={open} onClose={loading ? () => {} : onClose} title={title} maxWidthClass="max-w-md">
      <div className="space-y-5">
        <div className="flex items-start gap-3.5">
          <div
            className={cn(
              'w-10 h-10 rounded-xl flex items-center justify-center shrink-0',
              tone === 'danger' && 'bg-rose-50 text-rose-700',
              tone === 'primary' && 'bg-[#FFF0F7] text-[#E60073]',
              tone === 'success' && 'bg-emerald-50 text-emerald-700'
            )}
          >
            {tone === 'success' ? (
              <CheckCircle2 className="w-5 h-5" />
            ) : (
              <AlertTriangle className="w-5 h-5" />
            )}
          </div>
          <p className="text-sm text-[#523E49] leading-relaxed">{description}</p>
        </div>

        <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-[#F4DCE8]">
          <button
            type="button"
            disabled={loading}
            onClick={onClose}
            className="min-h-[44px] px-4 rounded-xl border border-[#EAD0DE] text-xs font-semibold text-[#54414C] hover:bg-[#FFF5FA] disabled:opacity-50 whitespace-nowrap"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={onConfirm}
            className={cn(
              'min-h-[44px] px-5 rounded-xl text-xs font-bold text-white inline-flex items-center gap-1.5 disabled:opacity-60 transition-transform active:scale-[0.98] whitespace-nowrap',
              tone === 'danger' && 'bg-rose-600 hover:bg-rose-700',
              tone === 'primary' && 'brand-gradient hover:brightness-105',
              tone === 'success' && 'bg-emerald-600 hover:bg-emerald-700'
            )}
          >
            {loading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            <span>{confirmLabel}</span>
          </button>
        </div>
      </div>
    </Modal>
  );
}
