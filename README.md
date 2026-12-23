# 🎲 Ludo Arena

**Ludo Arena** is a premium, original Ludo gaming application — built from scratch with its own branding, artwork and game engine. No assets, logos or branding from any existing Ludo game are used.

> **Milestone 1 status (2026-12-23):** the core engine is complete and tested, and a fully playable web prototype is ready. Online multiplayer is a **server stub** in this milestone (room create/join + authoritative move validation design), not live real-time play. There is **no APK/AAB yet** — the Android build is prepared via Capacitor config + build docs, pending the owner's Play Console account and signing keystore.

## ✨ What's in Milestone 1

| Feature | Status |
|---|---|
| Complete Ludo engine (52-cell track, home columns, safe/star cells) | ✅ Done, 24 tests passing |
| 2 / 3 / 4 player modes | ✅ Done |
| 6-to-enter, extra turn on 6 / capture / home, 3×6 forfeit, exact-roll finish | ✅ Done |
| Capture (blocked on safe cells), win detection | ✅ Done |
| Turn timer (30s Classic / 15s Quick) with auto-move on timeout | ✅ Done |
| Valid-move detection + move suggestions | ✅ Done |
| AI: Beginner (random), Intermediate (capture/safe/home), Advanced (blocking, spread, danger avoidance) | ✅ Done |
| Classic + Quick Play modes, local pass-and-play, Play vs Computer | ✅ Done |
| Web prototype: animated dice, step-by-step token movement, confetti win screen | ✅ Done |
| Profile (name/avatar), coins/XP/levels, daily reward, stats, match history (localStorage) | ✅ Done |
| 6 board themes: Classic, Royal, Neon, Galaxy, Nature, Luxury | ✅ Done |
| WebAudio sound effects + mute toggle (no audio files) | ✅ Done |
| Rules panel, quick chat + emoji reactions (local demo) | ✅ Done |
| Multiplayer server | 🟡 Stub — room codes + validation design (see `server/README.md`) |
| Android APK / AAB | ⏳ Not started — see `docs/android-build.md` |
| Online matchmaking, friends, leaderboards, tournaments, Team Up 2v2 | ⏳ Roadmap (Milestone 2+) |

## 🚀 Quick start — play the web prototype

No build step, no dependencies:

```bash
# Option 1: open the file directly
open web/index.html        # or double-click it

# Option 2: serve it locally (recommended)
npx serve web              # then open http://localhost:3000
# or
python3 -m http.server --directory web 8000
```

Then pick players (2/3/4), a mode (Classic / Quick Play), local pass-and-play or Play vs Computer, and press **Start Game**.

## 🧪 Run the engine tests

```bash
node tests/engine.test.js
# All 24 engine tests passed.
```

The tests assert: a 6 is needed to leave base; capture sends the opponent home; safe cells prevent capture; a 6 grants an extra turn; three 6s forfeit the turn; an exact roll is required to finish; win detection for 2/3/4 players; turn-timer expiry and auto-move; AI move choice (Intermediate/Advanced prefer a capture); serialise/deserialise round-trip; rematch.

## 📁 Project structure

```
ludo-arena/
├── src/engine/ludo.js        # Framework-free Ludo engine (Node + browser)
├── tests/engine.test.js      # Node test suite (no dependencies)
├── web/index.html            # Playable single-file web prototype (engine inlined)
├── server/
│   ├── index.js              # Node + WebSocket server stub (rooms, validation)
│   └── README.md             # Multiplayer design: authority, reconnect/resume
├── android/
│   ├── capacitor.config.json # Capacitor config (appId com.ludoarena.game)
│   └── docs/android-build.md # Release APK/AAB + signing steps (in docs/)
├── docs/
│   ├── game-rules.md         # Full rules implemented in the engine
│   ├── testing-report.md     # Test results actually run in Milestone 1
│   └── android-build.md      # Android release build + Play Console steps
├── BUILD_NOTES.md            # What works, what is stubbed, next milestone
└── package.json
```

## 🛠 Server (Milestone 1 stub)

```bash
cd server
npm install        # installs `ws`
node index.js      # listens on ws://localhost:8080
```

The stub accepts `create_room` / `join_room` (6-letter code), validates every move server-side with the same engine (`src/engine/ludo.js`), and supports reconnect/resume by room code + player token. Real-time sync, matchmaking and persistence are Milestone 2 work — see `server/README.md`.

## 📱 Android (Milestone 2)

The app is structured so the web prototype (`web/`) becomes the Capacitor web asset. `android/capacitor.config.json` already declares:

- **App name:** Ludo Arena
- **App ID:** `com.ludoarena.game`
- **Version:** 0.1.0 (versionCode 1)

See `docs/android-build.md` for the release APK/AAB + keystore steps. A real keystore is **not** generated in this repo — it must be created by the owner and kept private, as it defines the Play Store app identity for all future updates.

## 🗺 Roadmap

- **Milestone 2:** Live multiplayer server (matchmaking lobby, private rooms, reconnect/resume, in-game chat), friends/recent players, global leaderboard.
- **Milestone 3:** Team Up 2v2, Tournament mode, Time-Based + Custom Rules modes, unlockable dice/token skins, achievements, push notifications.
- **Milestone 4:** Capacitor Android build, signed release APK + AAB, Play Store listing assets (icon, screenshots, feature graphic, privacy policy, data safety), store submission.

## 📜 Rules

Full rules: [`docs/game-rules.md`](docs/game-rules.md).

## ⚖️ Originality

Ludo Arena is an original implementation. The board, colours, name, copy and code were written for this project. It is inspired by the *game of Ludo itself* (a public-domain traditional game), not by any commercial Ludo app — no logos, names, artwork or assets from other games are used.
