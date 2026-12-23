/**
 * Ludo Arena — Core Ludo Engine (Milestone 1)
 *
 * Plain JavaScript, zero framework dependencies. Works in Node (CommonJS)
 * and in the browser (window.LudoArena).
 *
 * Board model
 * -----------
 * - Main track: 52 cells, indices 0..51, clockwise.
 * - Start offsets: red 0, green 13, yellow 26, blue 39.
 * - Safe cells (absolute track indices): 0, 8, 13, 21, 26, 34, 39, 47.
 *   The four start cells are safe; the other four are "star" cells.
 * - Star cells: 8, 21, 34, 47 (safe + traditionally drawn as a star).
 * - Token progress: -1 = in base, 0..50 = on the main track,
 *   51..55 = home column, 56 = finished (home / centre).
 * - Absolute track cell for a token on the main track:
 *     (startOffset + progress) % 52
 * - A token needs an exact roll to reach 56. Overshoot is not a valid move.
 *
 * Rules implemented
 * -----------------
 * - A 6 is required to leave the base.
 * - Extra turn on: rolling a 6, capturing an opponent token, a token
 *   reaching home (progress 56).
 * - Three consecutive 6s forfeit the turn (no move on the third 6).
 * - Capture: landing on a non-safe cell occupied by opponent token(s)
 *   sends those tokens back to base. No capture on safe/star cells.
 * - Own tokens may share a cell (stacking).
 * - Win: the first player to bring all 4 tokens home wins the game.
 *   (Milestone 1: game ends at the first winner; 2nd/3rd place
 *   continuation is a Milestone 2 feature.)
 * - Turn timer: configurable per-turn limit; the engine exposes
 *   startTurnTimer / getTimeLeftMs / isTurnExpired / onTimeout so the
 *   UI or server can enforce it.
 * - Valid-move detection and a move suggestion (best move by the
 *   Intermediate scoring heuristic).
 *
 * AI levels
 * ----------
 * - beginner:     random valid move.
 * - intermediate: prefers capture > finishing a token > entering the
 *   home column > landing on a safe cell > leaving base.
 * - advanced:     intermediate scoring plus blocking (stacking own
 *   tokens), token-spread balancing, and avoiding landing in an
 *   opponent's capture range on a non-safe cell.
 */

'use strict';

const COLORS = ['red', 'green', 'yellow', 'blue'];
const START_OFFSETS = { red: 0, green: 13, yellow: 26, blue: 39 };
const SAFE_CELLS = [0, 8, 13, 21, 26, 34, 39, 47];
const STAR_CELLS = [8, 21, 34, 47];
const TRACK_LENGTH = 52;
const HOME_COLUMN_LENGTH = 5;
const FINISH_PROGRESS = 56; // progress value meaning "home"
const TOKENS_PER_PLAYER = 4;
const DEFAULT_TURN_LIMIT_MS = 30000;

function isSafeCell(absIndex) {
  return SAFE_CELLS.includes(absIndex);
}

function isStarCell(absIndex) {
  return STAR_CELLS.includes(absIndex);
}

function absoluteCell(color, progress) {
  // Returns the absolute track index (0..51) for a token on the main
  // track, or null when the token is in base / home column / finished.
  if (progress < 0 || progress > 50) return null;
  return (START_OFFSETS[color] + progress) % TRACK_LENGTH;
}

function cloneTokens(tokens) {
  return tokens.map((t) => ({ progress: t.progress }));
}

