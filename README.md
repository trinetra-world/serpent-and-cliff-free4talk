# Serpent and Cliff - Free4Talk External App

A real-time multiplayer **10x10 Snakes and Ladders** external app built for [Free4Talk](https://www.free4talk.com) rooms, hosted in `trinetra-world/serpent-and-cliff-free4talk`.

Built with zero external dependencies, pure SVG illustrations, GPU-composited animations, and procedural Web Audio sound effects.

## Live URL

```text
https://trinetra-world.github.io/serpent-and-cliff-free4talk/serpent-and-cliff/
```

## Highlights

- **10x10 Boustrophedon Board (1 to 100):** Crisp sandstone and sage cliff tiles with 8 handcrafted wooden rope ladders and 8 distinct illustrated serpents.
- **Roll 6 to Start Engine:** Players start at basecamp and must roll a `6` to enter cell `1`; otherwise the turn passes immediately. Rolling a `6` grants a bonus roll (up to 3 consecutive sixes).
- **Smooth Effects & Animations:** Step-by-step pawn hops, rung-by-rung cliff ladder climbs with golden spark particles, dramatic serpent forked-tongue lunges with exact bezier slides, and a summit victory burst.
- **Procedural Web Audio FX:** Dice clatter, hop taps, ascending wooden ladder chimes, realistic filtered-noise serpent hiss, and victory fanfare. Immediately muted when Free4Talk sets `DISPLAY_MODE = MINIMIZED`.
- **Zero-PII Privacy & Sync:** Uses only Free4Talk's `postMessage` (`TCP`) bridge and official sandboxed `external-app-client.html` profile iframes for names and avatars. Prefers `OWNER` role as host with deterministic lowest-ID failover when the owner exits.
- **Zero Emojis, All SVG:** Every icon, dice face, pawn, serpent, ladder, and particle is inline vector SVG.
- **Fully Responsive:** Adapts cleanly from Free4Talk minimized panes and `320px` mobile screens up to desktop.
- **Standalone Preview Mode:** Open directly in any browser outside Free4Talk to test 2-player pass-and-play or solo vs. bot mode.

## Repository Layout

```text
serpent-and-cliff-free4talk/
├── index.html                  # Lightweight redirect to ./serpent-and-cliff/
├── README.md
├── GEMINI.md
├── RULES.md
├── PRIVACY.md
├── LICENSE
└── serpent-and-cliff/          # Free4Talk App Path
    ├── index.html
    ├── icon.png                # Exact 48x48 PNG
    └── assets/
        ├── styles.css
        ├── board-config.js
        ├── icons.js
        ├── audio.js
        ├── board-renderer.js
        ├── game-engine.js
        ├── free4talk.js
        └── main.js
```

## Test in Free4Talk Developer Mode

1. Open any Free4Talk room with Developer Mode enabled:
   ```text
   https://www.free4talk.com/room/<roomId>?app-store-dev=true
   ```
2. Open **App Store** -> **Add New App**.
3. Enter the GitHub Pages app URL:
   ```text
   https://trinetra-world.github.io/serpent-and-cliff-free4talk/serpent-and-cliff/
   ```
4. Test with 2+ browser tabs/users:
   - Verify navbar count updates live as users join/leave
   - Roll 1-5 at basecamp (turn passes) and roll 6 (unlocks cell 1 + bonus roll)
   - Climb a cliff ladder and trigger a serpent bite (check hiss & climb sounds)
   - Minimize the app window and confirm all audio is muted immediately
   - Close the app as `OWNER` and confirm the next participant takes over cleanly

## Local Development

```bash
python3 -m http.server 3456
# Open http://localhost:3456/serpent-and-cliff/
```

## Free4Talk App Store Publishing Details

Submit to `free4talk.help@gmail.com` with subject `Request to Publish an External App on Free4Talk`:

```text
App Name: Serpent and Cliff
App Description: Real-time 10x10 board game with cliff ladders, serpents, roll-6-to-start dice engine, sound FX, and smooth SVG animations.

GitHub Username: trinetra-world
GitHub Repository: serpent-and-cliff-free4talk
App Path: serpent-and-cliff

Contact Email: <your-email>
```

- Name length: `17 / 20` characters
- Description length: `122 / 150` characters

## Project Documentation

- [GEMINI.md](./GEMINI.md) — Architecture, protocol summary, and development guide
- [RULES.md](./RULES.md) — Engineering, UI, SVG-only, responsiveness, performance, and compliance rules
- [PRIVACY.md](./PRIVACY.md) — Zero-PII privacy policy aligned with Free4Talk requirements
- [LICENSE](./LICENSE) — MIT License
