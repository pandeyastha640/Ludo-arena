/**
 * Ludo Arena — Multiplayer server STUB (Milestone 1)
 *
 * What this stub does today:
 *  - Accepts WebSocket clients and speaks a small JSON message protocol.
 *  - create_room / join_room with a 6-letter room code.
 *  - Holds one authoritative LudoGame per room, reusing the exact same
 *    engine as the web client (../src/engine/ludo.js).
 *  - Validates every move server-side: a move is only applied if the
 *    engine accepts it (valid player, valid phase, valid token, exact
 *    roll). Invalid moves are rejected, never applied.
 *  - Broadcasts the full serialised game state after every accepted
 *    action, so all clients see the same state.
 *  - Reconnect/resume: a client that drops can rejoin with its room code
 *    + player token and receives the current state snapshot.
 *
 * What it does NOT do yet (Milestone 2):
 *  - No random matchmaking / lobby queue, no friends list.
 *  - No persistence: rooms live in memory and vanish on restart
 *    (no database yet — see server/README.md for the planned design).
 *  - No authentication / accounts; player tokens are random per join.
 *  - No rate limiting, no anti-cheat beyond server-side validation.
 *  - Dice are rolled server-side (authoritative), but there is no
 *    cryptographic commitment scheme yet.
 *
 * Run:  npm install && node server/index.js   (listens on ws://localhost:8080)
 */
'use strict';

const { LudoGame } = require('../src/engine/ludo.js');

let WebSocketServer;
try {
  ({ WebSocketServer } = require('ws'));
} catch (e) {
  console.error(
    'Missing dependency "ws". Run `npm install` in the repo root or server/ first.'
  );
  process.exit(1);
}

const PORT = process.env.PORT || 8080;
const ROOM_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // no 0/O/1/I

function makeRoomCode() {
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += ROOM_CODE_ALPHABET[Math.floor(Math.random() * ROOM_CODE_ALPHABET.length)];
  }
  return code;
}
function makeToken() {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
}

/** rooms: code -> { code, game, clients: Map<ws, playerIndex>, tokens: Map<token, playerIndex> } */
const rooms = new Map();

function broadcast(room, message) {
  const payload = JSON.stringify(message);
  for (const ws of room.clients.keys()) {
    if (ws.readyState === 1) ws.send(payload);
  }
}

function sendState(room) {
  broadcast(room, { type: 'state', game: JSON.parse(room.game.serialize()) });
}

function sendError(ws, message) {
  if (ws.readyState === 1) {
    ws.send(JSON.stringify({ type: 'error', message }));
  }
}

const wss = new WebSocketServer({ port: PORT });

wss.on('connection', (ws) => {
  let room = null;
  let playerIndex = null;
  let token = null;

  ws.on('message', (raw) => {
    let msg;
    try {
      msg = JSON.parse(raw.toString());
    } catch (e) {
      return sendError(ws, 'Message must be valid JSON');
    }

    switch (msg.type) {
      case 'create_room': {
        const numPlayers = [2, 3, 4].includes(msg.numPlayers) ? msg.numPlayers : 4;
        const mode = msg.mode === 'quick' ? 'quick' : 'classic';
        const code = makeRoomCode();
        const game = new LudoGame({ numPlayers, mode });
        room = { code, game, clients: new Map(), tokens: new Map() };
        rooms.set(code, room);
        playerIndex = 0;
        token = makeToken();
        room.clients.set(ws, playerIndex);
        room.tokens.set(token, playerIndex);
        ws.send(JSON.stringify({ type: 'room_created', code, playerIndex, token }));
        sendState(room);
        break;
      }

      case 'join_room': {
        const target = rooms.get(String(msg.code || '').toUpperCase());
        if (!target) return sendError(ws, 'Room not found: ' + msg.code);
        // Reconnect: a known token resumes its seat.
        if (msg.token && target.tokens.has(msg.token)) {
          room = target;
          playerIndex = target.tokens.get(msg.token);
          token = msg.token;
          room.clients.set(ws, playerIndex);
          ws.send(JSON.stringify({ type: 'rejoined', code: room.code, playerIndex }));
          return sendState(room);
        }
        const taken = new Set(target.clients.values());
        const free = target.game.players.findIndex((_, i) => !taken.has(i));
        if (free === -1) return sendError(ws, 'Room is full');
        room = target;
        playerIndex = free;
        token = makeToken();
        room.clients.set(ws, playerIndex);
        room.tokens.set(token, playerIndex);
        ws.send(JSON.stringify({ type: 'room_joined', code: room.code, playerIndex, token }));
        sendState(room);
        break;
      }

      case 'roll': {
        if (!room) return sendError(ws, 'Join a room first');
        // AUTHORITATIVE: only the player whose turn it is may roll, and
        // only in the roll phase. The engine enforces both.
        if (room.game.currentPlayer !== playerIndex) {
          return sendError(ws, 'Not your turn');
        }
        try {
          const result = room.game.rollDice();
          broadcast(room, { type: 'rolled', player: playerIndex, ...result });
          sendState(room);
        } catch (err) {
          sendError(ws, err.message);
        }
        break;
      }

      case 'move': {
        if (!room) return sendError(ws, 'Join a room first');
        if (room.game.currentPlayer !== playerIndex) {
          return sendError(ws, 'Not your turn');
        }
        try {
          // AUTHORITATIVE: LudoGame.move() throws on any invalid move
          // (wrong phase, token cannot move that far, overshoot, ...).
          const result = room.game.move(msg.tokenIndex);
          broadcast(room, { type: 'moved', player: playerIndex, token: msg.tokenIndex, ...result });
          sendState(room);
          if (result.won) {
            broadcast(room, { type: 'game_over', winner: playerIndex });
          }
        } catch (err) {
          sendError(ws, err.message);
        }
        break;
      }

      case 'chat': {
        if (!room) return sendError(ws, 'Join a room first');
        const text = String(msg.text || '').slice(0, 200);
        if (!text.trim()) return;
        broadcast(room, { type: 'chat', player: playerIndex, text });
        break;
      }

      case 'react': {
        if (!room) return sendError(ws, 'Join a room first');
        const emoji = String(msg.emoji || '').slice(0, 8);
        broadcast(room, { type: 'reaction', player: playerIndex, emoji });
        break;
      }

      default:
        sendError(ws, 'Unknown message type: ' + msg.type);
    }
  });

  ws.on('close', () => {
    if (room) {
      room.clients.delete(ws);
      // Seat is kept via the player's token, so a reconnect can resume.
      // Empty rooms are kept in memory for now (Milestone 2: TTL + DB).
      broadcast(room, { type: 'player_left', player: playerIndex });
    }
  });
});

console.log(`Ludo Arena server stub listening on ws://localhost:${PORT}`);
console.log('Protocol: create_room | join_room | roll | move | chat | react');
