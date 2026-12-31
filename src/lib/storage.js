const IDENTITY_KEY = 'session_clone_identity_v1';
const CONTACTS_KEY_PREFIX = 'session_clone_contacts_v1_';

export function loadIdentity() {
  try {
    const raw = localStorage.getItem(IDENTITY_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function saveIdentity(identity) {
  localStorage.setItem(IDENTITY_KEY, JSON.stringify(identity));
}

export function clearIdentity() {
  localStorage.removeItem(IDENTITY_KEY);
}

export function loadContacts(mySessionId) {
  try {
    const raw = localStorage.getItem(CONTACTS_KEY_PREFIX + mySessionId);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function saveContacts(mySessionId, contacts) {
  localStorage.setItem(CONTACTS_KEY_PREFIX + mySessionId, JSON.stringify(contacts));
}
