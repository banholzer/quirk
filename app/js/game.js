// The rules of keeping score. Pure functions: a game goes in, a new game comes
// out. Only players and turns are stored; everything else is computed.

export const MIN_PLAYERS = 2;
export const MAX_PLAYERS = 6;
export const QWIRKLE = 12;
export const LAST_TILE_BONUS = 6;

const sum = (numbers) => numbers.reduce((a, b) => a + b, 0);

// `people` is [{ name, say }] in seating order. `starter` is the index of the
// one who begins; from there it goes round the table. A player's `tile` is
// their colour and shape, and also their id.
export function createGame(people, starter = 0, now = Date.now()) {
  const seats = people.map((person, tile) => ({ ...person, tile }));
  return {
    id: now,
    players: [...seats.slice(starter), ...seats.slice(0, starter)],
    turns: [],
    end: null,
  };
}

// The people round the table for another game, in the order they played.
export function seating(game) {
  const first = game.players.findIndex((player) => player.tile === 0);
  return [...game.players.slice(first), ...game.players.slice(0, first)].map(({ name, say }) => ({ name, say }));
}

export const turnPoints = (turn) => sum(turn.rows) + (turn.bonus ?? 0);
export const turnsOf = (game, tile) => game.turns.filter((turn) => turn.tile === tile);
export const total = (game, tile) => sum(turnsOf(game, tile).map(turnPoints));

// The next player is the one with the fewest turns, in table order. That lets
// somebody who joins late catch up without a special case.
export function currentPlayer(game) {
  const counts = game.players.map((player) => turnsOf(game, player.tile).length);
  return game.players[counts.indexOf(Math.min(...counts))];
}

export const round = (game) => turnsOf(game, currentPlayer(game).tile).length + 1;

export const hasName = (people, name) =>
  people.some((person) => person.name.toLowerCase() === name.trim().toLowerCase());

// Players can join until the first turn of round 2 is booked.
export const canJoin = (game) =>
  !game.end
  && game.players.length < MAX_PLAYERS
  && game.players.every((player) => turnsOf(game, player.tile).length <= 1);

export function join(game, person) {
  if (!canJoin(game) || hasName(game.players, person.name)) return game;
  const taken = game.players.map((player) => player.tile);
  const tile = [...Array(MAX_PLAYERS).keys()].find((i) => !taken.includes(i));
  return { ...game, players: [...game.players, { ...person, tile }] };
}

// `rows` holds the points of each row of the turn; empty means tiles were
// swapped or the player had to pass.
export const bookTurn = (game, rows) =>
  ({ ...game, turns: [...game.turns, { tile: currentPlayer(game).tile, rows }] });

export const editTurn = (game, index, rows) =>
  ({ ...game, turns: game.turns.map((turn, i) => (i === index ? { ...turn, rows } : turn)) });

export const editPlayer = (game, tile, changes) =>
  ({ ...game, players: game.players.map((player) => (player.tile === tile ? { ...player, ...changes } : player)) });

// Who gets the bonus for the last tile: the player whose points are being
// entered, or else the one whose turn was booked last.
export function lastTilePlayer(game, rows) {
  if (rows.length) return currentPlayer(game);
  const last = game.turns.at(-1);
  return last ? game.players.find((player) => player.tile === last.tile) : null;
}

export function endGame(game, rows, { bonus }, now = Date.now()) {
  const booked = rows.length > 0;
  const next = booked ? bookTurn(game, rows) : game;
  const last = next.turns.length - 1;
  return {
    ...next,
    turns: bonus ? next.turns.map((turn, i) => (i === last ? { ...turn, bonus: LAST_TILE_BONUS } : turn)) : next.turns,
    end: { at: now, booked },
  };
}

// Takes back the last step: the last row tapped, the end of the game or the
// last turn. A turn comes back as the rows being entered, ready to correct.
export function undo(game, rows) {
  if (rows.length) return { game, rows: rows.slice(0, -1) };
  if (game.end) {
    const turns = game.turns.map(({ bonus, ...turn }) => turn);
    const reopened = { ...game, turns, end: null };
    return game.end.booked ? undo(reopened, []) : { game: reopened, rows: [] };
  }
  const last = game.turns.at(-1);
  return last ? { game: { ...game, turns: game.turns.slice(0, -1) }, rows: last.rows } : { game, rows };
}

// Best first. Players with the same total share a rank.
export function standings(game) {
  const list = game.players
    .map((player) => ({ player, total: total(game, player.tile) }))
    .sort((a, b) => b.total - a.total);
  return list.map((entry) => ({ ...entry, rank: 1 + list.filter((other) => other.total > entry.total).length }));
}

export const winners = (game) => standings(game).filter((entry) => entry.rank === 1).map((entry) => entry.player);
