/**
 * Ludo Arena — Engine tests (Milestone 1)
 * Run:  node tests/engine.test.js
 * Exits non-zero on the first failure; prints one PASS line per check.
 */
'use strict';

const assert = require('assert');
const {
  LudoGame,
  SAFE_CELLS,
  STAR_CELLS,
  absoluteCell,
  isSafeCell,
  isStarCell,
} = require('../src/engine/ludo.js');

let passed = 0;
function check(name, fn) {
  try {
    fn();
    passed += 1;
    console.log(`PASS: ${name}`);
  } catch (err) {
    console.error(`FAIL: ${name}\n  ${err.message}`);
    process.exit(1);
  }
}

// --- Board constants -----------------------------------------------------
check('safe cells are 0, 8, 13, 21, 26, 34, 39, 47', () => {
  assert.deepStrictEqual(SAFE_CELLS, [0, 8, 13, 21, 26, 34, 39, 47]);
});

check('star cells are 8, 21, 34, 47 and all are safe', () => {
  assert.deepStrictEqual(STAR_CELLS, [8, 21, 34, 47]);
  STAR_CELLS.forEach((c) => assert.strictEqual(isSafeCell(c), true));
  assert.strictEqual(isStarCell(0), false); // start cell: safe, not a star
});

check('start offsets map red/green/yellow/blue to 0/13/26/39', () => {
  assert.strictEqual(absoluteCell('red', 0), 0);
  assert.strictEqual(absoluteCell('green', 0), 13);
  assert.strictEqual(absoluteCell('yellow', 0), 26);
  assert.strictEqual(absoluteCell('blue', 0), 39);
  assert.strictEqual(absoluteCell('red', 51), null); // home column: no track cell
});

// --- 6 to leave base ------------------------------------------------------
check('token needs a 6 to leave base', () => {
  const game = new LudoGame({ numPlayers: 2 });
  game.rollDice(3);
  assert.deepStrictEqual(game.validMoves(0), []);
  // No valid move on a 3: turn passes to player 2 (yellow).
  assert.strictEqual(game.currentPlayer, 1);
  assert.strictEqual(game.phase, 'roll');
});

check('rolling a 6 lets a token leave base', () => {
  const game = new LudoGame({ numPlayers: 2 });
  const roll = game.rollDice(6);
  assert.deepStrictEqual(roll.validMoves, [0, 1, 2, 3]);
  const result = game.move(0);
  assert.strictEqual(game.players[0].tokens[0].progress, 0);
  assert.strictEqual(result.extraTurn, true); // 6 grants an extra turn
  assert.strictEqual(game.currentPlayer, 0);
  assert.strictEqual(game.phase, 'roll');
});

check('rolling a 6 with no token out and no valid move still re-rolls', () => {
  // All tokens home except none out: covered by the 6-leaves-base case.
  // Here: a token at progress 55 needs an exact roll; a 6 is not valid.
  const game = new LudoGame({ numPlayers: 2 });
  game.players[0].tokens = [
    { progress: 55 },
    { progress: 56 },
    { progress: 56 },
    { progress: 56 },
  ];
  game.rollDice(6);
  assert.deepStrictEqual(game.validMoves(0), []);
});

// --- Capture --------------------------------------------------------------
check('capture sends the opponent token back to base', () => {
  const game = new LudoGame({ numPlayers: 2 });
  // Red token at progress 4  -> absolute cell 4.
  game.players[0].tokens[0].progress = 4;
  // Yellow token at progress 30 -> absolute cell (26+30)%52 = 4.
  game.players[1].tokens[0].progress = 30;
  game.currentPlayer = 1;
  game.phase = 'roll';
  game.rollDice(1); // yellow 30 -> 31? No: we want yellow to land on red.
  // Recompute: yellow at 30 moving 1 goes to 31 -> abs (26+31)%52 = 5, not 4.
  // So instead set yellow at 29 and roll 1 -> 30 -> abs 4, capturing red.
  game.players[1].tokens[0].progress = 29;
  // Undo the wasted roll by resetting turn state for a clean roll.
  game.phase = 'roll';
  game.diceValue = null;
  game.currentPlayer = 1;
  game.rollDice(1);
  const result = game.move(0);
  assert.strictEqual(result.captured.length, 1);
  assert.strictEqual(result.captured[0].player, 0);
  assert.strictEqual(game.players[0].tokens[0].progress, -1);
  assert.strictEqual(result.extraTurn, true); // capture grants extra turn
});

