import React, { useMemo, useState } from 'react';
import { Check, Copy, KeyRound, RefreshCw, ShieldCheck, Sparkles, ArrowRight } from 'lucide-react';
import {
  deriveIdentityFromPhrase,
  generateRecoveryPhrase,
  shortSessionId,
} from '../lib/crypto';

export default function Onboarding({ onComplete }) {
  const [mode, setMode] = useState('create'); // 'create' | 'restore'
  const [displayName, setDisplayName] = useState('');
  const [generatedPhrase, setGeneratedPhrase] = useState(() => generateRecoveryPhrase());
  const [restorePhrase, setRestorePhrase] = useState('');
  const [savedChecked, setSavedChecked] = useState(false);
  const [copiedPhrase, setCopiedPhrase] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const previewIdentity = useMemo(() => {
    try {
      return deriveIdentityFromPhrase(generatedPhrase);
    } catch {
      return null;
    }
  }, [generatedPhrase]);

  const handleRegenerate = () => {
    setGeneratedPhrase(generateRecoveryPhrase());
    setSavedChecked(false);
    setCopiedPhrase(false);
    setError('');
  };

  const handleCopyPhrase = async () => {
    await navigator.clipboard.writeText(generatedPhrase);
    setCopiedPhrase(true);
    setTimeout(() => setCopiedPhrase(false), 1800);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    try {
      const phrase = mode === 'create' ? generatedPhrase : restorePhrase;
      if (mode === 'create' && !savedChecked) {
        setError('Please confirm that you saved your 16-word recovery phrase.');
        return;
      }

      const derived = deriveIdentityFromPhrase(phrase);
      const identity = {
        ...derived,
        displayName: displayName.trim() || 'Anonymous',
      };

      setSubmitting(true);
      await onComplete(identity);
    } catch (err) {
      setError(err.message || 'Could not initialize anonymous identity.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="onboarding-shell">
      <div className="onboarding-glow" />
      <div className="onboarding-card">
        <div className="brand-row">
          <div className="brand-mark">
            <ShieldCheck size={24} />
          </div>
          <div>
            <h1>Session</h1>
            <p className="brand-sub">Anonymous · End-to-End Encrypted</p>
          </div>
        </div>

        <p className="onboarding-intro">
          No email. No phone number. No password. Your account is a cryptographic
          <strong> 66-character Session ID</strong> generated right on your device.
        </p>

        <div className="mode-tabs">
          <button
            type="button"
            className={mode === 'create' ? 'mode-tab active' : 'mode-tab'}
            onClick={() => {
              setMode('create');
              setError('');
            }}
          >
            <Sparkles size={15} /> Create Account
          </button>
          <button
            type="button"
            className={mode === 'restore' ? 'mode-tab active' : 'mode-tab'}
            onClick={() => {
              setMode('restore');
              setError('');
            }}
          >
            <KeyRound size={15} /> Restore Account
          </button>
        </div>

        <form onSubmit={handleSubmit} className="onboarding-form">
          <label className="field-label">
            <span>Display Name (optional)</span>
            <input
              type="text"
              placeholder="e.g. Ghost, Alice, Bob..."
              maxLength={48}
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
            />
          </label>

          {mode === 'create' ? (
            <>
              <div className="id-preview-box">
                <div className="id-preview-header">
                  <span>Your Generated Session ID</span>
                  <button
                    type="button"
                    className="icon-text-btn"
                    onClick={handleRegenerate}
                    title="Generate a new identity"
                  >
                    <RefreshCw size={13} /> Regenerate
                  </button>
                </div>
                <code className="mono-id">
                  {previewIdentity ? shortSessionId(previewIdentity.sessionId, 16, 12) : '—'}
                </code>
              </div>

              <div className="phrase-box">
                <div className="id-preview-header">
                  <span>16-Word Recovery Phrase</span>
                  <button type="button" className="icon-text-btn" onClick={handleCopyPhrase}>
                    {copiedPhrase ? <Check size={13} /> : <Copy size={13} />}
                    {copiedPhrase ? 'Copied' : 'Copy'}
                  </button>
                </div>
                <div className="phrase-grid">
                  {generatedPhrase.split(' ').map((word, index) => (
                    <span className="phrase-word" key={`${word}-${index}`}>
                      <em>{index + 1}</em> {word}
                    </span>
                  ))}
                </div>
                <p className="phrase-hint">
                  Keep this phrase safe. Without an email or password, it is the only way to
                  restore your Session ID and decrypt your chats.
                </p>
              </div>

              <label className="checkbox-row">
                <input
                  type="checkbox"
                  checked={savedChecked}
                  onChange={(e) => setSavedChecked(e.target.checked)}
                />
                <span>I have saved my 16-word recovery phrase</span>
              </label>
            </>
          ) : (
            <label className="field-label">
              <span>Enter Your 16-Word Recovery Phrase</span>
              <textarea
                rows={4}
                placeholder="word1 word2 word3 ... word16"
                value={restorePhrase}
                onChange={(e) => setRestorePhrase(e.target.value)}
                spellCheck={false}
              />
            </label>
          )}

          {error && <div className="error-banner">{error}</div>}

          <button type="submit" className="primary-btn" disabled={submitting}>
            <span>
              {submitting
                ? 'Connecting to Relay...'
                : mode === 'create'
                  ? 'Enter Session'
                  : 'Restore Session'}
            </span>
            <ArrowRight size={17} />
          </button>
        </form>

        <div className="onboarding-footer">
          <span>Client-side X25519 + XSalsa20-Poly1305</span>
          <span>•</span>
          <span>In-memory relay</span>
        </div>
      </div>
    </div>
  );
}
