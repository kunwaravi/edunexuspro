import React from 'react';
import { AlertTriangle, X } from 'lucide-react';
import Dialog from './Dialog';

/**
 * Standard ConfirmDialog (Phase 5) — replaces window.confirm for
 * destructive / consequential actions. Promise-driven via useUI().confirmDialog.
 *
 * Built on the shared Dialog primitive (M-042), which provides the accessible
 * dialog shell (role/aria-modal, focus trap, scroll lock, Esc, busy lock).
 */
interface ConfirmDialogProps {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

const ConfirmDialog: React.FC<ConfirmDialogProps> = ({
  open,
  title,
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  danger = false,
  busy = false,
  onConfirm,
  onCancel,
}) => {
  return (
    <Dialog
      open={open}
      onClose={onCancel}
      title={title}
      size="sm"
      busy={busy}
      zIndex={60}
      className="bg-nx-surface border-nx-border rounded-nx-dialog"
    >
      <div className="flex items-start justify-between px-5 py-4 border-b border-nx-border">
        <div className="flex items-center gap-2.5">
          <span className={`p-1.5 rounded-nx-control ${danger ? 'bg-nx-danger/10 text-nx-danger' : 'bg-nx-warning/10 text-nx-warning'}`}>
            <AlertTriangle size={16} aria-hidden="true" />
          </span>
          <h3 className="text-sm font-extrabold text-nx-text">{title}</h3>
        </div>
        <button
          type="button"
          onClick={onCancel}
          disabled={busy}
          className="p-1 rounded-nx-control text-nx-text-subtle hover:text-nx-text hover:bg-nx-raised transition-colors disabled:opacity-50"
          aria-label="Close dialog"
        >
          <X size={16} aria-hidden="true" />
        </button>
      </div>

      <div className="px-5 py-4">
        <p className="text-sm text-nx-text-muted leading-relaxed">{message}</p>
      </div>

      <div className="px-5 py-4 border-t border-nx-border flex justify-end gap-2.5">
        <button
          type="button"
          onClick={onCancel}
          disabled={busy}
          data-dialog-autofocus
          className="px-4 py-2 rounded-nx-control border border-nx-border-strong text-nx-text hover:bg-nx-raised text-xs font-bold transition-colors disabled:opacity-50"
        >
          {cancelLabel}
        </button>
        <button
          type="button"
          onClick={onConfirm}
          disabled={busy}
          className={`px-4 py-2 rounded-nx-control text-xs font-bold transition-colors disabled:opacity-50 ${
            danger
              ? 'bg-nx-danger text-nx-on-danger hover:brightness-110'
              : 'bg-nx-success text-nx-on-success hover:brightness-110'
          }`}
        >
          {confirmLabel}
        </button>
      </div>
    </Dialog>
  );
};

export default ConfirmDialog;
