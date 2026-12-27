import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { AlertIcon, CheckIcon, CopyIcon, PencilIcon, RefreshIcon } from './Icons.jsx';
import MarkdownLite from './MarkdownLite.jsx';
import './Message.css';

const AVATAR_SRC = `${import.meta.env.BASE_URL}mascot/mascot-avatar.png`;
const MAX_EDIT_HEIGHT = 220;

function CopyButton({ text, label = 'Copier la réponse' }) {
  const [copied, setCopied] = useState(false);
  const timerRef = useRef(null);

  useEffect(() => () => window.clearTimeout(timerRef.current), []);

  const copy = async () => {
    let success = false;
    try {
      await navigator.clipboard.writeText(text);
      success = true;
    } catch {
      // Repli pour les contextes non sécurisés (http hors localhost)
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.setAttribute('readonly', '');
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      try {
        success = document.execCommand('copy');
      } catch {
        success = false;
      }
      document.body.removeChild(textarea);
    }

    if (!success) return;
    setCopied(true);
    window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => setCopied(false), 1800);
  };

  return (
    <button type="button" className={`action-btn${copied ? ' is-copied' : ''}`} onClick={copy} aria-label={label}>
      {copied ? <CheckIcon size={15} /> : <CopyIcon size={15} />}
      <span>{copied ? 'Copié !' : 'Copier'}</span>
    </button>
  );
}

function UserMessage({ message, conversationId, isPending, onEdit }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(message.content);
  const editRef = useRef(null);

  useLayoutEffect(() => {
    if (!editing) return;
    const node = editRef.current;
    if (!node) return;
    node.style.height = 'auto';
    node.style.height = `${Math.min(node.scrollHeight, MAX_EDIT_HEIGHT)}px`;
    node.style.overflowY = node.scrollHeight > MAX_EDIT_HEIGHT ? 'auto' : 'hidden';
  }, [editing, draft]);

  useEffect(() => {
    if (!editing) return;
    const node = editRef.current;
    if (!node) return;
    node.focus();
    node.setSelectionRange(node.value.length, node.value.length);
  }, [editing]);

  const startEditing = () => {
    setDraft(message.content);
    setEditing(true);
  };

  const cancel = () => setEditing(false);

  const save = () => {
    if (isPending) return;
    const text = draft.trim();
    if (!text) return;
    if (text === message.content) {
      setEditing(false);
      return;
    }
    if (onEdit(conversationId, message.id, text)) setEditing(false);
  };

  const handleKeyDown = (event) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      cancel();
      return;
    }
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      save();
    }
  };

  if (editing) {
    return (
      <div className="msg-user-wrap msg-user-wrap-editing">
        <form
          className="msg-edit"
          onSubmit={(event) => {
            event.preventDefault();
            save();
          }}
        >
          <textarea
            ref={editRef}
            className="msg-edit-input"
            rows={1}
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={handleKeyDown}
            aria-label="Modifier votre message"
            autoComplete="off"
          />
          <p className="msg-edit-note">La réponse et les échanges suivants seront remplacés.</p>
          <div className="msg-edit-actions">
            <button type="button" className="edit-btn" onClick={cancel} disabled={isPending}>
              Annuler
            </button>
            <button type="submit" className="edit-btn edit-btn-primary" disabled={isPending || draft.trim().length === 0}>
              Enregistrer
            </button>
          </div>
        </form>
      </div>
    );
  }

  return (
    <div className="msg-user-wrap">
      <div className="msg-user">{message.content}</div>
      <div className="msg-actions msg-actions-user">
        <CopyButton text={message.content} label="Copier le message" />
        <button
          type="button"
          className="action-btn"
          onClick={startEditing}
          disabled={isPending}
          aria-label="Modifier le message"
          title={isPending ? 'Patientez, une réponse est en cours…' : 'Modifier le message'}
        >
          <PencilIcon size={15} />
          <span>Modifier</span>
        </button>
      </div>
    </div>
  );
}

export default function Message({ message, conversationId, isPending, onRetry, onEdit }) {
  if (message.role === 'user') {
    return (
      <UserMessage
        message={message}
        conversationId={conversationId}
        isPending={isPending}
        onEdit={onEdit}
      />
    );
  }

  if (message.role === 'error') {
    return (
      <div className="msg-assistant">
        <span className="msg-avatar" aria-hidden="true">
          <img src={AVATAR_SRC} alt="" width="40" height="40" />
        </span>
        <div className="msg-content">
          <div className="error-card" role="alert">
            <span className="error-icon" aria-hidden="true">
              <AlertIcon size={18} />
            </span>
            <div className="error-body">
              <p className="error-title">Je n’ai pas pu obtenir de réponse</p>
              <p className="error-text">{message.content}</p>
              <button
                type="button"
                className="retry-btn"
                onClick={() => onRetry(conversationId, message.id)}
              >
                <RefreshIcon size={15} />
                Réessayer
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="msg-assistant">
      <span className="msg-avatar" aria-hidden="true">
        <img src={AVATAR_SRC} alt="" width="40" height="40" />
      </span>
      <div className="msg-content">
        <div className="msg-bubble">
          <MarkdownLite text={message.content} />
        </div>
        <div className="msg-actions">
          <CopyButton text={message.content} />
        </div>
      </div>
    </div>
  );
}
