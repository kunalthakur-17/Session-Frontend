export const API_BASE_URL = (
  import.meta.env.VITE_API_URL || 'http://localhost:8001'
).replace(/\/+$/, '');

export function getWsUrl(sessionId) {
  const wsBase = API_BASE_URL.replace(/^http/i, 'ws');
  return `${wsBase}/ws/${encodeURIComponent(sessionId)}`;
}

async function request(path, options = {}) {
  const res = await fetch(`${API_BASE_URL}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
    ...options,
  });

  if (!res.ok) {
    let detail = `Request failed (${res.status})`;
    try {
      const data = await res.json();
      if (data?.detail) {
        detail = typeof data.detail === 'string' ? data.detail : JSON.stringify(data.detail);
      }
    } catch {
      // keep default detail
    }
    throw new Error(detail);
  }

  return res.json();
}

export const api = {
  health: () => request('/api/health'),

  stats: () => request('/api/stats'),

  registerAccount: ({ sessionId, displayName, boxPublicKey, signPublicKey }) =>
    request('/api/accounts', {
      method: 'POST',
      body: JSON.stringify({
        session_id: sessionId,
        display_name: displayName || 'Anonymous',
        box_public_key: boxPublicKey,
        sign_public_key: signPublicKey,
      }),
    }),

  listAccounts: () => request('/api/accounts'),

  getAccount: (sessionId) => request(`/api/accounts/${encodeURIComponent(sessionId)}`),

  sendMessage: ({ senderId, recipientId, ciphertext, nonce, ttlSeconds, clientMsgId }) =>
    request('/api/messages', {
      method: 'POST',
      body: JSON.stringify({
        sender_id: senderId,
        recipient_id: recipientId,
        ciphertext,
        nonce,
        ttl_seconds: ttlSeconds || null,
        client_msg_id: clientMsgId || null,
      }),
    }),

  markMessageRead: (messageId, readerId) =>
    request(`/api/messages/${encodeURIComponent(messageId)}/read`, {
      method: 'POST',
      body: JSON.stringify({ reader_id: readerId }),
    }),

  toggleReaction: (messageId, reactorId, emoji) =>
    request(`/api/messages/${encodeURIComponent(messageId)}/reactions`, {
      method: 'POST',
      body: JSON.stringify({ reactor_id: reactorId, emoji }),
    }),

  getMessages: (sessionId, peerId = null) => {
    const query = peerId ? `?peer_id=${encodeURIComponent(peerId)}` : '';
    return request(`/api/messages/${encodeURIComponent(sessionId)}${query}`);
  },

  deleteConversation: (sessionId, peerId) =>
    request(
      `/api/messages/${encodeURIComponent(sessionId)}/conversation/${encodeURIComponent(peerId)}`,
      { method: 'DELETE' }
    ),
};
