# Ludo Arena — Game Rules

These are the rules implemented in `src/engine/ludo.js` and in the web prototype. They follow classic Ludo.

## Board

- 52-cell main track, clockwise. Four coloured zones: **Red** (starts at cell 0), **Green** (13), **Yellow** (26), **Blue** (39).
- Each player has 4 tokens and a 5-cell home column in their colour leading to the centre.
- **Safe cells** (cannot be captured on): `0, 8, 13, 21, 26, 34, 39, 47`. The four start cells (0, 13, 26, 39) and the four **star cells** (`8, 21, 34, 47`) are all safe.
- 2-player games use Red vs Yellow (opposite corners). 3-player games use Red, Green, Yellow.

## Play

1. **Entering play:** a token needs a **6** to leave its base onto its start cell.
2. **Movement:** tokens move clockwise by the dice value, then up their home column.
3. **Exact finish:** a token needs an **exact roll** to reach the centre (progress 56). Overshooting is not a valid move for that token — if no token can move, the turn passes.
4. **Extra turn:** granted for rolling a **6**, **capturing** an opponent token, or bringing a token **home**.
5. **Three 6s:** rolling a 6 three turns in a row **forfeits** the turn — no move is made on the third 6.
6. **Capture:** landing on a non-safe cell occupied by opponent token(s) sends them back to base. Own tokens may share a cell (stacking). No capture is possible on a safe/star cell.
7. **Turn timer:** Classic 30s, Quick Play 15s. If the timer expires before a roll, the turn passes; if it expires after a roll, the suggested move is auto-played.
8. **Winning:** the first player to bring **all 4 tokens home** wins. (Milestone 1 ends the game at the first winner; 2nd/3rd place continuation is planned for Milestone 2.)

## Modes (Milestone 1)

- **Classic Mode** — full game, 30s turns.
- **Quick Play** — same rules, 15s turns for a faster game.
- **Local pass-and-play** — 2–4 humans on one device.
- **Play vs Computer** — Beginner (random moves), Intermediate (prefers captures, safe cells, finishing tokens), Advanced (adds blocking/stacking, token-spread balancing, and avoiding landing where it can be captured next roll).

## Modes (roadmap)

Team Up 2v2, Tournament, Time-Based, Custom Rules, Online Multiplayer and Private Match are on the roadmap — see `README.md` and `BUILD_NOTES.md`.
