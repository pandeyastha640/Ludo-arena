# Ludo Arena — Build Notes (Milestone 1, 2026-12-23)

Brand: **Ludo Arena** · App ID: `com.ludoarena.game` · Suggested repo name: `ludo-arena` · Version 0.1.0 (versionCode 1).

## What works

- **Engine (`src/engine/ludo.js`, framework-free, Node + browser):** 52-cell track, home columns, safe cells (0, 8, 13, 21, 26, 34, 39, 47), star cells (8, 21, 34, 47), 6-to-enter, extra turn on 6 / capture / reaching home, three-6s forfeit, capture blocked on safe cells, exact-roll finish, win detection for 2/3/4 players, turn timer with auto-move on timeout, valid-move detection, move suggestions, serialise/deserialise + rematch.
- **AI:** Beginner (random), Intermediate (capture > finish > home column > safe > leave base), Advanced (adds stacking/blocking, token-spread balancing, danger avoidance).
- **Tests (`tests/engine.test.js`):** 24/24 passing — run with `node tests/engine.test.js`. Covers every rule above.
- **Web prototype (`web/index.html`, single file, no external assets):** genuinely playable end-to-end — 2/3/4 players, Classic + Quick Play, local pass-and-play, Play vs Computer (3 AI levels), animated dice, step-by-step token movement, capture/safe/star highlighting, turn timer bar, move suggestions, win screen with confetti, coins/XP/levels + daily reward + stats + match history in localStorage, profile name + avatar picker, 6 themes (Classic, Royal, Neon, Galaxy, Nature, Luxury), WebAudio sound effects with mute toggle, Rules panel, quick-chat + emoji reactions (local demo).
- **Server stub (`server/`):** Node + WebSocket (`ws`), room create/join by 6-letter code, server-side authoritative move validation reusing the engine, state broadcast, reconnect/resume by player token. Design notes in `server/README.md`.
- **Android placeholder (`android/`):** Capacitor config with app name "Ludo Arena", appId `com.ludoarena.game`; release APK/AAB + keystore steps documented in `docs/android-build.md`. **No real keystore was generated** — the owner must create and safeguard it.
- **Docs:** `README.md` (honest scope + roadmap), `docs/game-rules.md`, `docs/testing-report.md` (actual test output).

## What is stubbed / not yet built

- Online multiplayer is a **stub, not live play**: no matchmaking, lobby, friends, persistence, or auth. Rooms are in-memory only. The stub has not been run live yet (needs `npm install` for `ws` + a WebSocket client test).
- **No APK/AAB**, no Play Store listing, no GitHub repo (per brief: do not create one in this milestone).
- No Team Up 2v2, Tournament, Time-Based, or Custom Rules modes; game ends at the first winner (no 2nd/3rd place).
- The web prototype passed syntax + geometry checks but has **not** been play-tested in a real browser in this milestone — see the checklist in `docs/testing-report.md`.
- Sounds are WebAudio tones, not recorded effects; no background music yet.

## Next milestone (M2) — suggested order

1. Real-browser play-test of `web/index.html` (checklist in `docs/testing-report.md`) and fix anything found.
2. Live-test the server stub; add server-side turn timer + room TTL.
3. Matchmaking lobby, private rooms in the web client, reconnect/resume UI.
4. Persistence (Postgres) + guest/registered accounts; global leaderboard.
5. Capacitor Android project (`npx cap add android`), icon + splash, first debug APK on a real device — then the signed release APK/AAB per `docs/android-build.md`.
