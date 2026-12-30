# Serpent and Cliff - Developer & AI Guide

> Free4Talk External App: A real-time multiplayer 10x10 Snakes and Ladders board game built with zero external runtime dependencies.

## 1. Project Identity

- **App Name:** `Serpent and Cliff` (17 characters; fits Free4Talk's 20-character App Store limit)
- **Description:** `Real-time 10x10 board game with cliff ladders, serpents, roll-6-to-start dice engine, sound FX, and smooth SVG animations.` (122 characters; fits Free4Talk's 150-character limit)
- **Target Platform:** Free4Talk External App Store (`https://www.free4talk.com`) + Standalone Local Preview
- **Hosting Target:** GitHub Pages (static files, relative paths only)

## 2. Architecture Overview

No build step, bundler, or framework runtime is required. The entire application runs directly from `index.html` using native ES modules.

```text
serpent-and-cliff-free4talk/
├── index.html              # Lightweight redirect to ./serpent-and-cliff/
├── GEMINI.md               # This file: architecture & workflow context
├── RULES.md                # Non-negotiable engineering, UI, SVG & compliance rules
├── PRIVACY.md              # Strict zero-PII privacy policy
├── LICENSE                 # MIT License
├── README.md               # Setup, Free4Talk Developer Mode & publishing checklist
├── .editorconfig           # Editor formatting rules
├── .gitignore              # Ignored files
└── serpent-and-cliff/      # Free4Talk App Path (GitHub Pages endpoint)
    ├── index.html          # App entry point, semantic layout, minimal navbar
    ├── icon.png            # Exact 48x48 PNG icon for Free4Talk App Store
    └── assets/
        ├── styles.css          # Theme tokens, responsive layout, GPU-only keyframes
        ├── board-config.js     # Deterministic 10x10 boustrophedon math, 8 ladders, 8 serpents
        ├── icons.js            # Inline SVG icon registry (zero emojis, zero icon CDNs)
        ├── audio.js            # Procedural Web Audio synthesizer (dice, hop, ladder, hiss, win)
        ├── board-renderer.js   # Crisp SVG 10x10 grid, cliff ladders, serpents, pawns, particles
        ├── game-engine.js      # Pure deterministic state machine & host election logic
        ├── free4talk.js        # Free4Talk postMessage SDK with strict origin validation
        └── main.js             # Controller, rAF path animator, P2P sync & local preview mode
```

## 3. Free4Talk Protocol Summary

1. Register `window.addEventListener('message', ...)` and validate `event.source === window.parent && event.origin === PARENT_ORIGIN`.
2. Send `{ cmd: 'READY' }` exactly once after listeners are bound.
3. Receive `ME`, `PARTICIPANT_LIST`, `DISPLAY_MODE`, and `READY`.
4. Send reliable state/action messages over `protocol: 'TCP'`. Never send messages to `me.id`.
5. Always identify senders from `event.data.from`, never from payload contents.
6. Mute **all** audio immediately when `DISPLAY_MODE === 'MINIMIZED'`.
7. Display participant names and avatars **only** through Free4Talk's `external-app-client.html` sandboxed iframes.
8. Elect a deterministic replacement host (lowest sorted participant ID) when the current host leaves `PARTICIPANT_LIST`.

## 4. Game Rules & Visual Standards

- **1+ Player Rule:** The app supports `1` or more participants. The instant Free4Talk delivers `ME`, that user is guaranteed to be included in the active player list (merged & deduped with `PARTICIPANT_LIST`). Solo users immediately see `1 player` and can roll; joining friends drop right into basecamp (`0`) in live turn order.
- **Grid:** 10x10 = 100 cells, zig-zag numbering from `1` (bottom-left) to `100` (top-left).
- **Entry Rule (6 to Start):** Players start at basecamp (`0`, off-board). A player must roll a `6` to enter cell `1`. Rolling `1`-`5` at basecamp passes the turn immediately.
- **Bonus Roll:** Rolling a `6` grants an extra roll (up to 3 consecutive sixes; a 3rd six cancels the extra turn to prevent stalling).
- **Cliff Ladders (4 Archetypes):** Rope bridge, heavy timber, bamboo expedition, and gilded summit ladder (`74` to `92`). Landing on the bottom triggers a rung-by-rung climb, golden sparkles, and ascending wooden chime.
- **Serpents (8 Tapered Species):** Every serpent is rendered as a true variable-width SVG ribbon (thick torso tapering smoothly to tail) with distinct species markings and head anatomy. Landing on a head triggers a tongue-flick lunge, crimson ripple, smooth bezier slide, and synthesized hiss.
- **Summit Victory:** Players must reach cell `100` by exact roll. Overshooting `100` leaves the token in place and passes the turn.
- **Board Typography & Layering:** Physical z-order is strictly `tiles -> contours -> printed numbers -> ladders -> snakes -> tokens -> fx`. Cell numbers are printed naturally on the stone tiles with **no** sticker rectangles, **no** floating halos, and **no** numbers overlapping snakes or ladders (choosing an unobstructed corner per tile automatically when artwork crosses top-left).
- **Dice Quality:** 3D beveled warm-ivory tabletop die with recessed dimpled pips, ruby `1`, burnished gold `6`, squash-and-stretch tumble animation, and crisp target-cell preview ring.
- **Branching Workflow:** Develop upgrades on feature branches (e.g. `feat/...`), verify visually across desktop/tablet/mobile viewports, and only merge to `main` after explicit user approval.

## 5. Development & Verification

Serve locally with any static server (no `npm install` needed):

```bash
# Standalone local preview
python3 -m http.server 3456
# Open http://localhost:3456/
```

To test inside a live Free4Talk room:

1. Host the directory over HTTPS (e.g., GitHub Pages) or via Free4Talk's local dev server (`http://localhost:3456/`).
2. Open `https://www.free4talk.com/room/<roomId>?app-store-dev=true`.
3. Open **App Store** -> **Add New App** and point to the app URL.

## 6. Key Constraints When Modifying Code

Read [RULES.md](./RULES.md) and [PRIVACY.md](./PRIVACY.md) before making any change. Never introduce emojis, personal data collection, external trackers, blocking animations, or layout-thrashing loops.