class LudoGame {
  /**
   * @param {Object} opts
   * @param {number} [opts.numPlayers=4]  2, 3 or 4
   * @param {string} [opts.mode='classic'] 'classic' | 'quick'
   * @param {number} [opts.turnLimitMs] per-turn limit; quick = 15000
   * @param {Array}  [opts.players] optional player descriptors:
   *   [{ name, isAI, aiLevel }] — colours are assigned in order
   *   red, green, yellow, blue. With 2 players the colours are
   *   red and yellow (opposite corners); with 3, red/green/yellow.
   */
  constructor(opts = {}) {
    const numPlayers = opts.numPlayers || 4;
    if (![2, 3, 4].includes(numPlayers)) {
      throw new Error('numPlayers must be 2, 3 or 4');
    }
    this.mode = opts.mode || 'classic';
    this.turnLimitMs =
      opts.turnLimitMs != null
        ? opts.turnLimitMs
        : this.mode === 'quick'
          ? 15000
          : DEFAULT_TURN_LIMIT_MS;

    const colourOrder =
      numPlayers === 2
        ? ['red', 'yellow']
        : numPlayers === 3
          ? ['red', 'green', 'yellow']
          : COLORS.slice();

    this.players = colourOrder.map((color, i) => {
      const desc = (opts.players && opts.players[i]) || {};
      return {
        color,
        name: desc.name || `Player ${i + 1}`,
        isAI: !!desc.isAI,
        aiLevel: desc.aiLevel || 'intermediate',
        tokens: Array.from({ length: TOKENS_PER_PLAYER }, () => ({
          progress: -1,
        })),
      };
    });

    this.numPlayers = numPlayers;
    this.currentPlayer = 0;
    this.diceValue = null;
    this.phase = 'roll'; // 'roll' | 'move' | 'over'
    this.consecutiveSixes = 0;
    this.winner = null; // player index or null
    this.winnerColor = null;
    this.turnCount = 0;
    this.moveCount = 0;
    this.log = [];
    this.turnDeadline = null;
    this.startTurnTimer();
  }

  // ---- board helpers -------------------------------------------------

  tokenCell(playerIndex, tokenIndex) {
    const player = this.players[playerIndex];
    const progress = player.tokens[tokenIndex].progress;
    if (progress === -1) return { type: 'base' };
    if (progress === FINISH_PROGRESS) return { type: 'finished' };
    if (progress >= 51) {
      return { type: 'home', homeIndex: progress - 51, color: player.color };
    }
    const abs = absoluteCell(player.color, progress);
    return {
      type: 'track',
      abs,
      safe: isSafeCell(abs),
      star: isStarCell(abs),
    };
  }

  /** Tokens (as {player, token}) sitting on an absolute track cell. */
  tokensOnCell(absIndex) {
    const out = [];
    this.players.forEach((player, pi) => {
      player.tokens.forEach((token, ti) => {
        if (token.progress >= 0 && token.progress <= 50) {
          if (absoluteCell(player.color, token.progress) === absIndex) {
            out.push({ player: pi, token: ti });
          }
        }
      });
    });
    return out;
  }

  /** Is a token of `playerIndex` currently in danger of being captured? */
  isTokenInDanger(playerIndex, tokenIndex) {
    const cell = this.tokenCell(playerIndex, tokenIndex);
    if (cell.type !== 'track' || cell.safe) return false;
    // An opponent within 1..6 steps behind can capture it next roll.
    for (let pi = 0; pi < this.players.length; pi++) {
      if (pi === playerIndex) continue;
      const opp = this.players[pi];
      for (const token of opp.tokens) {
        if (token.progress < 0 || token.progress > 50) continue;
        const oppAbs = absoluteCell(opp.color, token.progress);
        const dist = (cell.abs - oppAbs + TRACK_LENGTH) % TRACK_LENGTH;
        if (dist >= 1 && dist <= 6) return true;
      }
    }
    return false;
  }

  // ---- valid moves ----------------------------------------------------

  validMoves(playerIndex) {
    if (this.phase !== 'move' || this.diceValue == null) return [];
    const player = this.players[playerIndex];
    const die = this.diceValue;
    const moves = [];
    player.tokens.forEach((token, ti) => {
      if (token.progress === -1) {
        if (die === 6) moves.push(ti);
      } else if (token.progress < FINISH_PROGRESS) {
        if (token.progress + die <= FINISH_PROGRESS) moves.push(ti);
      }
    });
    return moves;
  }

  hasValidMove(playerIndex) {
    return this.validMoves(playerIndex).length > 0;
  }

  // ---- dice / turn flow ----------------------------------------------

