import React from 'react';
import { AlertTriangle } from 'lucide-react';
import { Modal } from './Modal';

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  danger?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export const ConfirmDialog: React.FC<ConfirmDialogProps> = ({
  open,
  title,
  message,
  confirmLabel = 'Confirm',
  danger = true,
  onConfirm,
  onCancel,
}) => {
  return (
    <Modal open={open} onClose={onCancel} title={title} maxWidthClass="max-w-md">
      <div className="flex items-start gap-3">
        <div
          className={`mt-0.5 rounded-xl p-2.5 ${
            danger ? 'bg-[#E36D6D]/15 text-[#E36D6D]' : 'bg-[#E8B65C]/15 text-[#E8B65C]'
          }`}
        >
          <AlertTriangle size={20} />
        </div>
        <p className="text-sm leading-relaxed text-[var(--text-muted)]">{message}</p>
      </div>
      <div className="mt-6 flex justify-end gap-3">
        <button
          onClick={onCancel}
          className="rounded-xl border border-[var(--border-color)] px-4 py-2 text-sm font-medium text-[var(--text-main)] transition hover:bg-white/5"
        >
          Cancel
        </button>
        <button
          onClick={onConfirm}
          className={`rounded-xl px-4 py-2 text-sm font-semibold transition ${
            danger
              ? 'bg-[#E36D6D] text-white hover:bg-[#d15c5c]'
              : 'bg-[var(--accent-primary)] text-[#090B0F] hover:opacity-90'
          }`}
        >
          {confirmLabel}
        </button>
      </div>
    </Modal>
  );
};
