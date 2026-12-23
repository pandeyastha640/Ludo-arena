# Ludo Arena — Multiplayer Server (Milestone 1 stub)

## What exists today

`server/index.js` is a working Node + WebSocket **stub**, not a production multiplayer service. It proves the architecture:

- One authoritative `LudoGame` per room, reusing the exact engine in `src/engine/ludo.js` — the same code the web client runs.
- Room create/join by 6-letter code (`create_room` / `join_room`).
- Server-side move validation: `roll` and `move` are only accepted from the player whose turn it is, and `LudoGame.move()` throws on any invalid move (wrong phase, token can't move that far, overshoot past home). Rejected moves are never applied or broadcast.
- Dice are rolled server-side (authoritative), never trusted from the client.
- Full state broadcast after every accepted action, so all clients converge on the same state.
- Reconnect/resume: each join issues a player `token`; rejoining with the room code + token resumes the same seat and returns the current state snapshot.

## Message protocol (JSON over WebSocket)

| Client → Server | Payload | Server response |
|---|---|---|
| `create_room` | `{ numPlayers: 2\|3\|4, mode: "classic"\|"quick" }` | `room_created { code, playerIndex, token }` + `state` |
| `join_room` | `{ code, token? }` | `room_joined` or `rejoined` + `state` |
| `roll` | `{}` | `rolled { player, value, validMoves }` + `state` |
| `move` | `{ tokenIndex }` | `moved { player, token, captured, extraTurn, won }` + `state` |
| `chat` | `{ text }` (max 200 chars) | `chat { player, text }` to room |
| `react` | `{ emoji }` | `reaction { player, emoji }` to room |

Server → client also sends: `state { game }` (full `LudoGame.serialize()` output), `error { message }`, `player_left { player }`, `game_over { winner }`.

## Run it

```bash
npm install     # installs `ws`
node server/index.js
# Ludo Arena server stub listening on ws://localhost:8080
```

Test with any WebSocket client (e.g. `wscat`): connect, send `{"type":"create_room","numPlayers":2}`, note the code, connect a second client and send `{"type":"join_room","code":"XXXXXX"}`.

## Reconnect / resume design (Milestone 2)

1. **Session tokens:** on join, the server issues a per-player token (already implemented in the stub). The client stores `{ roomCode, token }` in localStorage.
2. **Grace period:** a disconnected seat is held for 120s. If the player reconnects with the token, they resume mid-turn; the server re-sends the state snapshot.
3. **Turn timer on the server:** if a player is disconnected when their timer expires, the server auto-plays the suggested move (engine `onTimeout()`), so a dropped player never stalls the room.
4. **Persistence:** rooms + move history move from in-memory `Map` to a database (Postgres + Redis for presence). State is saved after every move (`serialize()`), so a server restart can restore in-progress games.
5. **Anti-cheat:** server is the only roller of dice and the only validator of moves; clients send *intent* (`roll` / `move token i`), never positions or dice values. Milestone 2 adds per-move sequence numbers, rate limiting, and a dice-commitment scheme.

## Milestone 2 checklist

- [ ] Matchmaking lobby + random queue (skill/level based)
- [ ] Friends list, invites, recent players
- [ ] Postgres persistence + Redis presence, room TTL
- [ ] Server-side turn timer + auto-play on disconnect
- [ ] Authentication (guest → registered accounts, JWT)
- [ ] Rate limiting + reconnect backoff on the client
- [ ] Load testing: concurrent rooms, latency budget (<150ms move broadcast)
