# Privacy Policy — Serpent and Cliff

**Last Updated:** December 30, 2026

**Serpent and Cliff** is a non-commercial, open-source multiplayer board game built for the [Free4Talk](https://www.free4talk.com) External App Store. Protecting participant privacy is a core architectural requirement of this app.

## 1. Data We Do NOT Collect

Serpent and Cliff does **not** collect, request, store, transmit, or sell any of the following:

- Names, nicknames, usernames, or display names
- Email addresses, phone numbers, or passwords
- Free4Talk account IDs, authentication tokens, or cookies
- IP addresses, device fingerprints, or browser telemetry
- Audio, voice, microphone, camera, or chat content
- Cross-room or cross-session activity history

## 2. Ephemeral Session Data

When running inside a Free4Talk room:

- The app receives only temporary, room-scoped participant IDs and session roles (`OWNER` or `GUEST`) provided by Free4Talk via `window.postMessage`.
- Game state (dice rolls, pawn positions, turn index, and winner) exists solely in browser memory for the duration of the active game session and is relayed directly between room participants through Free4Talk's `postMessage` bridge.
- Closing or reloading the app clears session state immediately.

## 3. Participant Names & Avatars

To display player names and avatars without accessing personal data, Serpent and Cliff embeds Free4Talk's official sandboxed profile iframe:

`https://www.free4talk.com/external-app-client.html`

with `sandbox="allow-scripts allow-same-origin"`. The app never reads, stores, or forwards the contents of those iframes.

## 4. Browser Storage

- **No tracking cookies** are set.
- **No external backend or analytics service** is contacted.
- Only the user's optional audio mute preference may be kept in memory during the session (zero persistent identifiers are written to `localStorage`, `sessionStorage`, or `IndexedDB`).

## 5. Third-Party Services & External Assets

- Zero third-party analytics, ads, trackers, font CDNs, or external audio/image hosts are loaded.
- All graphics (SVGs) and sound effects (Web Audio API) are generated locally inside the user's browser.

## 6. Security

- All `postMessage` traffic strictly verifies both `event.source === window.parent` and the expected Free4Talk parent origin (`https://www.free4talk.com`).
- Senders are always verified using Free4Talk's `from` field rather than trusting payload fields.
- All incoming game messages are schema-validated before updating game state.

## 7. Contact

For privacy or compliance questions regarding this repository, please open an issue in the public GitHub repository hosting this app.
