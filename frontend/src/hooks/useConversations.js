import { useCallback, useEffect, useMemo, useState } from 'react';
import { askAssistant, AssistantError } from '../lib/api.js';
import {
  createAssistantMessage,
  createErrorMessage,
  createId,
  createUserMessage,
  makeTitle,
} from '../lib/messages.js';
import { loadConversations, saveConversations } from '../lib/storage.js';

// Mémoire courte : les 3 derniers échanges (6 messages) accompagnent la question
const HISTORY_LIMIT = 6;

function buildHistorique(messages) {
  return messages
    .filter((message) => message.role === 'user' || message.role === 'assistant')
    .slice(-HISTORY_LIMIT)
    .map((message) => ({ role: message.role, contenu: message.content }));
}

export function useConversations() {
  const [conversations, setConversations] = useState(loadConversations);
  const [activeId, setActiveId] = useState(null);
  const [pendingIds, setPendingIds] = useState(() => new Set());

  useEffect(() => {
    saveConversations(conversations);
  }, [conversations]);

  const activeConversation = useMemo(
    () => conversations.find((conversation) => conversation.id === activeId) ?? null,
    [conversations, activeId],
  );

  const markPending = useCallback((id, pending) => {
    setPendingIds((current) => {
      const next = new Set(current);
      if (pending) next.add(id);
      else next.delete(id);
      return next;
    });
  }, []);

  const appendMessage = useCallback((conversationId, message) => {
    setConversations((current) =>
      current
        .map((conversation) =>
          conversation.id === conversationId
            ? { ...conversation, updatedAt: Date.now(), messages: [...conversation.messages, message] }
            : conversation,
        )
        .sort((a, b) => b.updatedAt - a.updatedAt),
    );
  }, []);

  const requestAnswer = useCallback(
    async (conversationId, question, historique = []) => {
      markPending(conversationId, true);
      try {
        const reponse = await askAssistant(question, { historique });
        appendMessage(conversationId, createAssistantMessage(reponse));
      } catch (error) {
        const detail =
          error instanceof AssistantError
            ? error.message
            : 'Une erreur inattendue est survenue. Réessayez dans un instant.';
        appendMessage(conversationId, createErrorMessage(detail, question));
      } finally {
        markPending(conversationId, false);
      }
    },
    [appendMessage, markPending],
  );

  const sendMessage = useCallback(
    (rawText) => {
      const question = rawText.trim();
      if (!question || pendingIds.has(activeId)) return;

      const historique = buildHistorique(activeConversation?.messages ?? []);
      let conversationId = activeId;
      if (!conversationId) {
        conversationId = createId();
        const now = Date.now();
        const conversation = {
          id: conversationId,
          title: makeTitle(question),
          createdAt: now,
          updatedAt: now,
          messages: [createUserMessage(question)],
        };
        setConversations((current) => [conversation, ...current]);
        setActiveId(conversationId);
      } else {
        appendMessage(conversationId, createUserMessage(question));
      }

      requestAnswer(conversationId, question, historique);
    },
    [activeConversation, activeId, pendingIds, appendMessage, requestAnswer],
  );

  const retryMessage = useCallback(
    (conversationId, errorMessageId) => {
      if (pendingIds.has(conversationId)) return;
      const conversation = conversations.find((item) => item.id === conversationId);
      const errorMessage = conversation?.messages.find(
        (message) => message.id === errorMessageId && message.role === 'error',
      );
      if (!errorMessage) return;

      // La question en échec juste avant l'erreur est renvoyée à part : on l'exclut de l'historique
      const errorIndex = conversation.messages.findIndex((message) => message.id === errorMessageId);
      const before = conversation.messages.slice(0, errorIndex);
      if (before[before.length - 1]?.role === 'user') before.pop();
      const historique = buildHistorique(before);

      setConversations((current) =>
        current.map((item) =>
          item.id === conversationId
            ? { ...item, messages: item.messages.filter((message) => message.id !== errorMessageId) }
            : item,
        ),
      );
      requestAnswer(conversationId, errorMessage.question, historique);
    },
    [conversations, pendingIds, requestAnswer],
  );

  // Modifie un message de l'utilisateur puis régénère la réponse ;
  // les messages suivants (réponses et échanges ultérieurs) sont remplacés.
  const editMessage = useCallback(
    (conversationId, messageId, rawText) => {
      const text = rawText.trim();
      if (!text || pendingIds.has(conversationId)) return false;

      const conversation = conversations.find((item) => item.id === conversationId);
      const index = conversation?.messages.findIndex((m) => m.id === messageId && m.role === 'user') ?? -1;
      if (index === -1) return false;

      const historique = buildHistorique(conversation.messages.slice(0, index));

      setConversations((current) =>
        current
          .map((item) => {
            if (item.id !== conversationId) return item;
            const messages = item.messages.slice(0, index + 1);
            messages[index] = { ...messages[index], content: text };
            return {
              ...item,
              title: index === 0 ? makeTitle(text) : item.title,
              updatedAt: Date.now(),
              messages,
            };
          })
          .sort((a, b) => b.updatedAt - a.updatedAt),
      );
      requestAnswer(conversationId, text, historique);
      return true;
    },
    [conversations, pendingIds, requestAnswer],
  );

  const startNewConversation = useCallback(() => setActiveId(null), []);

  const openConversation = useCallback((id) => setActiveId(id), []);

  const deleteConversation = useCallback((id) => {
    setConversations((current) => current.filter((conversation) => conversation.id !== id));
    setActiveId((current) => (current === id ? null : current));
  }, []);

  return {
    conversations,
    activeConversation,
    isPending: pendingIds.has(activeId),
    sendMessage,
    retryMessage,
    editMessage,
    startNewConversation,
    openConversation,
    deleteConversation,
  };
}
