import React from 'react';
import { AlertTriangle, X } from 'lucide-react';
import { ModalShell } from '../common/ModalShell';

export interface ConfirmActionModalProps {
  isOpen: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
  busy?: boolean;
  onConfirm: () => void | Promise<void>;
  onCancel: () => void;
}

export const ConfirmActionModal: React.FC<ConfirmActionModalProps> = ({
  isOpen,
  title,
  description,
  confirmLabel = '確認執行',
  cancelLabel = '取消',
  danger = true,
  busy = false,
  onConfirm,
  onCancel,
}) => {
  return (
    <ModalShell
      isOpen={isOpen}
      onClose={onCancel}
      layer="critical"
      maxWidth="460px"
      ariaLabel={title}
      contentStyle={{
        background: '#0f172a',
        border: danger ? '1px solid rgba(239, 68, 68, 0.45)' : '1px solid rgba(148, 163, 184, 0.25)',
        borderRadius: '14px',
        padding: '20px',
        color: '#f8fafc',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '12px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <AlertTriangle size={20} color={danger ? '#f87171' : '#38bdf8'} aria-hidden="true" />
          <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: 700 }}>{title}</h3>
        </div>
        <button
          type="button"
          className="cockpit-btn cockpit-btn--ghost"
          aria-label="關閉確認視窗"
          onClick={onCancel}
          disabled={busy}
        >
          <X size={16} aria-hidden="true" />
        </button>
      </div>
      <p style={{ margin: '12px 0 18px', fontSize: '0.86rem', color: '#cbd5e1', lineHeight: 1.55 }}>
        {description}
      </p>
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
        <button type="button" className="cockpit-btn" onClick={onCancel} disabled={busy}>
          {cancelLabel}
        </button>
        <button
          type="button"
          className={`cockpit-btn ${danger ? 'cockpit-btn--danger' : 'cockpit-btn--primary'}`}
          onClick={onConfirm}
          disabled={busy}
          data-testid="confirm-modal-submit"
        >
          {confirmLabel}
        </button>
      </div>
    </ModalShell>
  );
};