  /**
   * Roll the dice for the current player.
   * @param {number} [forcedValue] 1..6 — used by tests / deterministic play.
   * @returns {{value:number, validMoves:number[], threeSixesForfeit:boolean}}
   */
  rollDice(forcedValue) {
    if (this.phase === 'over') throw new Error('Game is over');
    if (this.phase !== 'roll') throw new Error('Not in roll phase');
    const value =
      forcedValue != null
        ? forcedValue
        : 1 + Math.floor(Math.random() * 6);
    if (value < 1 || value > 6) throw new Error('Dice value must be 1..6');
    this.diceValue = value;

    if (value === 6) {
      this.consecutiveSixes += 1;
    } else {
      this.consecutiveSixes = 0;
    }

    // Three consecutive 6s: the turn is forfeited, no move is made.
    if (this.consecutiveSixes >= 3) {
      this._log(
        `${this.players[this.currentPlayer].name} rolled a third 6 — turn forfeited`
      );
      this.consecutiveSixes = 0;
      this.diceValue = null;
      this._endTurn();
      return { value, validMoves: [], threeSixesForfeit: true };
    }

    const moves = this.validMovesForCurrent();
    if (moves.length === 0) {
      this._log(
        `${this.players[this.currentPlayer].name} rolled ${value} — no valid move`
      );
      this.diceValue = null;
      if (value === 6) {
        // Rolled a 6 but cannot move: the extra turn still applies,
        // the player rolls again.
        this.phase = 'roll';
        this.startTurnTimer();
        return { value, validMoves: [], threeSixesForfeit: false };
      }
      this._endTurn();
      return { value, validMoves: [], threeSixesForfeit: false };
    }

    this.phase = 'move';
    this.startTurnTimer();
    return { value, validMoves: moves, threeSixesForfeit: false };
  }

  validMovesForCurrent() {
    if (this.phase !== 'move' && this.diceValue == null) return [];
    // validMoves() checks phase === 'move'; during rollDice we have just
    // set diceValue but not phase yet, so compute directly here.
    const player = this.players[this.currentPlayer];
    const die = this.diceValue;
    const moves = [];
    player.tokens.forEach((token, ti) => {
      if (token.progress === -1) {
        if (die === 6) moves.push(ti);
      } else if (token.progress < FINISH_PROGRESS) {
        if (token.progress + die <= FINISH_PROGRESS) moves.push(ti);
      }
    });
    return moves;
  }

  /**
   * Move one of the current player's tokens.
   * @returns {{captured:Array, extraTurn:boolean, finishedToken:boolean,
   *   won:boolean, newProgress:number}}
   */
  move(tokenIndex) {
    if (this.phase === 'over') throw new Error('Game is over');
    if (this.phase !== 'move') throw new Error('Not in move phase');
    const pi = this.currentPlayer;
    const player = this.players[pi];
    const valid = this.validMoves(pi);
    if (!valid.includes(tokenIndex)) {
      throw new Error(
        `Invalid move: token ${tokenIndex} cannot move ${this.diceValue}`
      );
    }
    const die = this.diceValue;
    const token = player.tokens[tokenIndex];
    const fromProgress = token.progress;
    const newProgress = fromProgress === -1 ? 0 : fromProgress + die;
    token.progress = newProgress;
    this.moveCount += 1;

    const finishedToken = newProgress === FINISH_PROGRESS;
    let captured = [];
    let extraTurn = false;

    // Capture check — only on the main track, never on a safe cell.
    if (newProgress >= 0 && newProgress <= 50) {
      const abs = absoluteCell(player.color, newProgress);
      if (!isSafeCell(abs)) {
        const occupants = this.tokensOnCell(abs).filter(
          (o) => o.player !== pi
        );
        if (occupants.length > 0) {
          captured = occupants.map((o) => ({
            player: o.player,
            token: o.token,
            color: this.players[o.player].color,
          }));
          occupants.forEach((o) => {
            this.players[o.player].tokens[o.token].progress = -1;
          });
        }
      }
    }

    if (die === 6 || captured.length > 0 || finishedToken) extraTurn = true;

    this._log(
      `${player.name} moved token ${tokenIndex + 1} ` +
        `${fromProgress === -1 ? 'out of base' : `from ${fromProgress} to ${newProgress}`}` +
        (captured.length ? ` — captured ${captured.length} token(s)` : '') +
        (finishedToken ? ' — token home!' : '')
    );

    // Win check: all four tokens home.
    const won = player.tokens.every((t) => t.progress === FINISH_PROGRESS);
    this.diceValue = null;

    if (won) {
      this.winner = pi;
      this.winnerColor = player.color;
      this.phase = 'over';
      this.turnDeadline = null;
      this._log(`${player.name} wins the game!`);
      return { captured, extraTurn, finishedToken, won: true, newProgress };
    }

    if (extraTurn) {
      this.phase = 'roll';
      this.startTurnTimer();
    } else {
      this._endTurn();
    }
    return { captured, extraTurn, finishedToken, won: false, newProgress };
  }

  /** Pass the turn without moving (used by the UI when a player gives up). */
  passTurn() {
    if (this.phase === 'over') return;
    this.diceValue = null;
    this.consecutiveSixes = 0;
    this._endTurn();
  }

