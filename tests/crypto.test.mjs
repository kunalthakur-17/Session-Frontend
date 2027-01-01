import assert from 'node:assert/strict';
import test from 'node:test';
import {
  decryptMessage,
  deriveIdentityFromPhrase,
  encryptMessage,
  generateRecoveryPhrase,
  isValidSessionId,
  validateRecoveryPhrase,
} from '../src/lib/crypto.js';

test('generates valid 16-word recovery phrase and 66-char 05 Session ID', () => {
  const phrase = generateRecoveryPhrase();
  const check = validateRecoveryPhrase(phrase);
  assert.equal(check.valid, true);
  assert.equal(check.words.length, 16);

  const id1 = deriveIdentityFromPhrase(phrase);
  const id2 = deriveIdentityFromPhrase(phrase);
  assert.equal(isValidSessionId(id1.sessionId), true);
  assert.equal(id1.sessionId.length, 66);
  assert.equal(id1.sessionId, id2.sessionId);
  assert.equal(id1.boxPublicKey, id2.boxPublicKey);
});

test('encrypts and decrypts messages end-to-end between two anonymous identities', () => {
  const alice = deriveIdentityFromPhrase(generateRecoveryPhrase());
  const bob = deriveIdentityFromPhrase(generateRecoveryPhrase());
  const mallory = deriveIdentityFromPhrase(generateRecoveryPhrase());

  const secretText = 'Meet at midnight — zero metadata 🔐';
  const envelope = encryptMessage(secretText, bob.sessionId, alice.boxSecretKey);

  assert.notEqual(envelope.ciphertext, secretText);

  // Bob decrypts Alice's message
  const bobPlain = decryptMessage(
    envelope.ciphertext,
    envelope.nonce,
    alice.sessionId,
    bob.boxSecretKey
  );
  assert.equal(bobPlain, secretText);

  // Alice can also decrypt her own sent message
  const alicePlain = decryptMessage(
    envelope.ciphertext,
    envelope.nonce,
    bob.sessionId,
    alice.boxSecretKey
  );
  assert.equal(alicePlain, secretText);

  // Mallory cannot decrypt the message
  const malloryPlain = decryptMessage(
    envelope.ciphertext,
    envelope.nonce,
    alice.sessionId,
    mallory.boxSecretKey
  );
  assert.equal(malloryPlain, null);
});

test('rejects invalid recovery phrase and email-style IDs', () => {
  assert.equal(validateRecoveryPhrase('only three words').valid, false);
  assert.equal(isValidSessionId('user@example.com'), false);
  assert.equal(isValidSessionId('05' + 'z'.repeat(64)), false);
});
