import { useCallback, useEffect, useRef } from 'react';
import WelcomeScreen from './WelcomeScreen.jsx';
import MessageList from './MessageList.jsx';
import './ChatPanel.css';

export default function ChatPanel({ conversation, isPending, onAsk, onRetry, onEdit }) {
  const scrollRef = useRef(null);
  const lastConversationId = useRef(conversation?.id ?? null);
  const messages = conversation?.messages ?? [];
  const hasMessages = messages.length > 0;

  const scrollToBottom = useCallback((smooth) => {
    const node = scrollRef.current;
    if (!node) return;
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    node.scrollTo({ top: node.scrollHeight, behavior: smooth && !reduceMotion ? 'smooth' : 'auto' });
  }, []);

  // Instantané au changement de conversation, doux à l'arrivée d'un message ou de l'indicateur de génération
  useEffect(() => {
    const currentId = conversation?.id ?? null;
    const changed = lastConversationId.current !== currentId;
    lastConversationId.current = currentId;
    if (changed) scrollToBottom(false);
    else if (hasMessages || isPending) scrollToBottom(true);
  }, [conversation?.id, messages.length, isPending, hasMessages, scrollToBottom]);

  return (
    <main className="chat-panel" ref={scrollRef} aria-label="Conversation">
      {hasMessages ? (
        <MessageList
          key={conversation.id}
          conversation={conversation}
          isPending={isPending}
          onRetry={onRetry}
          onEdit={onEdit}
        />
      ) : (
        <WelcomeScreen onAsk={onAsk} />
      )}
    </main>
  );
}
