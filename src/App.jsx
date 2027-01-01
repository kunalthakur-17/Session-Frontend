import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Onboarding from './components/Onboarding';
import Sidebar from './components/Sidebar';
import ChatWindow from './components/ChatWindow';
import ProfileModal from './components/ProfileModal';
import { api, getWsUrl } from './lib/api';
import { decryptMessage, encryptMessage, shortSessionId } from './lib/crypto';
import { loadMuted, playMessageChime, saveMuted } from './lib/notifications';
import {
  clearIdentity,
  loadContacts,
  loadIdentity,
  saveContacts,
  saveIdentity,
} from './lib/storage';

function decodeEnvelope(envelope, identity) {
  const myId = identity.sessionId;
  const isMine = envelope.sender_id === myId;
  const peerId = isMine ? envelope.recipient_id : envelope.sender_id;
  const decrypted = decryptMessage(
    envelope.ciphertext,
    envelope.nonce,
    peerId,
    identity.boxSecretKey
  );

  return {
    id: envelope.id,
    clientMsgId: envelope.client_msg_id,
    senderId: envelope.sender_id,
    recipientId: envelope.recipient_id,
    peerId,
    ciphertext: envelope.ciphertext,
    nonce: envelope.nonce,
    text: decrypted ?? '[Unable to decrypt message]',
    decryptionFailed: decrypted === null,
    timestamp: envelope.timestamp,
    ttlSeconds: envelope.ttl_seconds,
    expiresAt: envelope.expires_at,
    readAt: envelope.read_at || null,
    reactions: envelope.reactions || {},
  };
}

