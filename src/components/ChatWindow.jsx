import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  CheckCheck,
  Clock,
  Copy,
  Eye,
  EyeOff,
  Lock,
  Send,
  ShieldCheck,
  Trash2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { Avatar } from './Sidebar';
import { shortSessionId } from '../lib/crypto';

const QUICK_REACTIONS = ['👍', '❤️', '🔥', '😂', '👀'];

const TTL_OPTIONS = [
  { label: 'Off', value: 0 },
  { label: '10s', value: 10 },
  { label: '30s', value: 30 },
  { label: '1m', value: 60 },
  { label: '5m', value: 300 },
  { label: '1h', value: 3600 },
];

function formatRemaining(expiresAt, nowSec) {
  if (!expiresAt) return null;
  const left = Math.max(0, Math.ceil(expiresAt - nowSec));
  if (left <= 0) return 'expired';
  if (left < 60) return `${left}s`;
  if (left < 3600) return `${Math.ceil(left / 60)}m`;
  return `${Math.ceil(left / 3600)}h`;
}

function formatClock(ts) {
  return new Date(ts * 1000).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function ChatWindow({
  mySessionId,
  peer,
  messages,
  ttlSeconds,
  muted,
  onToggleMute,
  onChangeTtl,
  onSendMessage,
  onToggleReaction,
  onTyping,
  onClearConversation,
}) {
  const [draft, setDraft] = useState('');
  const [copiedId, setCopiedId] = useState(false);
  const [copiedMsgId, setCopiedMsgId] = useState(null);
  const [showCipherInspector, setShowCipherInspector] = useState(false);
  const [nowSec, setNowSec] = useState(() => Date.now() / 1000);
  const messagesEndRef = useRef(null);
  const typingTimeoutRef = useRef(null);

  useEffect(() => {
    const timer = setInterval(() => setNowSec(Date.now() / 1000), 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, peer?.sessionId]);

  if (!peer) {
    return (
      <main className="chat-empty">
        <div className="empty-card">
          <div className="empty-shield">
            <ShieldCheck size={34} />
          </div>
          <h2>Session E2EE Messenger</h2>
          <p>
            Select a conversation or start a new chat using a peer&apos;s{' '}
            <strong>66-character Session ID</strong>. Every message is encrypted inside
            your browser before it touches the FastAPI relay.
          </p>
          <div className="feature-pills">
            <span>Zero Email / Phone</span>
            <span>X25519 + XSalsa20-Poly1305</span>
            <span>Disappearing Messages</span>
          </div>
        </div>
      </main>
    );
  }

  const handleCopyPeerId = async () => {
    await navigator.clipboard.writeText(peer.sessionId);
    setCopiedId(true);
    setTimeout(() => setCopiedId(false), 1600);
  };

  const handleInputChange = (e) => {
    const val = e.target.value;
    setDraft(val);
    onTyping(peer.sessionId, val.length > 0);
    clearTimeout(typingTimeoutRef.current);
    typingTimeoutRef.current = setTimeout(() => {
      onTyping(peer.sessionId, false);
    }, 1800);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const text = draft.trim();
    if (!text) return;
    setDraft('');
    clearTimeout(typingTimeoutRef.current);
    onTyping(peer.sessionId, false);
    await onSendMessage(peer.sessionId, text);
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit(e);
    }
  };

  const lastMessage = messages[messages.length - 1];

  return (
    <main className="chat-window">
      <header className="chat-header">
        <div className="chat-peer-info">
          <Avatar
            sessionId={peer.sessionId}
            name={peer.displayName}
            size={40}
            online={peer.online}
          />
          <div>
            <div className="chat-peer-name">
              {peer.displayName}
              <span className="e2ee-badge">
                <Lock size={11} /> E2EE
              </span>
            </div>
            <button type="button" className="peer-id-copy" onClick={handleCopyPeerId}>
              <code>{shortSessionId(peer.sessionId, 12, 8)}</code>
              {copiedId ? <Check size={12} className="accent-text" /> : <Copy size={12} />}
              {peer.isTyping && <span className="typing-label">· typing...</span>}
            </button>
          </div>
        </div>

        <div className="chat-header-controls">
          <label className="ttl-select" title="Disappearing message timer">
            <Clock size={14} />
            <select
              value={ttlSeconds}
              onChange={(e) => onChangeTtl(Number(e.target.value))}
            >
              {TTL_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.value === 0 ? 'Timer: Off' : `Disappear: ${opt.label}`}
                </option>
              ))}
            </select>
          </label>

          <button
            type="button"
            className={`icon-btn ${muted ? 'active' : ''}`}
            title={muted ? 'Unmute incoming message sound' : 'Mute incoming message sound'}
            onClick={onToggleMute}
          >
            {muted ? <VolumeX size={16} /> : <Volume2 size={16} />}
          </button>

          <button
            type="button"
            className={`icon-btn ${showCipherInspector ? 'active' : ''}`}
            title="Inspect raw encrypted envelope stored on backend"
            onClick={() => setShowCipherInspector((v) => !v)}
          >
            {showCipherInspector ? <EyeOff size={16} /> : <Eye size={16} />}
          </button>

          <button
            type="button"
            className="icon-btn danger-hover"
            title="Clear conversation from relay memory"
            onClick={() => onClearConversation(peer.sessionId)}
          >
            <Trash2 size={16} />
          </button>
        </div>
      </header>

      {showCipherInspector && (
        <div className="cipher-inspector">
          <div className="inspector-header">
            <ShieldCheck size={14} className="accent-text" />
            <span>Zero-Knowledge Relay Inspector (what FastAPI actually sees)</span>
          </div>
          {lastMessage ? (
            <pre>
              {JSON.stringify(
                {
                  sender_id: shortSessionId(lastMessage.senderId, 10, 6),
                  recipient_id: shortSessionId(lastMessage.recipientId, 10, 6),
                  nonce: lastMessage.nonce,
                  ciphertext: lastMessage.ciphertext,
                  ttl_seconds: lastMessage.ttlSeconds || null,
                },
                null,
                2
              )}
            </pre>
          ) : (
            <p className="inspector-empty">Send a message to inspect its encrypted envelope.</p>
          )}
        </div>
      )}

      <section className="messages-area">
        <div className="encryption-notice">
          <Lock size={13} />
          <span>
            Messages in this chat are end-to-end encrypted with X25519 &amp;
            XSalsa20-Poly1305. The backend never sees plaintext.
          </span>
        </div>

        {messages.map((msg) => {
          const isMine = msg.senderId === mySessionId;
          const remaining = formatRemaining(msg.expiresAt, nowSec);
          if (remaining === 'expired') return null;

          const progressPct =
            msg.expiresAt && msg.ttlSeconds
              ? Math.max(0, Math.min(100, ((msg.expiresAt - nowSec) / msg.ttlSeconds) * 100))
              : null;

          const reactionEntries = Object.entries(msg.reactions || {}).filter(
            ([, users]) => Array.isArray(users) && users.length > 0
          );

          return (
            <div key={msg.id} className={`message-row ${isMine ? 'mine' : 'theirs'}`}>
              <div className="message-wrap">
                <div className={`message-bubble ${msg.decryptionFailed ? 'decrypt-error' : ''}`}>
                  <p className="message-text">{msg.text}</p>
                  <div className="message-meta">
                    {remaining && (
                      <span className="expiry-pill">
                        <Clock size={10} /> {remaining}
                      </span>
                    )}
                    <span>{formatClock(msg.timestamp)}</span>
                    {isMine ? (
                      msg.readAt ? (
                        <CheckCheck size={12} className="accent-text" title="Read" />
                      ) : (
                        <Check size={12} title="Delivered to relay" />
                      )
                    ) : (
                      <Lock size={10} />
                    )}
                  </div>
                  {progressPct !== null && (
                    <div className="ttl-progress-track">
                      <div
                        className="ttl-progress-fill"
                        style={{ width: `${progressPct}%` }}
                      />
                    </div>
                  )}
                </div>

                {reactionEntries.length > 0 && (
                  <div className={`reactions-row ${isMine ? 'mine' : 'theirs'}`}>
                    {reactionEntries.map(([emoji, users]) => {
                      const reactedByMe = users.includes(mySessionId);
                      return (
                        <button
                          type="button"
                          key={emoji}
                          className={`reaction-chip ${reactedByMe ? 'active' : ''}`}
                          onClick={() => onToggleReaction?.(msg.id, emoji)}
                        >
                          <span>{emoji}</span>
                          <span>{users.length}</span>
                        </button>
                      );
                    })}
                  </div>
                )}

                <div className={`message-actions ${isMine ? 'mine' : 'theirs'}`}>
                  {QUICK_REACTIONS.map((emoji) => (
                    <button
                      type="button"
                      key={emoji}
                      className="quick-action-btn"
                      title={`React ${emoji}`}
                      onClick={() => onToggleReaction?.(msg.id, emoji)}
                    >
                      {emoji}
                    </button>
                  ))}
                  <button
                    type="button"
                    className="quick-action-btn"
                    title="Copy message"
                    onClick={async () => {
                      await navigator.clipboard.writeText(msg.text);
                      setCopiedMsgId(msg.id);
                      setTimeout(() => setCopiedMsgId(null), 1200);
                    }}
                  >
                    {copiedMsgId === msg.id ? <Check size={12} className="accent-text" /> : <Copy size={12} />}
                  </button>
                </div>
              </div>
            </div>
          );
        })}

        <div ref={messagesEndRef} />
      </section>

      <form className="composer" onSubmit={handleSubmit}>
        <textarea
          rows={1}
          placeholder={
            ttlSeconds > 0
              ? `Encrypted message (auto-deletes in ${TTL_OPTIONS.find((o) => o.value === ttlSeconds)?.label})...`
              : 'Write an encrypted message...'
          }
          value={draft}
          onChange={handleInputChange}
          onKeyDown={handleKeyDown}
        />
        <button type="submit" className="send-btn" disabled={!draft.trim()} title="Send encrypted message">
          <Send size={17} />
        </button>
      </form>
    </main>
  );
}
