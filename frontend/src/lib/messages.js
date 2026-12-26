export function createId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function makeTitle(question) {
  const clean = question.replace(/\s+/g, ' ').trim();
  const limit = 46;
  if (clean.length <= limit) return clean;
  const cut = clean.slice(0, limit);
  const lastSpace = cut.lastIndexOf(' ');
  return `${(lastSpace > 24 ? cut.slice(0, lastSpace) : cut).trimEnd()}…`;
}

export function createUserMessage(content) {
  return { id: createId(), role: 'user', content, createdAt: Date.now() };
}

export function createAssistantMessage(content) {
  return { id: createId(), role: 'assistant', content, createdAt: Date.now() };
}

export function createErrorMessage(content, question) {
  return { id: createId(), role: 'error', content, question, createdAt: Date.now() };
}
