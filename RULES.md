# Serpent and Cliff - Engineering & Compliance Rules

Every contributor and automated agent working on this repository must follow these rules without exception.

## 1. Free4Talk App Store Compliance

1. **App Name & Description Limits:** Name must remain <= 20 characters (`Serpent and Cliff` = 17). Store description must remain <= 150 characters.
2. **Required Files:** `index.html` and `icon.png` (exact `48x48` PNG) must exist at the app root.
3. **Static Relative Assets:** All asset references must use relative paths (`./assets/...`) so GitHub Pages subpath hosting works seamlessly.
4. **No Monetization:** Zero ads, banners, affiliate links, paid unlocks, donations, or virtual goods.
5. **1+ Player & Meaningful Multi-User Interaction:** Inside Free4Talk, the game must work seamlessly for **1+ players**. The creator who opens the app (`ME`) is always included in the active roster immediately (so the navbar never shows `0` once opened). As additional participants join `PARTICIPANT_LIST`, they drop cleanly into basecamp (`0`) and sync in real time via `postMessage`. Never inject fake bots inside a Free4Talk session.
6. **Origin & Sender Validation:** Always enforce `event.source === window.parent && event.origin === PARENT_ORIGIN`. Always identify message senders using `event.data.from`.
7. **Minimized Mode Audio Rule:** When `DISPLAY_MODE === 'MINIMIZED'`, all Web Audio output must be muted immediately and remain muted until `NORMAL` is received.
8. **Host Failover:** Because Free4Talk does not reassign `OWNER` when the owner exits, deterministic host election must keep games playable if the owner disconnects.
9. **Safe Content:** Family-friendly, non-infringing, original SVG artwork and procedural audio only.

## 2. Privacy Rules

1. Never prompt users for nicknames, display names, emails, phone numbers, passwords, or any identifying input.
2. Never use cookies, fingerprinting, analytics SDKs, third-party fonts/CDNs that log user IPs, or cross-room/cross-session tracking.
3. Participant names and avatars inside Free4Talk must be rendered exclusively via `https://www.free4talk.com/external-app-client.html` sandboxed iframes (`sandbox="allow-scripts allow-same-origin"`).
4. Keep all game state ephemeral in memory for the current session only.

## 3. Visual & Iconography Rules

1. **Zero Emojis:** Do not use Unicode emojis anywhere in HTML, CSS, JavaScript, documentation, or UI labels.
2. **SVG Only:** Every icon, pawn token, dice face, ladder, serpent, status badge, and celebration particle must be crisp inline SVG with consistent stroke weights and accessible attributes (`aria-hidden="true"` for decorative icons, `aria-label` on icon-only buttons).
3. **Exact Coordinate Alignment:** All board overlays (ladders, serpents, tokens, highlights, particles) must share the single `viewBox="0 0 1000 1000"` SVG coordinate system mapped directly to `board-config.js`.
4. **Consistent Visual Craft & Typography:**
   - Warm walnut/brass tabletop frame with textured sandstone, sage limestone, ridge, and summit tiles.
   - **Zero glued-on or floating numbers (Physical Z-Order Rule):**
     - Cell numbers must always live **strictly beneath** `layer-ladders`, `layer-snakes`, and `layer-tokens` — printed directly onto the stone tile surface, never floating on top of artwork.
     - **Never** draw opaque/translucent `<rect>` sticker boxes behind numbers, and **never** use outline halo strokes (`paint-order: stroke`) to make numbers float over a snake or ladder.
     - Every tile number (`1–100`) must sit in an **unobstructed open corner** of its own tile (defaulting to top-left, shifting naturally to top-right, bottom-right, or bottom-left when a ladder or serpent crosses top-left) so every single number is physically grounded, large, bold, and completely readable.
     - Verify visually with a fresh screenshot after any board geometry change that no number overlaps or floats over any serpent or ladder.
   - **Distinct Ladders:** Vary structural geometry across ladders (rope bridge, heavy timber, bamboo expedition, gilded summit) — do not merely recolor identical bars.
   - **True Tapered Serpents:** Render every serpent as a variable-width organic body (thick mid-body tapering smoothly to a fine tail tip) with unique head anatomy, eyes, markings, and animated forked crimson tongue.
   - **Tactile 3D Dice:** Render a beveled 3D ivory die with recessed dimpled pips, ruby `1`, and metallic gold `6`, accompanied by clear roll state feedback.

## 4. Responsiveness Rules

The UI must render cleanly without clipping, horizontal overflow, or illegible text across:

- **Ultra-compact / Free4Talk Minimized:** `< 360px` wide or `DISPLAY_MODE === 'MINIMIZED'`
- **Mobile Portrait:** `360px - 480px`
- **Compact Split / Tablet:** `481px - 900px`
- **Desktop / Widescreen:** `901px - 1440px+`

Use fluid sizing (`clamp()`, `min()`, `aspect-ratio: 1 / 1`, CSS Grid/Flexbox) so the 10x10 board remains square and immediately readable at every viewport ratio.

## 5. Performance & Zero-Lag Rules

1. **60 FPS Composited Animations:** Animate only `transform` and `opacity` (and SVG attributes via `requestAnimationFrame` for curve-following slides). Never animate `top`, `left`, `width`, `height`, or `box-shadow` in hot loops.
2. **No Layout Thrashing:** Do not interleave DOM writes and layout reads inside animation frames. Precompute board coordinates and SVG path lengths once.
3. **Single Controlled rAF Driver:** Every active movement animation must track its frame ID and cancel cleanly on reset, state resync, or page unload.
4. **Zero Heavy Dependencies:** Keep the bundle small and dependency-free so initial load is near-instant inside Free4Talk's iframe.
5. **Procedural Web Audio:** Generate all SFX via Web Audio API (no large MP3 downloads), unlock safely on user gesture, suspend when muted or minimized, and clean up noise/oscillator nodes after playback.
6. **Reduced Motion:** Honor `@media (prefers-reduced-motion: reduce)` by replacing long shakes/particles with crisp instant transitions.
7. **Minimal Network Chatter:** Broadcast compact JSON actions/snapshots over `TCP` only on user events or state transitions; never poll or send continuous frame messages.

## 6. Code Quality Rules

- Use strict ES modules (`"use strict"` / native ESM).
- Keep pure game rules isolated in `assets/game-engine.js` with zero DOM coupling.
- Validate all incoming P2P payloads before mutating state (defensive parsing, bounds checks on dice values and cell numbers).
- Prefer small, readable functions and clear state transitions over clever abstractions.
- Develop non-trivial bugfixes and visual upgrades on a dedicated feature branch and wait for explicit approval before merging to `main`.
