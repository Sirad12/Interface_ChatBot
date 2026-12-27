import { useEffect, useRef } from 'react';
import { BookIcon, ChatIcon, ChevronRightIcon, InfoIcon, MoonIcon, PlusIcon, TrashIcon, XIcon } from './Icons.jsx';
import './Sidebar.css';

function startOfDay(date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
}

function formatRelativeTime(timestamp) {
  const date = new Date(timestamp);
  if (Number.isNaN(date.getTime())) return '';
  const days = Math.round((startOfDay(new Date()) - startOfDay(date)) / 86400000);
  if (days <= 0) return date.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
  if (days === 1) return 'Hier';
  if (days < 7) return `${days} j`;
  return date.toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit' });
}

export default function Sidebar({
  conversations,
  activeId,
  open,
  inert = false,
  onClose,
  onNew,
  onOpen,
  onRequestDelete,
  onOpenSources,
  onOpenAbout,
  theme,
  onToggleTheme,
}) {
  const closeButtonRef = useRef(null);
  const isDark = theme === 'dark';

  useEffect(() => {
    if (open) closeButtonRef.current?.focus();
  }, [open]);

  return (
    <aside
      className={`sidebar${open ? ' is-open' : ''}`}
      aria-label="Navigation et historique"
      {...(inert ? { inert: '' } : {})}
    >
      <div className="sidebar-brand">
        <span className="brand-avatar">
          <img src={`${import.meta.env.BASE_URL}mascot/mascot-avatar.png`} alt="" width="46" height="46" />
        </span>
        <div className="brand-text">
          <span className="brand-name">Passeport Assistant</span>
          <span className="brand-subtitle">Assistant intelligent · Sénégal</span>
        </div>
        <button
          ref={closeButtonRef}
          type="button"
          className="icon-btn sidebar-close"
          onClick={onClose}
          aria-label="Fermer le menu"
        >
          <XIcon size={18} />
        </button>
      </div>

      <button type="button" className="new-chat-btn" onClick={onNew}>
        <PlusIcon size={18} />
        Nouvelle discussion
      </button>

      <nav className="sidebar-history" aria-label="Historique des conversations">
        <span className="sidebar-label">Conversations récentes</span>
        {conversations.length > 0 && (
          <ul className="history-list">
            {conversations.map((conversation) => {
              const active = conversation.id === activeId;
              return (
                <li key={conversation.id} className={`history-item${active ? ' is-active' : ''}`}>
                  <button
                    type="button"
                    className="history-open"
                    onClick={() => onOpen(conversation.id)}
                    aria-current={active ? 'true' : undefined}
                    title={conversation.title}
                  >
                    <ChatIcon size={16} className="history-icon" />
                    <span className="history-title">{conversation.title}</span>
                  </button>
                  <span className="history-time">{formatRelativeTime(conversation.updatedAt ?? conversation.createdAt)}</span>
                  <button
                    type="button"
                    className="history-delete"
                    onClick={() => onRequestDelete(conversation)}
                    aria-label={`Supprimer la conversation « ${conversation.title} »`}
                    title="Supprimer la conversation"
                  >
                    <TrashIcon size={15} />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </nav>
      <div className="sidebar-info">
        <span className="sidebar-label">Informations</span>
        <button type="button" className="info-link" onClick={onOpenSources}>
          <BookIcon size={18} className="info-icon" />
          <span>Sources &amp; fiches officielles</span>
          <ChevronRightIcon size={16} className="info-chevron" />
        </button>
        <button type="button" className="info-link" onClick={onOpenAbout}>
          <InfoIcon size={18} className="info-icon" />
          <span>À propos de l’assistant</span>
          <ChevronRightIcon size={16} className="info-chevron" />
        </button>
      </div>

      <div className="sidebar-footer">
        <button
          type="button"
          role="switch"
          aria-checked={isDark}
          className="theme-card"
          onClick={onToggleTheme}
          title={isDark ? 'Passer en thème clair' : 'Passer en thème sombre'}
        >
          <MoonIcon size={18} className="theme-card-icon" />
          <span className="theme-card-label">Mode sombre</span>
          <span className="theme-switch" aria-hidden="true">
            <span className="theme-switch-thumb" />
          </span>
        </button>
      </div>
    </aside>
  );
}
