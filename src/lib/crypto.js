import nacl from 'tweetnacl';
import naclUtil from 'tweetnacl-util';
import { WORDLIST, WORD_INDEX } from './wordlist.js';

const { decodeBase64, decodeUTF8, encodeBase64, encodeUTF8 } = naclUtil;

const SESSION_ID_REGEX = /^05[0-9a-fA-F]{64}$/;

export function bytesToHex(bytes) {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

export function hexToBytes(hex) {
  const clean = hex.trim().toLowerCase();
  const out = new Uint8Array(clean.length / 2);
  for (let i = 0; i < out.length; i += 1) {
    out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

export function isValidSessionId(value) {
  return typeof value === 'string' && SESSION_ID_REGEX.test(value.trim());
}

export function normalizeSessionId(value) {
  return (value || '').trim().toLowerCase();
}

export function shortSessionId(id, start = 8, end = 6) {
  if (!id || id.length <= start + end + 3) return id || '';
  return `${id.slice(0, start)}…${id.slice(-end)}`;
}

export function generateRecoveryPhrase() {
  const entropy = nacl.randomBytes(16); // 128-bit entropy -> 16 words
  return Array.from(entropy, (byte) => WORDLIST[byte]).join(' ');
}

export function normalizePhrase(phrase) {
  return phrase
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean);
}

export function validateRecoveryPhrase(phrase) {
  const words = normalizePhrase(phrase);
  if (words.length !== 16) {
    return { valid: false, error: 'Recovery phrase must contain exactly 16 words.' };
  }
  for (const word of words) {
    if (!WORD_INDEX.has(word)) {
      return { valid: false, error: `Unknown recovery word: "${word}".` };
    }
  }
  return { valid: true, words };
}

/**
 * Deterministically derives X25519 (encryption) and Ed25519 (identity signing)
 * keypairs from the 16-word recovery phrase using SHA-512 (built into TweetNaCl).
 * Works on both HTTPS and plain HTTP origins.
 */
export function deriveIdentityFromPhrase(phrase) {
  const check = validateRecoveryPhrase(phrase);
  if (!check.valid) {
    throw new Error(check.error);
  }

  const entropy = new Uint8Array(check.words.map((w) => WORD_INDEX.get(w)));
  const masterHash = nacl.hash(entropy); // 64 bytes (SHA-512)
  const boxSecretSeed = masterHash.slice(0, 32);
  const signSecretSeed = masterHash.slice(32, 64);

  const boxKeyPair = nacl.box.keyPair.fromSecretKey(boxSecretSeed);
  const signKeyPair = nacl.sign.keyPair.fromSeed(signSecretSeed);
  const sessionId = `05${bytesToHex(boxKeyPair.publicKey)}`;

  return {
    recoveryPhrase: check.words.join(' '),
    sessionId,
    boxPublicKey: encodeBase64(boxKeyPair.publicKey),
    boxSecretKey: encodeBase64(boxKeyPair.secretKey),
    signPublicKey: encodeBase64(signKeyPair.publicKey),
    signSecretKey: encodeBase64(signKeyPair.secretKey),
  };
}

export function getPublicKeyBytesFromSessionId(sessionId) {
  const normalized = normalizeSessionId(sessionId);
  if (!isValidSessionId(normalized)) {
    throw new Error('Invalid Session ID format.');
  }
  return hexToBytes(normalized.slice(2));
}

/**
 * Encrypts a UTF-8 plaintext message using X25519 + XSalsa20-Poly1305.
 * Only the sender and recipient can decrypt this envelope.
 */
export function encryptMessage(plaintext, recipientSessionId, senderSecretKeyBase64) {
  const nonce = nacl.randomBytes(nacl.box.nonceLength);
  const messageBytes = decodeUTF8(plaintext);
  const recipientPubKey = getPublicKeyBytesFromSessionId(recipientSessionId);
  const senderSecretKey = decodeBase64(senderSecretKeyBase64);

  const cipherBytes = nacl.box(messageBytes, nonce, recipientPubKey, senderSecretKey);
  return {
    ciphertext: encodeBase64(cipherBytes),
    nonce: encodeBase64(nonce),
  };
}

/**
 * Decrypts an envelope received from (or sent to) a peer.
 */
export function decryptMessage(ciphertextBase64, nonceBase64, peerSessionId, mySecretKeyBase64) {
  try {
    const cipherBytes = decodeBase64(ciphertextBase64);
    const nonce = decodeBase64(nonceBase64);
    const peerPubKey = getPublicKeyBytesFromSessionId(peerSessionId);
    const mySecretKey = decodeBase64(mySecretKeyBase64);

    const opened = nacl.box.open(cipherBytes, nonce, peerPubKey, mySecretKey);
    if (!opened) return null;
    return encodeUTF8(opened);
  } catch {
    return null;
  }
}

/**
 * Generates a consistent accent gradient color from any Session ID.
 */
export function avatarColorFromId(sessionId) {
  const palette = [
    ['#00f782', '#0b8f55'],
    ['#38bdf8', '#1d4ed8'],
    ['#a78bfa', '#6d28d9'],
    ['#fb7185', '#be123c'],
    ['#fbbf24', '#b45309'],
    ['#2dd4bf', '#0f766e'],
    ['#818cf8', '#4338ca'],
    ['#f472b6', '#9d174d'],
  ];
  if (!sessionId || sessionId.length < 6) return palette[0];
  const byte = parseInt(sessionId.slice(2, 4), 16) || 0;
  return palette[byte % palette.length];
}