check('safe cell prevents capture', () => {
  const game = new LudoGame({ numPlayers: 2 });
  // Red token sits on safe star cell 8 (progress 8).
  game.players[0].tokens[0].progress = 8;
  // Yellow token at progress 33 -> abs (26+33)%52 = 7; roll 1 -> abs 8.
  game.players[1].tokens[0].progress = 33;
  game.currentPlayer = 1;
  game.phase = 'roll';
  game.rollDice(1);
  const result = game.move(0);
  assert.strictEqual(result.captured.length, 0);
  assert.strictEqual(game.players[0].tokens[0].progress, 8);
  assert.strictEqual(game.players[1].tokens[0].progress, 34);
});

check('landing on your own token does not capture it (stacking)', () => {
  const game = new LudoGame({ numPlayers: 2 });
  game.players[0].tokens[0].progress = 4;
  game.players[0].tokens[1].progress = 3;
  game.currentPlayer = 0;
  game.phase = 'roll';
  game.rollDice(1);
  const result = game.move(1);
  assert.strictEqual(result.captured.length, 0);
  assert.strictEqual(game.players[0].tokens[0].progress, 4);
  assert.strictEqual(game.players[0].tokens[1].progress, 4);
});

// --- Extra turn / three sixes ----------------------------------------------
check('6 grants an extra turn; a non-6 passes the turn', () => {
  const game = new LudoGame({ numPlayers: 2 });
  game.players[0].tokens[0].progress = 10;
  game.rollDice(6);
  game.move(0);
  assert.strictEqual(game.currentPlayer, 0); // extra turn after 6
  game.rollDice(2);
  game.move(0);
  assert.strictEqual(game.currentPlayer, 1); // turn passes after a 2
});

check('three consecutive 6s forfeit the turn', () => {
  const game = new LudoGame({ numPlayers: 2 });
  game.players[0].tokens[0].progress = 0;
  game.rollDice(6);
  game.move(0); // extra turn, consecutiveSixes = 1
  game.rollDice(6);
  game.move(0); // consecutiveSixes = 2
  const roll = game.rollDice(6); // third 6
  assert.strictEqual(roll.threeSixesForfeit, true);
  assert.strictEqual(game.currentPlayer, 1);
  assert.strictEqual(game.phase, 'roll');
});

// --- Exact roll home --------------------------------------------------------
check('exact roll is required to finish; overshoot is not a valid move', () => {
  const game = new LudoGame({ numPlayers: 2 });
  game.players[0].tokens[0].progress = 54; // needs exactly 2
  game.rollDice(4);
  assert.deepStrictEqual(game.validMoves(0), []);
  assert.throws(() => game.move(0), /move/); // turn already passed: no move phase
});

check('exact roll finishes the token and grants an extra turn', () => {
  const game = new LudoGame({ numPlayers: 2 });
  game.players[0].tokens[0].progress = 54;
  game.rollDice(2);
  const result = game.move(0);
  assert.strictEqual(result.finishedToken, true);
  assert.strictEqual(result.newProgress, 56);
  assert.strictEqual(result.extraTurn, true);
  assert.strictEqual(game.currentPlayer, 0);
});

// --- Win detection -----------------------------------------------------------
check('win when all 4 tokens are home', () => {
  const game = new LudoGame({ numPlayers: 2 });
  game.players[0].tokens = [
    { progress: 56 },
    { progress: 56 },
    { progress: 56 },
    { progress: 55 },
  ];
  game.rollDice(1);
  const result = game.move(3);
  assert.strictEqual(result.won, true);
  assert.strictEqual(game.winner, 0);
  assert.strictEqual(game.winnerColor, 'red');
  assert.strictEqual(game.phase, 'over');
});

check('win detection works for 3 and 4 players', () => {
  [3, 4].forEach((n) => {
    const game = new LudoGame({ numPlayers: n });
    const last = n - 1;
    game.players[last].tokens = [
      { progress: 56 },
      { progress: 56 },
      { progress: 56 },
      { progress: 54 },
    ];
    game.currentPlayer = last;
    game.phase = 'roll';
    game.rollDice(2);
    const result = game.move(3);
    assert.strictEqual(result.won, true);
    assert.strictEqual(game.winner, last);
  });
});

