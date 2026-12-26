import { useCallback, useEffect, useState } from 'react';
import Sidebar from './components/Sidebar.jsx';
import { MenuIcon } from './components/Icons.jsx';
import ChatPanel from './components/ChatPanel.jsx';
import Composer from './components/Composer.jsx';
import AboutDialog from './components/AboutDialog.jsx';
import SourcesDialog from './components/SourcesDialog.jsx';
import ConfirmDialog from './components/ConfirmDialog.jsx';
import { useConversations } from './hooks/useConversations.js';
import { useMediaQuery } from './hooks/useMediaQuery.js';
import { useTheme } from './hooks/useTheme.js';
import './App.css';

export default function App() {
  const { theme, toggleTheme } = useTheme();
  const isMobile = useMediaQuery('(max-width: 960px)');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sourcesOpen, setSourcesOpen] = useState(false);
  const [aboutOpen, setAboutOpen] = useState(false);
  const [pendingDeletion, setPendingDeletion] = useState(null);

  const {
    conversations,
    activeConversation,
    isPending,
    sendMessage,
    retryMessage,
    editMessage,
    startNewConversation,
    openConversation,
    deleteConversation,
  } = useConversations();

  useEffect(() => {
    if (!isMobile) setSidebarOpen(false);
  }, [isMobile]);

  useEffect(() => {
    if (!sidebarOpen) return undefined;
    const onKeyDown = (event) => {
      if (event.key === 'Escape') setSidebarOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [sidebarOpen]);

  const closeSidebar = useCallback(() => setSidebarOpen(false), []);

  const handleNew = useCallback(() => {
    startNewConversation();
    setSidebarOpen(false);
  }, [startNewConversation]);

  const handleOpen = useCallback(
    (id) => {
      openConversation(id);
      setSidebarOpen(false);
    },
    [openConversation],
  );

  const handleOpenSources = useCallback(() => {
    setSourcesOpen(true);
    setSidebarOpen(false);
  }, []);

  const handleOpenAbout = useCallback(() => {
    setAboutOpen(true);
    setSidebarOpen(false);
  }, []);

  const handleConfirmDelete = useCallback(() => {
    if (pendingDeletion) deleteConversation(pendingDeletion.id);
    setPendingDeletion(null);
  }, [pendingDeletion, deleteConversation]);

  return (
    <div className="app">
      <Sidebar
        conversations={conversations}
        activeId={activeConversation?.id ?? null}
        open={sidebarOpen}
        inert={isMobile && !sidebarOpen}
        onClose={closeSidebar}
        onNew={handleNew}
        onOpen={handleOpen}
        onRequestDelete={setPendingDeletion}
        onOpenSources={handleOpenSources}
        onOpenAbout={handleOpenAbout}
        theme={theme}
        onToggleTheme={toggleTheme}
      />

      {isMobile && sidebarOpen && <div className="drawer-backdrop" onClick={closeSidebar} aria-hidden="true" />}

      <div className="main">
        <div className="main-decor" aria-hidden="true">
          <span className="decor-dots decor-dots-tr" />
          <span className="decor-dots decor-dots-ml" />
          <span className="decor-dots decor-dots-br" />
        </div>
        {isMobile && (
          <button
            type="button"
            className="main-menu-btn"
            onClick={() => setSidebarOpen(true)}
            aria-label="Ouvrir le menu"
          >
            <MenuIcon size={20} />
          </button>
        )}
        <ChatPanel
          conversation={activeConversation}
          isPending={isPending}
          onAsk={sendMessage}
          onRetry={retryMessage}
          onEdit={editMessage}
        />
        <Composer disabled={isPending} onSend={sendMessage} />
      </div>

      <SourcesDialog open={sourcesOpen} onClose={() => setSourcesOpen(false)} />
      <AboutDialog open={aboutOpen} onClose={() => setAboutOpen(false)} />

      <ConfirmDialog
        open={pendingDeletion !== null}
        title="Supprimer cette conversation ?"
        description={
          pendingDeletion
            ? `« ${pendingDeletion.title} » sera définitivement effacée de cet appareil, avec ses messages.`
            : ''
        }
        confirmLabel="Supprimer"
        onCancel={() => setPendingDeletion(null)}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
