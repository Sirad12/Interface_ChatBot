const API_BASE = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');

export class AssistantError extends Error {
  constructor(code, message) {
    super(message);
    this.name = 'AssistantError';
    this.code = code;
  }
}

/**
 * Envoie une question au backend RAG (POST /chat) et retourne le texte de la réponse.
 * `historique` : derniers échanges [{ role: 'user' | 'assistant', contenu }] pour que
 * les questions de suivi (« et pour les mineurs ? ») soient comprises.
 */
export async function askAssistant(question, { signal, historique = [] } = {}) {
  let response;
  try {
    response = await fetch(`${API_BASE}/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ question, historique }),
      signal,
    });
  } catch (error) {
    if (error?.name === 'AbortError') throw error;
    throw new AssistantError(
      'network',
      "Impossible de joindre le serveur de l'assistant. Vérifiez votre connexion puis réessayez.",
    );
  }

  if (!response.ok) {
    throw new AssistantError(
      'http',
      `Le serveur de l'assistant a rencontré une erreur (code ${response.status}). Réessayez dans un instant.`,
    );
  }

  let data;
  try {
    data = await response.json();
  } catch {
    throw new AssistantError('invalid', 'La réponse du serveur est illisible. Réessayez dans un instant.');
  }

  const reponse = typeof data?.reponse === 'string' ? data.reponse.trim() : '';
  if (!reponse) {
    throw new AssistantError('invalid', "L'assistant n'a renvoyé aucune réponse. Réessayez dans un instant.");
  }

  return reponse;
}
