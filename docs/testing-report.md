# Ludo Arena — Testing Report (Milestone 1)

**Date:** 2026-12-23
**Scope:** Core engine (`src/engine/ludo.js`) + web prototype (`web/index.html`) + server stub (`server/index.js`).
**Environment:** Node v24.22.1, Linux. No Android device testing in this milestone (no APK exists yet).

## 1. Engine tests — `node tests/engine.test.js`

**Result: all 24 tests passed** (exit code 0). Actual output:

```
PASS: safe cells are 0, 8, 13, 21, 26, 34, 39, 47
PASS: star cells are 8, 21, 34, 47 and all are safe
PASS: start offsets map red/green/yellow/blue to 0/13/26/39
PASS: token needs a 6 to leave base
PASS: rolling a 6 lets a token leave base
PASS: rolling a 6 with no token out and no valid move still re-rolls
PASS: capture sends the opponent token back to base
PASS: safe cell prevents capture
PASS: landing on your own token does not capture it (stacking)
PASS: 6 grants an extra turn; a non-6 passes the turn
PASS: three consecutive 6s forfeit the turn
PASS: exact roll is required to finish; overshoot is not a valid move
PASS: exact roll finishes the token and grants an extra turn
PASS: win when all 4 tokens are home
PASS: win detection works for 3 and 4 players
PASS: 2-player game uses red and yellow (opposite corners)
PASS: 3-player game uses red, green and yellow
PASS: turn timer counts down and expires
PASS: timeout in move phase auto-plays the suggested move
PASS: timeout in roll phase passes the turn
PASS: AI beginner returns a valid move; intermediate prefers capture
PASS: AI returns null when there is no valid move
PASS: serialize/deserialize round-trips the game state
PASS: rematch returns a fresh game with the same players

All 24 engine tests passed.
```

These tests cover every acceptance check in the brief for the engine: 6-to-enter, capture, safe-cell protection, extra turn on 6, exact-roll finish, win detection for 2/3/4 players, plus timer, AI choice, serialisation and rematch.

## 2. Web prototype checks

- **Syntax:** both inline `<script>` blocks in `web/index.html` pass `node --check` (engine script + UI script).
- **Engine inlined:** the placeholder was replaced with the exact `src/engine/ludo.js` source (62,392 bytes total file); no placeholder text remains.
- **Board geometry validated by script:** TRACK has 52 unique cells inside the 15×15 grid; starts at indices 0/13/26/39 match cells (6,1)/(1,8)/(8,13)/(13,6); every home column has 5 cells.
- **Branding check:** no mention of "Ludo King" anywhere in the repo; "Ludo Arena" used consistently.
- **Not yet done (honest):** the prototype has **not** been play-tested in a real browser in this milestone — no live-browser session was available to the building agent. Before calling the prototype "verified", open `web/index.html` in Chrome/Firefox and play a full game: 2-player pass-and-play, a vs-Computer game at each difficulty, and a 4-player game to a win. Checklist for that session:
  - [ ] Dice animates, then the rolled value is the one the engine uses
  - [ ] Only valid tokens pulse; clicking one moves it step by step
  - [ ] Capture returns the opponent token to base with the capture sound
  - [ ] Timer bar drains; expiry auto-plays or passes the turn
  - [ ] Win overlay + confetti appear; coins/XP persist after reload
  - [ ] All 6 themes render; sound toggle mutes
  - [ ] No console errors on any screen

## 3. Server stub checks

- `node --check server/index.js` — syntax valid (run during build; see note below).
- **Not yet run live:** the stub requires the `ws` package (`npm install`) and a live WebSocket client test (create room → join with code → roll → move → reconnect with token). That live test is Milestone 2 entry work.

## 4. Known limitations (Milestone 1)

- Online multiplayer is a **stub**: no matchmaking, no persistence, no auth, rooms live in memory only.
- No APK/AAB, no Play Store assets, no real keystore.
- No Team Up 2v2, Tournament, Time-Based or Custom Rules modes yet.
- The game ends at the first winner (no 2nd/3rd place play).
- Profile/coins/XP/history are localStorage-only (per-device, no account sync).
- Sound is WebAudio beeps, not recorded effects; no background music track yet.