  _endTurn() {
    this.consecutiveSixes = 0;
    this.currentPlayer = (this.currentPlayer + 1) % this.players.length;
    this.turnCount += 1;
    this.phase = 'roll';
    this.diceValue = null;
    this.startTurnTimer();
  }

  // ---- turn timer ------------------------------------------------------

  startTurnTimer(now = Date.now()) {
    this.turnDeadline = now + this.turnLimitMs;
  }

  getTimeLeftMs(now = Date.now()) {
    if (this.turnDeadline == null || this.phase === 'over') return 0;
    return Math.max(0, this.turnDeadline - now);
  }

  isTurnExpired(now = Date.now()) {
    return this.phase !== 'over' && this.getTimeLeftMs(now) <= 0;
  }

  /**
   * Called when the turn timer expires. The current player auto-plays
   * the suggested move if there is one, otherwise the turn passes.
   * @returns {{action:'auto-moved'|'passed', move:Object|null}}
   */
  onTimeout() {
    if (this.phase === 'over') return { action: 'passed', move: null };
    if (this.phase === 'roll') {
      // Never got to roll: just pass the turn.
      this._log(`${this.players[this.currentPlayer].name} timed out (no roll)`);
      this._endTurn();
      return { action: 'passed', move: null };
    }
    const suggestion = this.suggestMove(this.currentPlayer, 'intermediate');
    if (suggestion != null) {
      const result = this.move(suggestion);
      return { action: 'auto-moved', move: { token: suggestion, ...result } };
    }
    this._log(`${this.players[this.currentPlayer].name} timed out`);
    this._endTurn();
    return { action: 'passed', move: null };
  }

  // ---- AI ---------------------------------------------------------------

  /**
   * Score a candidate move for `playerIndex` moving `tokenIndex` by the
   * current dice value. Higher is better.
   */
  scoreMove(playerIndex, tokenIndex, level = 'intermediate') {
    const player = this.players[playerIndex];
    const token = player.tokens[tokenIndex];
    const die = this.diceValue;
    if (die == null) return -Infinity;
    const from = token.progress;
    const to = from === -1 ? 0 : from + die;
    let score = 0;

    if (to === FINISH_PROGRESS) score += 60; // bring a token home
    if (from === -1) score += 15; // get a token out of base
    if (to >= 51 && to < FINISH_PROGRESS) score += 25; // home column

    if (to >= 0 && to <= 50) {
      const abs = absoluteCell(player.color, to);
      if (isSafeCell(abs)) score += 20;
      if (isStarCell(abs)) score += 5;
      // Capture?
      const occupants = this.tokensOnCell(abs).filter(
        (o) => o.player !== playerIndex
      );
      if (occupants.length > 0 && !isSafeCell(abs)) {
        score += 50;
        // Extra credit for capturing a token that is close to home.
        occupants.forEach((o) => {
          const oppProgress = this.players[o.player].tokens[o.token].progress;
          if (oppProgress >= 40) score += 15;
        });
      }
      // Stacking with an own token (a block).
      const ownHere = this.tokensOnCell(abs).filter(
        (o) => o.player === playerIndex && o.token !== tokenIndex
      );
      if (ownHere.length > 0 && level === 'advanced') score += 15;
      // Leaving a token in danger.
      if (from >= 0 && from <= 50) {
        const fromAbs = absoluteCell(player.color, from);
        if (!isSafeCell(fromAbs) && this.isTokenInDanger(playerIndex, tokenIndex)) {
          score += 10; // moving a threatened token away
        }
      }
    }

    if (level === 'advanced') {
      // Avoid landing where an opponent can capture next roll.
      if (to >= 0 && to <= 50) {
        const abs = absoluteCell(player.color, to);
        if (!isSafeCell(abs)) {
          for (let pi = 0; pi < this.players.length; pi++) {
            if (pi === playerIndex) continue;
            const opp = this.players[pi];
            for (const t of opp.tokens) {
              if (t.progress < 0 || t.progress > 50) continue;
              const oppAbs = absoluteCell(opp.color, t.progress);
              const dist = (abs - oppAbs + TRACK_LENGTH) % TRACK_LENGTH;
              if (dist >= 1 && dist <= 6) score -= 30;
            }
          }
        }
      }
      // Token-spread: prefer advancing the least-advanced token so the
      // player does not leave one token stranded in base / far behind.
      const progresses = player.tokens.map((t) => t.progress);
      const minProgress = Math.min(...progresses);
      if (from === minProgress) score += 12;
      if (from === -1) {
        const outCount = progresses.filter((p) => p >= 0).length;
        if (outCount < 2) score += 8; // spread tokens out early
      }
    }
    return score;
  }

