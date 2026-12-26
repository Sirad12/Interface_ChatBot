import { useId } from 'react';
import Modal from './Modal.jsx';
import { TrashIcon } from './Icons.jsx';
import './ConfirmDialog.css';

export default function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = 'Confirmer',
  cancelLabel = 'Annuler',
  onCancel,
  onConfirm,
}) {
  const titleId = useId();

  return (
    <Modal open={open} onClose={onCancel} title={title} titleId={titleId}>
      <p className="confirm-text">{description}</p>
      <div className="confirm-actions">
        <button type="button" className="btn btn-ghost" onClick={onCancel}>
          {cancelLabel}
        </button>
        <button type="button" className="btn btn-danger" onClick={onConfirm}>
          <TrashIcon size={16} />
          {confirmLabel}
        </button>
      </div>
    </Modal>
  );
}
