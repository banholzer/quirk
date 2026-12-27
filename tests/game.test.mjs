import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  bookTurn, canJoin, createGame, currentPlayer, editTurn, endGame, join,
  lastTilePlayer, round, seating, standings, total, turnPoints, undo, winners,
} from '../app/js/game.js';

const people = (...names) => names.map((name) => ({ name }));
const now = (game) => currentPlayer(game).name;
const play = (game, ...turns) => turns.reduce(bookTurn, game);

test('the examples from the printed rules', () => {
  for (const [rows, points] of [[[2, 2], 4], [[4, 3], 7], [[4, 2], 6], [[3, 2, 12], 17], [[4, 2, 4, 4], 14]]) {
    assert.equal(turnPoints({ rows }), points);
  }
});

test('the starter begins, then it goes round the table', () => {
  let game = createGame(people('Anna', 'Ben', 'Clara'), 1);
  const order = [];
  for (let i = 0; i < 4; i++) { order.push(`${round(game)} ${now(game)}`); game = bookTurn(game, [2]); }
  assert.deepEqual(order, ['1 Ben', '1 Clara', '1 Anna', '2 Ben']);
});

test('a swap scores nothing and passes the turn on', () => {
  const game = play(createGame(people('Anna', 'Ben')), []);
  assert.equal(total(game, 0), 0);
  assert.equal(now(game), 'Ben');
});

test('somebody who joins during round 1 plays after the others', () => {
  const game = join(play(createGame(people('Anna', 'Ben')), [3]), { name: 'Dora' });
  assert.equal(now(game), 'Ben');
  assert.equal(now(play(game, [2])), 'Dora');
  assert.equal(now(play(game, [2], [4])), 'Anna');
});

test('somebody who joins just after round 1 catches up first', () => {
  const game = join(play(createGame(people('Anna', 'Ben')), [3], [2]), { name: 'Dora' });
  assert.equal(now(game), 'Dora');
  assert.equal(round(game), 1);
  assert.equal(now(play(game, [2])), 'Anna');
});

test('nobody joins once round 2 has a turn, or twice, or as number seven', () => {
  const game = createGame(people('Anna', 'Ben'));
  assert.equal(canJoin(play(game, [3], [2], [2])), false);
  assert.equal(join(game, { name: ' anna' }).players.length, 2);
  assert.equal(canJoin(createGame(people('A', 'B', 'C', 'D', 'E', 'F'))), false);
});

test('undo takes back a row, then the last turn, which can be corrected', () => {
  const game = play(createGame(people('Anna', 'Ben')), [3, 12]);
  assert.deepEqual(undo(game, [2, 4]).rows, [2]);
  const back = undo(game, []);
  assert.equal(now(back.game), 'Anna');
  assert.deepEqual(back.rows, [3, 12]);
  assert.deepEqual(undo(createGame(people('A', 'B')), []).rows, []);
});

test('an older turn can be corrected without changing whose turn it is', () => {
  const game = editTurn(play(createGame(people('Anna', 'Ben')), [3], [2], [5]), 0, [4, 2]);
  assert.equal(total(game, 0), 11);
  assert.equal(now(game), 'Ben');
});

test('the last tile brings 6 points, also when the turn was booked already', () => {
  const game = play(createGame(people('Anna', 'Ben')), [3]);
  assert.equal(lastTilePlayer(game, [2]).name, 'Ben');
  assert.equal(total(endGame(game, [2], { bonus: true }), 1), 8);
  assert.equal(lastTilePlayer(game, []).name, 'Anna');
  assert.equal(total(endGame(game, [], { bonus: true }), 0), 9);
  assert.equal(total(endGame(game, [2], { bonus: false }), 1), 2);
});

test('ending the game can be undone exactly', () => {
  const game = play(createGame(people('Anna', 'Ben')), [3]);
  assert.deepEqual(undo(endGame(game, [2], { bonus: true }), []), { game, rows: [2] });
  assert.deepEqual(undo(endGame(game, [], { bonus: true }), []), { game, rows: [] });
});

test('equal totals share the win and the rank', () => {
  const game = play(createGame(people('Anna', 'Ben', 'Clara')), [3], [5], [5]);
  assert.deepEqual(standings(game).map((s) => `${s.rank} ${s.player.name} ${s.total}`), ['1 Ben 5', '1 Clara 5', '3 Anna 3']);
  assert.deepEqual(winners(game).map((p) => p.name), ['Ben', 'Clara']);
});

test('another game keeps the order of play, also of somebody who joined late', () => {
  const game = join(createGame([{ name: 'Anna' }, { name: 'Ben' }, { name: 'Clara' }], 1), { name: 'Dora' });
  assert.deepEqual(game.players.map((p) => p.name), ['Ben', 'Clara', 'Anna', 'Dora']);
  assert.deepEqual(seating(game).map((p) => p.name), ['Anna', 'Dora', 'Ben', 'Clara']);
});