  /**
   * Choose a token for the current dice value.
   * @returns {number|null} token index, or null when there is no valid move.
   */
  aiChooseMove(playerIndex, level = 'intermediate') {
    const moves = this.validMoves(playerIndex);
    if (moves.length === 0) return null;
    if (level === 'beginner') {
      return moves[Math.floor(Math.random() * moves.length)];
    }
    let best = moves[0];
    let bestScore = -Infinity;
    for (const tokenIndex of moves) {
      const score = this.scoreMove(playerIndex, tokenIndex, level);
      if (score > bestScore) {
        bestScore = score;
        best = tokenIndex;
      }
    }
    return best;
  }

  /** Best suggested move for a human player (Intermediate heuristic). */
  suggestMove(playerIndex, level = 'intermediate') {
    return this.aiChooseMove(playerIndex, level);
  }

  // ---- state / persistence ----------------------------------------------

  serialize() {
    return JSON.stringify({
      version: 1,
      mode: this.mode,
      numPlayers: this.numPlayers,
      turnLimitMs: this.turnLimitMs,
      players: this.players.map((p) => ({
        color: p.color,
        name: p.name,
        isAI: p.isAI,
        aiLevel: p.aiLevel,
        tokens: cloneTokens(p.tokens),
      })),
      currentPlayer: this.currentPlayer,
      diceValue: this.diceValue,
      phase: this.phase,
      consecutiveSixes: this.consecutiveSixes,
      winner: this.winner,
      winnerColor: this.winnerColor,
      turnCount: this.turnCount,
      moveCount: this.moveCount,
      log: this.log.slice(-50),
    });
  }

  static deserialize(json) {
    const data = typeof json === 'string' ? JSON.parse(json) : json;
    const game = new LudoGame({
      numPlayers: data.numPlayers,
      mode: data.mode,
      turnLimitMs: data.turnLimitMs,
      players: data.players,
    });
    data.players.forEach((p, i) => {
      game.players[i].tokens = cloneTokens(p.tokens);
    });
    game.currentPlayer = data.currentPlayer;
    game.diceValue = data.diceValue;
    game.phase = data.phase;
    game.consecutiveSixes = data.consecutiveSixes || 0;
    game.winner = data.winner;
    game.winnerColor = data.winnerColor;
    game.turnCount = data.turnCount || 0;
    game.moveCount = data.moveCount || 0;
    game.log = data.log || [];
    game.startTurnTimer();
    return game;
  }

  /** Restart with the same players/mode. Returns a fresh game. */
  static rematch(game) {
    return new LudoGame({
      numPlayers: game.numPlayers,
      mode: game.mode,
      turnLimitMs: game.turnLimitMs,
      players: game.players.map((p) => ({
        name: p.name,
        isAI: p.isAI,
        aiLevel: p.aiLevel,
      })),
    });
  }

  getState() {
    return {
      mode: this.mode,
      numPlayers: this.numPlayers,
      currentPlayer: this.currentPlayer,
      currentColor: this.players[this.currentPlayer].color,
      diceValue: this.diceValue,
      phase: this.phase,
      winner: this.winner,
      winnerColor: this.winnerColor,
      timeLeftMs: this.getTimeLeftMs(),
      players: this.players.map((p) => ({
        color: p.color,
        name: p.name,
        isAI: p.isAI,
        aiLevel: p.aiLevel,
        tokens: p.tokens.map((t) => t.progress),
        finishedCount: p.tokens.filter((t) => t.progress === FINISH_PROGRESS)
          .length,
      })),
    };
  }

  _log(message) {
    this.log.push(message);
    if (this.log.length > 200) this.log.shift();
  }
}

const api = {
  LudoGame,
  COLORS,
  START_OFFSETS,
  SAFE_CELLS,
  STAR_CELLS,
  TRACK_LENGTH,
  FINISH_PROGRESS,
  TOKENS_PER_PLAYER,
  DEFAULT_TURN_LIMIT_MS,
  isSafeCell,
  isStarCell,
  absoluteCell,
};

if (typeof module !== 'undefined' && module.exports) {
  module.exports = api;
}
if (typeof window !== 'undefined') {
  window.LudoArena = api;
}