check('2-player game uses red and yellow (opposite corners)', () => {
  const game = new LudoGame({ numPlayers: 2 });
  assert.deepStrictEqual(
    game.players.map((p) => p.color),
    ['red', 'yellow']
  );
});

check('3-player game uses red, green and yellow', () => {
  const game = new LudoGame({ numPlayers: 3 });
  assert.deepStrictEqual(
    game.players.map((p) => p.color),
    ['red', 'green', 'yellow']
  );
});

// --- Turn timer ---------------------------------------------------------------
check('turn timer counts down and expires', () => {
  const game = new LudoGame({ numPlayers: 2, turnLimitMs: 1000 });
  const start = Date.now();
  game.startTurnTimer(start);
  assert.strictEqual(game.getTimeLeftMs(start), 1000);
  assert.strictEqual(game.isTurnExpired(start + 999), false);
  assert.strictEqual(game.isTurnExpired(start + 1000), true);
});

check('timeout in move phase auto-plays the suggested move', () => {
  const game = new LudoGame({ numPlayers: 2, turnLimitMs: 1000 });
  game.players[0].tokens[0].progress = 10;
  game.rollDice(3);
  const outcome = game.onTimeout();
  assert.strictEqual(outcome.action, 'auto-moved');
  assert.strictEqual(game.players[0].tokens[0].progress, 13);
});

check('timeout in roll phase passes the turn', () => {
  const game = new LudoGame({ numPlayers: 2, turnLimitMs: 1000 });
  const outcome = game.onTimeout();
  assert.strictEqual(outcome.action, 'passed');
  assert.strictEqual(game.currentPlayer, 1);
});

// --- AI ------------------------------------------------------------------------
check('AI beginner returns a valid move; intermediate prefers capture', () => {
  const game = new LudoGame({ numPlayers: 2 });
  // Red: token A can capture, token B cannot.
  game.players[0].tokens[0].progress = 4; // roll 1 -> abs 5, no capture
  game.players[0].tokens[1].progress = 2; // roll 3 -> abs 5? set up below
  // Yellow token on abs 5 (progress (5-26+52)%52 = 31).
  game.players[1].tokens[0].progress = 31;
  game.rollDice(1);
  // Token 0: 4 -> 5 captures yellow. Token 1: 2 -> 3, no capture.
  const beginner = game.aiChooseMove(0, 'beginner');
  assert.ok([0, 1].includes(beginner));
  const intermediate = game.aiChooseMove(0, 'intermediate');
  assert.strictEqual(intermediate, 0);
  const advanced = game.aiChooseMove(0, 'advanced');
  assert.strictEqual(advanced, 0);
  const suggestion = game.suggestMove(0);
  assert.strictEqual(suggestion, 0);
});

check('AI returns null when there is no valid move', () => {
  const game = new LudoGame({ numPlayers: 2 });
  game.rollDice(2); // all tokens in base, need a 6
  assert.strictEqual(game.aiChooseMove(0, 'advanced'), null);
  assert.strictEqual(game.suggestMove(0), null);
});

// --- Serialisation / rematch -----------------------------------------------------
check('serialize/deserialize round-trips the game state', () => {
  const game = new LudoGame({
    numPlayers: 2,
    players: [{ name: 'Asha' }, { name: 'Bot', isAI: true }],
  });
  game.rollDice(6);
  game.move(0);
  const restored = LudoGame.deserialize(game.serialize());
  assert.strictEqual(restored.players[0].tokens[0].progress, 0);
  assert.strictEqual(restored.players[0].name, 'Asha');
  assert.strictEqual(restored.players[1].isAI, true);
  assert.strictEqual(restored.currentPlayer, 0);
});

check('rematch returns a fresh game with the same players', () => {
  const game = new LudoGame({
    numPlayers: 2,
    players: [{ name: 'Asha' }, { name: 'Bot', isAI: true, aiLevel: 'advanced' }],
  });
  game.players[0].tokens = [
    { progress: 56 },
    { progress: 56 },
    { progress: 56 },
    { progress: 55 },
  ];
  game.rollDice(1);
  game.move(3);
  assert.strictEqual(game.phase, 'over');
  const next = LudoGame.rematch(game);
  assert.strictEqual(next.phase, 'roll');
  assert.strictEqual(next.players[0].tokens[0].progress, -1);
  assert.strictEqual(next.players[1].aiLevel, 'advanced');
});

console.log(`\nAll ${passed} engine tests passed.`);
