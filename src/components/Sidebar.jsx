import React, { useState } from 'react';
import {
  Check,
  Copy,
  Plus,
  RefreshCw,
  Search,
  Shield,
  UserPlus,
  Users,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { avatarColorFromId, isValidSessionId, normalizeSessionId, shortSessionId } from '../lib/crypto';

export function Avatar({ sessionId, name = '?', size = 38, online = null }) {
  const [c1, c2] = avatarColorFromId(sessionId);
  const initial = (name || '?').trim().charAt(0).toUpperCase() || '?';
  return (
    <div
      className="avatar"
      style={{
        width: size,
        height: size,
        background: `linear-gradient(135deg, ${c1}, ${c2})`,
        fontSize: Math.max(12, Math.floor(size * 0.4)),
      }}
    >
      <span>{initial}</span>
      {online !== null && (
        <span className={`presence-dot ${online ? 'online' : 'offline'}`} />
      )}
    </div>
  );
}

function formatTime(timestamp) {
  if (!timestamp) return '';
  const date = new Date(timestamp * 1000);
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export default function Sidebar({
  identity,
  conversations,
  directory,
  activePeerId,
  wsConnected,
  onSelectPeer,
  onStartChat,
  onOpenProfile,
  onRefreshDirectory,
}) {
  const [search, setSearch] = useState('');
  const [showNewChat, setShowNewChat] = useState(false);
  const [peerInput, setPeerInput] = useState('');
  const [peerError, setPeerError] = useState('');
  const [copiedId, setCopiedId] = useState(false);

  const filtered = conversations.filter((conv) => {
    if (!search.trim()) return true;
    const q = search.trim().toLowerCase();
    return (
      (conv.displayName || '').toLowerCase().includes(q) ||
      conv.sessionId.toLowerCase().includes(q)
    );
  });

  const otherDirectoryAccounts = directory.filter(
    (acc) => acc.session_id !== identity.sessionId
  );

  const handleCopyMyId = async (e) => {
    e.stopPropagation();
    await navigator.clipboard.writeText(identity.sessionId);
    setCopiedId(true);
    setTimeout(() => setCopiedId(false), 1600);
  };

  const handleAddPeer = async (e) => {
    e.preventDefault();
    setPeerError('');
    const normalized = normalizeSessionId(peerInput);
    if (!isValidSessionId(normalized)) {
      setPeerError('Enter a valid 66-character Session ID starting with "05".');
      return;
    }
    if (normalized === identity.sessionId) {
      setPeerError('That is your own Session ID.');
      return;
    }
    await onStartChat(normalized);
    setPeerInput('');
    setShowNewChat(false);
  };

  const handlePickFromDirectory = async (account) => {
    await onStartChat(account.session_id, account.display_name);
    setShowNewChat(false);
  };

  return (
    <aside className="sidebar">
      <div className="sidebar-header">
        <button type="button" className="my-profile-btn" onClick={onOpenProfile}>
          <Avatar sessionId={identity.sessionId} name={identity.displayName} size={38} online={wsConnected} />
          <div className="my-profile-meta">
            <span className="my-name">{identity.displayName}</span>
            <span className="my-id-line">
              {shortSessionId(identity.sessionId, 8, 5)}
            </span>
          </div>
        </button>

        <div className="header-actions">
          <button
            type="button"
            className="icon-btn"
            title="Copy my Session ID"
            onClick={handleCopyMyId}
          >
            {copiedId ? <Check size={16} className="accent-text" /> : <Copy size={16} />}
          </button>
          <button
            type="button"
            className={`icon-btn ${showNewChat ? 'active' : ''}`}
            title="Start a new encrypted chat"
            onClick={() => {
              setShowNewChat((prev) => {
                const next = !prev;
                if (next) onRefreshDirectory();
                return next;
              });
              setPeerError('');
            }}
          >
            {showNewChat ? <X size={16} /> : <Plus size={18} />}
          </button>
        </div>
      </div>

      <div className="relay-status-bar">
        <span className={`relay-pill ${wsConnected ? 'connected' : 'disconnected'}`}>
          {wsConnected ? <Wifi size={12} /> : <WifiOff size={12} />}
          {wsConnected ? 'Relay Live · E2EE' : 'Reconnecting...'}
        </span>
        <span className="relay-chip">
          <Shield size={11} /> No Email
        </span>
      </div>

      {showNewChat && (
        <div className="new-chat-panel">
          <form onSubmit={handleAddPeer} className="new-chat-form">
            <div className="new-chat-title">
              <UserPlus size={14} /> New Encrypted Chat
            </div>
            <input
              type="text"
              placeholder="Paste 66-char Session ID (05...)"
              value={peerInput}
              onChange={(e) => setPeerInput(e.target.value)}
              spellCheck={false}
            />
            {peerError && <div className="inline-error">{peerError}</div>}
            <button type="submit" className="primary-btn compact">
              Start Chat
            </button>
          </form>

          <div className="directory-section">
            <div className="directory-header">
              <span>
                <Users size={12} /> Active on Relay ({otherDirectoryAccounts.length})
              </span>
              <button
                type="button"
                className="icon-text-btn"
                onClick={onRefreshDirectory}
                title="Refresh active accounts"
              >
                <RefreshCw size={12} />
              </button>
            </div>

            {otherDirectoryAccounts.length === 0 ? (
              <p className="directory-empty">
                No other accounts online yet. Open a second tab or incognito window to test!
              </p>
            ) : (
              <div className="directory-list">
                {otherDirectoryAccounts.map((acc) => (
                  <button
                    type="button"
                    key={acc.session_id}
                    className="directory-item"
                    onClick={() => handlePickFromDirectory(acc)}
                  >
                    <Avatar
                      sessionId={acc.session_id}
                      name={acc.display_name}
                      size={30}
                      online={acc.online}
                    />
                    <div className="dir-meta">
                      <span className="dir-name">{acc.display_name}</span>
                      <span className="dir-id">{shortSessionId(acc.session_id, 8, 5)}</span>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      <div className="search-wrap">
        <Search size={14} className="search-icon" />
        <input
          type="text"
          placeholder="Search conversations or ID..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      <div className="conversation-list">
        {filtered.length === 0 ? (
          <div className="empty-sidebar">
            <Shield size={26} className="muted-icon" />
            <p>No conversations yet</p>
            <button
              type="button"
              className="secondary-btn"
              onClick={() => {
                setShowNewChat(true);
                onRefreshDirectory();
              }}
            >
              <Plus size={14} /> New Chat
            </button>
          </div>
        ) : (
          filtered.map((conv) => (
            <button
              type="button"
              key={conv.sessionId}
              className={`conv-item ${activePeerId === conv.sessionId ? 'active' : ''}`}
              onClick={() => onSelectPeer(conv.sessionId)}
            >
              <Avatar
                sessionId={conv.sessionId}
                name={conv.displayName}
                size={40}
                online={conv.online}
              />
              <div className="conv-body">
                <div className="conv-top">
                  <span className="conv-name">{conv.displayName}</span>
                  <span className="conv-time">
                    {conv.lastMessage ? formatTime(conv.lastMessage.timestamp) : ''}
                  </span>
                </div>
                <div className="conv-bottom">
                  <span className="conv-preview">
                    {conv.isTyping
                      ? 'typing...'
                      : conv.lastMessage
                        ? conv.lastMessage.text
                        : shortSessionId(conv.sessionId, 10, 6)}
                  </span>
                  {conv.unreadCount > 0 && (
                    <span className="unread-badge">{conv.unreadCount}</span>
                  )}
                </div>
              </div>
            </button>
          ))
        )}
      </div>
    </aside>
  );
}
