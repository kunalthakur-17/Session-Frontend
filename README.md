# Session-Style Frontend (React + Vite)

Anonymous, end-to-end encrypted messaging client inspired by [Session](https://getsession.org/).

- **No email, no phone number, no password.**
- Generates a **16-word recovery phrase** and derives a **66-character `05...` Session ID** + X25519/Ed25519 keypairs completely in the browser using `tweetnacl`.
- All messages are encrypted **client-side** (`X25519 + XSalsa20-Poly1305`) before leaving your device.
- Supports **real-time WebSocket chat**, **typing indicators**, **online presence**, **read receipts**, **emoji reactions**, **audio chime mute toggle**, **disappearing messages with live progress bar**, and an **Encrypted Envelope Inspector** showing the raw ciphertext stored on the backend.

## Setup & Run

```bash
npm install
npm run dev
```

Open `http://localhost:5174` in two separate browser tabs or windows to create two anonymous accounts and message each other in real time.

## Run Tests

```bash
npm test
```

## Configuration

Copy `.env.example` to `.env` to point at a custom backend URL:

```env
VITE_API_URL=http://localhost:8001
```