export default function App() {
  const [identity, setIdentity] = useState(() => loadIdentity());
  const [contacts, setContacts] = useState(() => {
    const saved = loadIdentity();
    return saved ? loadContacts(saved.sessionId) : [];
  });
  const [directory, setDirectory] = useState([]);
  const [messages, setMessages] = useState([]);
  const [activePeerId, setActivePeerId] = useState(null);
  const [unreadMap, setUnreadMap] = useState({});
  const [typingMap, setTypingMap] = useState({});
  const [presenceMap, setPresenceMap] = useState({});
  const [wsConnected, setWsConnected] = useState(false);
  const [ttlSeconds, setTtlSeconds] = useState(0);
  const [showProfile, setShowProfile] = useState(false);
  const [serverStats, setServerStats] = useState(null);
  const [muted, setMuted] = useState(() => loadMuted());
  const [toast, setToast] = useState('');

  const wsRef = useRef(null);
  const activePeerRef = useRef(activePeerId);
  activePeerRef.current = activePeerId;
  const mutedRef = useRef(muted);
  mutedRef.current = muted;

  const showToast = useCallback((msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 2800);
  }, []);

  const ensureContact = useCallback(
    (peerId, displayName = null) => {
      if (!identity || peerId === identity.sessionId) return;
      setContacts((prev) => {
        const idx = prev.findIndex((c) => c.sessionId === peerId);
        let next;
        if (idx >= 0) {
          const existing = prev[idx];
          if (displayName && displayName !== existing.displayName) {
            next = [...prev];
            next[idx] = { ...existing, displayName };
          } else {
            return prev;
          }
        } else {
          next = [
            {
              sessionId: peerId,
              displayName: displayName || `Anon ${shortSessionId(peerId, 6, 4)}`,
            },
            ...prev,
          ];
        }
        saveContacts(identity.sessionId, next);
        return next;
      });
    },
    [identity]
  );

  const refreshDirectory = useCallback(async () => {
    try {
      const list = await api.listAccounts();
      setDirectory(list);
      const nextPresence = {};
      for (const acc of list) {
        nextPresence[acc.session_id] = Boolean(acc.online);
      }
      setPresenceMap((prev) => ({ ...prev, ...nextPresence }));
    } catch {
      // backend might be temporarily unreachable
    }
  }, []);

  const refreshStats = useCallback(async () => {
    try {
      const stats = await api.stats();
      setServerStats(stats);
    } catch {
      try {
        const health = await api.health();
        setServerStats(health);
      } catch {
        // ignore
      }
    }
  }, []);

  const syncWithRelay = useCallback(
    async (currentIdentity) => {
      try {
        await api.registerAccount({
          sessionId: currentIdentity.sessionId,
          displayName: currentIdentity.displayName,
          boxPublicKey: currentIdentity.boxPublicKey,
          signPublicKey: currentIdentity.signPublicKey,
        });
        const [envelopes, accounts] = await Promise.all([
          api.getMessages(currentIdentity.sessionId),
          api.listAccounts(),
        ]);

        const decoded = envelopes.map((env) => decodeEnvelope(env, currentIdentity));
        setMessages(decoded);
        setDirectory(accounts);

        const nextPresence = {};
        const nameLookup = {};
        for (const acc of accounts) {
          nextPresence[acc.session_id] = Boolean(acc.online);
          nameLookup[acc.session_id] = acc.display_name;
        }
        setPresenceMap(nextPresence);

        // Ensure contacts exist for anyone we already have envelopes with
        const peerIds = [...new Set(decoded.map((m) => m.peerId))];
        if (peerIds.length > 0) {
          setContacts((prev) => {
            const byId = new Map(prev.map((c) => [c.sessionId, c]));
            for (const pid of peerIds) {
              if (!byId.has(pid)) {
                byId.set(pid, {
                  sessionId: pid,
                  displayName: nameLookup[pid] || `Anon ${shortSessionId(pid, 6, 4)}`,
                });
              }
            }
            const merged = Array.from(byId.values());
            saveContacts(currentIdentity.sessionId, merged);
            return merged;
          });
        }
      } catch (err) {
        showToast(err.message || 'Relay unreachable. Is FastAPI running on port 8001?');
      }
    },
    [showToast]
  );

  // Initial sync + WebSocket connection when authenticated
  useEffect(() => {
    if (!identity) return undefined;

    syncWithRelay(identity);

    let cancelled = false;
    let reconnectTimer = null;

    const connectWs = () => {
      if (cancelled) return;
      const socket = new WebSocket(getWsUrl(identity.sessionId));
      wsRef.current = socket;

      socket.onopen = () => {
        if (!cancelled) setWsConnected(true);
      };

      socket.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          if (data.type === 'message' && data.envelope) {
            const decoded = decodeEnvelope(data.envelope, identity);
            setMessages((prev) => {
              if (prev.some((m) => m.id === decoded.id)) return prev;
              return [...prev, decoded];
            });
            ensureContact(decoded.peerId);
            if (decoded.senderId !== identity.sessionId) {
              playMessageChime(mutedRef.current);
              if (activePeerRef.current !== decoded.peerId) {
                setUnreadMap((prev) => ({
                  ...prev,
                  [decoded.peerId]: (prev[decoded.peerId] || 0) + 1,
                }));
              } else {
                api.markMessageRead(decoded.id, identity.sessionId).catch(() => {});
              }
            }
            api
              .getAccount(decoded.peerId)
              .then((acc) => ensureContact(acc.session_id, acc.display_name))
              .catch(() => {});
          } else if (data.type === 'read_receipt' && data.message_id) {
            setMessages((prev) =>
              prev.map((m) =>
                m.id === data.message_id ? { ...m, readAt: data.read_at } : m
              )
            );
          } else if (data.type === 'reaction' && data.message_id) {
            setMessages((prev) =>
              prev.map((m) =>
                m.id === data.message_id
                  ? { ...m, reactions: data.reactions || {} }
                  : m
              )
            );
          } else if (data.type === 'typing' && data.from) {
            setTypingMap((prev) => ({
              ...prev,
              [data.from]: Boolean(data.is_typing),
            }));
          } else if (data.type === 'presence' && data.session_id) {
            setPresenceMap((prev) => ({
              ...prev,
              [data.session_id]: Boolean(data.online),
            }));
          } else if (data.type === 'conversation_cleared') {
            const other = data.by === identity.sessionId ? data.peer_id : data.by;
            setMessages((prev) => prev.filter((m) => m.peerId !== other));
          }
        } catch {
          // ignore malformed event
        }
      };

      socket.onclose = () => {
        if (!cancelled) {
          setWsConnected(false);
          reconnectTimer = setTimeout(connectWs, 2500);
        }
      };

      socket.onerror = () => {
        socket.close();
      };
    };

    connectWs();

    const pingInterval = setInterval(() => {
      if (wsRef.current?.readyState === WebSocket.OPEN) {
        wsRef.current.send(JSON.stringify({ type: 'ping' }));
      }
    }, 25000);

    return () => {
      cancelled = true;
      clearTimeout(reconnectTimer);
      clearInterval(pingInterval);
      wsRef.current?.close();
    };
  }, [identity, ensureContact, syncWithRelay]);

  // Periodically prune expired disappearing messages locally
  useEffect(() => {
    const timer = setInterval(() => {
      const now = Date.now() / 1000;
      setMessages((prev) =>
        prev.filter((m) => !m.expiresAt || m.expiresAt > now)
      );
    }, 2000);
    return () => clearInterval(timer);
  }, []);

  const handleOnboardingComplete = async (newIdentity) => {
    await api.registerAccount({
      sessionId: newIdentity.sessionId,
      displayName: newIdentity.displayName,
      boxPublicKey: newIdentity.boxPublicKey,
      signPublicKey: newIdentity.signPublicKey,
    });
    saveIdentity(newIdentity);
    setContacts(loadContacts(newIdentity.sessionId));
    setIdentity(newIdentity);
  };

  const handleStartChat = async (peerSessionId, knownName = null) => {
    let displayName = knownName;
    if (!displayName) {
      try {
        const account = await api.getAccount(peerSessionId);
        displayName = account.display_name;
        setPresenceMap((prev) => ({
          ...prev,
          [account.session_id]: Boolean(account.online),
        }));
      } catch {
        // peer may be offline / not registered yet; still allow E2EE chat via pubkey in ID
      }
    }
    ensureContact(peerSessionId, displayName);
    setActivePeerId(peerSessionId);
    setUnreadMap((prev) => ({ ...prev, [peerSessionId]: 0 }));
  };

  const handleSelectPeer = (peerSessionId) => {
    setActivePeerId(peerSessionId);
    setUnreadMap((prev) => ({ ...prev, [peerSessionId]: 0 }));
    if (identity) {
      const unreadIncoming = messages.filter(
        (m) =>
          m.peerId === peerSessionId &&
          m.recipientId === identity.sessionId &&
          !m.readAt
      );
      for (const msg of unreadIncoming) {
        api.markMessageRead(msg.id, identity.sessionId).catch(() => {});
      }
    }
  };

  const handleSendMessage = async (recipientId, text) => {
    if (!identity) return;
    try {
      const { ciphertext, nonce } = encryptMessage(
        text,
        recipientId,
        identity.boxSecretKey
      );
      const envelope = await api.sendMessage({
        senderId: identity.sessionId,
        recipientId,
        ciphertext,
        nonce,
        ttlSeconds: ttlSeconds > 0 ? ttlSeconds : null,
        clientMsgId: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      });
      const decoded = decodeEnvelope(envelope, identity);
      setMessages((prev) => {
        if (prev.some((m) => m.id === decoded.id)) return prev;
        return [...prev, decoded];
      });
    } catch (err) {
      showToast(err.message || 'Failed to send encrypted message.');
    }
  };

  const handleTyping = (recipientId, isTyping) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(
        JSON.stringify({ type: 'typing', to: recipientId, is_typing: isTyping })
      );
    }
  };

  const handleClearConversation = async (peerId) => {
    if (!identity) return;
    try {
      await api.deleteConversation(identity.sessionId, peerId);
      setMessages((prev) => prev.filter((m) => m.peerId !== peerId));
      showToast('Conversation wiped from relay memory.');
    } catch (err) {
      showToast(err.message || 'Failed to clear conversation.');
    }
  };

  const handleUpdateName = async (newName) => {
    if (!identity) return;
    const updated = { ...identity, displayName: newName };
    await api.registerAccount({
      sessionId: updated.sessionId,
      displayName: updated.displayName,
      boxPublicKey: updated.boxPublicKey,
      signPublicKey: updated.signPublicKey,
    });
    saveIdentity(updated);
    setIdentity(updated);
    showToast('Display name updated.');
  };

  const handleToggleReaction = async (messageId, emoji) => {
    if (!identity) return;
    try {
      const updated = await api.toggleReaction(messageId, identity.sessionId, emoji);
      setMessages((prev) =>
        prev.map((m) =>
          m.id === messageId ? { ...m, reactions: updated.reactions || {} } : m
        )
      );
    } catch (err) {
      showToast(err.message || 'Could not toggle reaction.');
    }
  };

  const handleToggleMute = () => {
    setMuted((prev) => {
      const next = !prev;
      saveMuted(next);
      return next;
    });
  };

  const handleLogout = () => {
    wsRef.current?.close();
    clearIdentity();
    setIdentity(null);
    setMessages([]);
    setContacts([]);
    setActivePeerId(null);
    setShowProfile(false);
  };

  const conversations = useMemo(() => {
    const dirNames = new Map(directory.map((a) => [a.session_id, a.display_name]));
    return contacts
      .map((contact) => {
        const peerMsgs = messages.filter((m) => m.peerId === contact.sessionId);
        const lastMessage = peerMsgs[peerMsgs.length - 1] || null;
        return {
          sessionId: contact.sessionId,
          displayName: dirNames.get(contact.sessionId) || contact.displayName,
          online: Boolean(presenceMap[contact.sessionId]),
          isTyping: Boolean(typingMap[contact.sessionId]),
          unreadCount: unreadMap[contact.sessionId] || 0,
          lastMessage,
        };
      })
      .sort((a, b) => (b.lastMessage?.timestamp || 0) - (a.lastMessage?.timestamp || 0));
  }, [contacts, directory, messages, presenceMap, typingMap, unreadMap]);

  const activePeer = useMemo(
    () => conversations.find((c) => c.sessionId === activePeerId) || null,
    [conversations, activePeerId]
  );

  const activeMessages = useMemo(
    () => messages.filter((m) => m.peerId === activePeerId),
    [messages, activePeerId]
  );

  if (!identity) {
    return <Onboarding onComplete={handleOnboardingComplete} />;
  }

  return (
    <div className="app-shell">
      <Sidebar
        identity={identity}
        conversations={conversations}
        directory={directory}
        activePeerId={activePeerId}
        wsConnected={wsConnected}
        onSelectPeer={handleSelectPeer}
        onStartChat={handleStartChat}
        onOpenProfile={() => {
          setShowProfile(true);
          refreshStats();
        }}
        onRefreshDirectory={refreshDirectory}
      />

      <ChatWindow
        mySessionId={identity.sessionId}
        peer={activePeer}
        messages={activeMessages}
        ttlSeconds={ttlSeconds}
        muted={muted}
        onToggleMute={handleToggleMute}
        onChangeTtl={setTtlSeconds}
        onSendMessage={handleSendMessage}
        onToggleReaction={handleToggleReaction}
        onTyping={handleTyping}
        onClearConversation={handleClearConversation}
      />

      {showProfile && (
        <ProfileModal
          identity={identity}
          serverStats={serverStats}
          onUpdateName={handleUpdateName}
          onLogout={handleLogout}
          onClose={() => setShowProfile(false)}
        />
      )}

      {toast && <div className="toast">{toast}</div>}
    </div>
  );
}
