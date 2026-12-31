import React, { useState } from 'react';
import { Check, Copy, Eye, EyeOff, LogOut, ShieldCheck, X } from 'lucide-react';
import { Avatar } from './Sidebar';

export default function ProfileModal({ identity, serverStats, onUpdateName, onLogout, onClose }) {
  const [name, setName] = useState(identity.displayName || 'Anonymous');
  const [copiedId, setCopiedId] = useState(false);
  const [showPhrase, setShowPhrase] = useState(false);
  const [copiedPhrase, setCopiedPhrase] = useState(false);
  const [saving, setSaving] = useState(false);

  const handleCopyId = async () => {
    await navigator.clipboard.writeText(identity.sessionId);
    setCopiedId(true);
    setTimeout(() => setCopiedId(false), 1600);
  };

  const handleCopyPhrase = async () => {
    await navigator.clipboard.writeText(identity.recoveryPhrase);
    setCopiedPhrase(true);
    setTimeout(() => setCopiedPhrase(false), 1600);
  };

  const handleSaveName = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onUpdateName(name.trim() || 'Anonymous');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div className="modal-title">
            <ShieldCheck size={18} className="accent-text" /> Your Anonymous Profile
          </div>
          <button type="button" className="icon-btn" onClick={onClose}>
            <X size={18} />
          </button>
        </div>

        <div className="profile-top">
          <Avatar sessionId={identity.sessionId} name={identity.displayName} size={56} />
          <form onSubmit={handleSaveName} className="profile-name-form">
            <label className="field-label compact">
              <span>Display Name</span>
              <div className="input-row">
                <input
                  type="text"
                  maxLength={48}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
                <button type="submit" className="secondary-btn" disabled={saving}>
                  {saving ? '...' : 'Save'}
                </button>
              </div>
            </label>
          </form>
        </div>

        <div className="profile-section">
          <div className="id-preview-header">
            <span>Full Session ID (share this to receive chats)</span>
            <button type="button" className="icon-text-btn" onClick={handleCopyId}>
              {copiedId ? <Check size={13} /> : <Copy size={13} />}
              {copiedId ? 'Copied' : 'Copy'}
            </button>
          </div>
          <code className="full-id-box">{identity.sessionId}</code>
        </div>

        <div className="profile-section">
          <div className="id-preview-header">
            <span>16-Word Recovery Phrase (keep secret)</span>
            <div className="inline-actions">
              <button
                type="button"
                className="icon-text-btn"
                onClick={() => setShowPhrase((v) => !v)}
              >
                {showPhrase ? <EyeOff size={13} /> : <Eye size={13} />}
                {showPhrase ? 'Hide' : 'Reveal'}
              </button>
              {showPhrase && (
                <button type="button" className="icon-text-btn" onClick={handleCopyPhrase}>
                  {copiedPhrase ? <Check size={13} /> : <Copy size={13} />}
                  {copiedPhrase ? 'Copied' : 'Copy'}
                </button>
              )}
            </div>
          </div>
          {showPhrase ? (
            <div className="phrase-grid small">
              {identity.recoveryPhrase.split(' ').map((word, idx) => (
                <span className="phrase-word" key={`${word}-${idx}`}>
                  <em>{idx + 1}</em> {word}
                </span>
              ))}
            </div>
          ) : (
            <div className="phrase-hidden">Hidden for privacy. Click Reveal to view.</div>
          )}
        </div>

        {serverStats && (
          <div className="stats-row">
            <div>
              <strong>{serverStats.storage}</strong>
              <span>Storage</span>
            </div>
            <div>
              <strong>{serverStats.accounts}</strong>
              <span>Accounts</span>
            </div>
            <div>
              <strong>{serverStats.envelopes}</strong>
              <span>Envelopes</span>
            </div>
            <div>
              <strong>{serverStats.online_connections}</strong>
              <span>Live WS</span>
            </div>
          </div>
        )}

        <div className="modal-footer">
          <p className="memory-note">
            Backend uses in-memory storage (resets on restart). No email or phone stored.
          </p>
          <button type="button" className="danger-btn" onClick={onLogout}>
            <LogOut size={15} /> Log Out &amp; Wipe Local Keys
          </button>
        </div>
      </div>
    </div>
  );
}
