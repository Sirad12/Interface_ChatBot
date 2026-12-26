const STORAGE_KEY = 'passeport-assistant:conversations:v1';
const MAX_CONVERSATIONS = 60;

function isMessage(message) {
  if (!message || typeof message !== 'object') return false;
  if (typeof message.id !== 'string' || typeof message.content !== 'string') return false;
  if (message.role === 'user') return true;
  if (message.role === 'assistant') return true;
  if (message.role === 'error') return typeof message.question === 'string';
  return false;
}

function isConversation(conversation) {
  return (
    conversation &&
    typeof conversation.id === 'string' &&
    typeof conversation.title === 'string' &&
    typeof conversation.createdAt === 'number' &&
    typeof conversation.updatedAt === 'number' &&
    Array.isArray(conversation.messages) &&
    conversation.messages.every(isMessage)
  );
}

export function loadConversations() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isConversation).sort((a, b) => b.updatedAt - a.updatedAt);
  } catch {
    return [];
  }
}

export function saveConversations(conversations) {
  try {
    const ordered = [...conversations].sort((a, b) => b.updatedAt - a.updatedAt).slice(0, MAX_CONVERSATIONS);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(ordered));
  } catch {
    // Stockage indisponible ou plein : la conversation reste utilisable en mémoire.
  }
}
