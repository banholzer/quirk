import {
  MAX_PLAYERS, MIN_PLAYERS, QWIRKLE, bookTurn, canJoin, createGame, currentPlayer,
  editPlayer, editTurn, endGame, hasName, join, lastTilePlayer, round, seating, standings,
  total, turnPoints, undo, winners,
} from './game.js';
import { keepAwake } from './awake.js';
import { ICONS, TILES, shape, stone, tally } from './draw.js';
import { install, installWay, onInstallChange } from './install.js';
import { startOffline, updateWhenIdle } from './offline.js';
import { startReordering } from './reorder.js';
import { playFanfare, playKey, playMotif, setPlayThroughMute, soundLog } from './sound.js';
import { isDull, onVoicesChanged, speak, stopSpeaking, voicesFor } from './speech.js';
import { load, save } from './store.js';
import { LANGUAGES, TEXTS, phoneLanguage, regionOf } from './texts.js';
import { VERSION } from './version.js';

const app = document.getElementById('app');
const sheet = document.getElementById('sheet');
const toast = document.getElementById('toast');
const installHint = document.getElementById('install');

const state = load();
// What is on screen but not worth keeping.
const view = {
  screen: state.game ? 'game' : 'setup', // 'setup', 'starter', 'game' or 'history'
  editing: null,   // { index, rows } while an older turn is corrected
  drawn: 0,        // tally marks of the current turn that are drawn already
};

const language = () => (state.language in TEXTS ? state.language : phoneLanguage());
let t = TEXTS[language()];

const escape = (text) => String(text).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const sum = (numbers) => numbers.reduce((a, b) => a + b, 0);
const spoken = (player) => player.say || player.name;
const colorOf = (player) => `--accent:var(--${TILES[player.tile].color})`;

/* Sound */

const SOUND_MODES = ['speech', 'sound', 'off'];

const TONES = [
  { id: 'normal', pitch: 1, rate: 1 },
  { id: 'bright', pitch: 1.2, rate: 1 },
  { id: 'lively', pitch: 1.3, rate: 1.12 },
];
const tone = () => TONES.find((item) => item.id === state.tone) ?? TONES[0];
const voicesHere = () => voicesFor(language(), regionOf(language()));
const chosenVoice = () => {
  const voices = voicesHere();
  return voices.find((voice) => voice.voiceURI === state.voice) ?? voices[0];
};
const speakNow = (text) => speak(text, { language: regionOf(language()), voice: chosenVoice(), pitch: tone().pitch, rate: tone().rate });

let speechTimer;
function announce(play, text) {
  clearTimeout(speechTimer);
  stopSpeaking(); // or it would drown the sound
  if (state.sound === 'off') return;
  const length = play();
  if (state.sound === 'speech') speechTimer = setTimeout(() => speakNow(text), length);
}
const announceNext = () => {
  const player = currentPlayer(state.game);
  announce(() => playMotif(player.tile), t.sayIsUp(spoken(player)));
};

/* Screens */

function setupScreen() {
  const open = state.people.filter((person) => !hasName(state.seats, person.name));
  const full = state.seats.length >= MAX_PLAYERS;
  return `
    <main class="page">
      <header class="brand"><img src="icons/icon.svg" alt=""><h1>Quirk</h1>
        <button class="round" data-do="share" aria-label="${t.shareApp}">${ICONS.share}</button>
        <button class="round" data-do="settings" aria-label="${t.settings}">${ICONS.settings}</button></header>
      <h2>${t.whoPlays}</h2>
      <p class="muted">${t.seating}${state.seats.length > 1 ? ` ${t.reorder}` : ''}</p>
      <ol class="seats">${state.seats.map((person, i) => `
        <li>${state.seats.length > 1 ? `<button class="grip" data-do="seat-up" data-index="${i}" aria-label="${escape(i ? t.moveUp(person.name) : t.moveLast(person.name))}">${ICONS.grip}</button>` : ''}${stone(i)}<span class="name">${escape(person.name)}</span>
          <button class="round" data-do="unseat" data-index="${i}" aria-label="${escape(t.unseat(person.name))}">×</button></li>`).join('')}
      </ol>
      ${full ? `<p class="muted">${t.full}</p>` : nameForm('seat')}
      ${!full && open.length ? `<div class="pills">${open.map((person) => `<button class="pill" data-do="seat-known" data-name="${escape(person.name)}">${escape(person.name)}</button>`).join('')}</div>` : ''}
      <button class="pill primary wide" data-do="to-starter" ${state.seats.length < MIN_PLAYERS ? 'disabled' : ''}>${t.next}</button>
      <footer>
        ${state.history.length ? `<button class="link" data-do="to-history">${t.oldGames}</button> · ` : ''}<a href="${t.imprintLink}">${t.imprint}</a> · <a href="https://github.com/banholzer/quirk">${t.source}</a>
        <p class="muted">${t.about(VERSION)}</p>
      </footer>
    </main>`;
}

const nameForm = (kind) => `
  <form class="name-form" data-form="${kind}">
    <input name="name" aria-label="${t.name}" placeholder="${t.name}" maxlength="20" autocomplete="off" autocapitalize="words" enterkeyhint="done">
    <button class="pill">${t.add}</button>
  </form>`;

const starterScreen = () => `
  <main class="page">
    <h2 class="big">${t.whoStarts}</h2>
    <p class="muted">${t.starterRule}</p>
    <div class="starters">${state.seats.map((person, i) => `
      <button class="pill starter" style="--accent:var(--${TILES[i].color})" data-do="start" data-index="${i}">${stone(i)}${escape(person.name)}</button>`).join('')}
    </div>
    <button class="pill wide" data-do="to-setup">${t.changeNames}</button>
  </main>`;

function gameScreen() {
  const { game } = state;
  const active = view.editing ? null : currentPlayer(game);
  // Larger marks as long as everybody still fits on the screen.
  const roomy = game.players.length <= 3 && sum(game.turns.map(turnPoints)) <= 240;
  return `
    <header class="bar">
      <h1>${t.round(round(game))}</h1>
      <button class="pill finish" data-do="ask-end">${ICONS.flag}<span>${t.finish}</span></button>
      <button class="round" data-do="settings" aria-label="${t.settings}">${ICONS.settings}</button>
    </header>
    <main class="players ${roomy ? 'roomy' : ''}">
      ${game.players.map((player) => playerRow(player, player === active)).join('')}
      ${canJoin(game) ? `<button class="pill join" data-do="ask-join">${t.addPlayer}</button>` : ''}
    </main>
    ${entryPanel()}`;
}

function playerRow(player, active) {
  const points = total(state.game, player.tile);
  return `
    <button class="player ${active ? 'active' : ''}" style="${colorOf(player)}" data-do="show-player" data-tile="${player.tile}"
      aria-label="${escape(t.playerState(player.name, points, active))}">
      ${stone(player.tile)}
      <span class="who"><span class="name">${escape(player.name)}</span>${tally(points)}</span>
      <span class="total">${points}</span>
    </button>`;
}

const ROWS = [2, 3, 4, 5]; // points of a row; six in a row are a Qwirkle

// iPhones do not vibrate for web pages, but their own switches tick when a
// finger taps them (a click by script does not count, since iOS 26.5). So an
// invisible switch covers each key there. The key below stays for VoiceOver.
const TICKING_SWITCH = !navigator.vibrate && 'switch' in HTMLInputElement.prototype;

const pointKey = (n, content = n, kind = '') => `
  <span class="cell ${kind}">
    <button class="pill key" data-do="row" data-points="${n}">${content}</button>
    ${TICKING_SWITCH ? '<label aria-hidden="true"><input type="checkbox" switch tabindex="-1"></label>' : ''}
  </span>`;

function entryPanel() {
  const { editing } = view;
  const rows = editing?.rows ?? state.rows;
  const player = editing
    ? state.game.players.find((p) => p.tile === state.game.turns[editing.index].tile)
    : currentPlayer(state.game);
  const points = sum(rows);
  const marks = tally(points, view.drawn);
  view.drawn = points;
  return `
    <section class="panel" style="${colorOf(player)}" aria-label="${t.enterPoints}">
      <header>
        <h2>${escape(editing ? t.editing(player.name) : t.isUp(player.name))}</h2>
        <button class="pill side" data-do="${editing ? 'edit-back' : 'undo'}" ${rows.length || (!editing && state.game.turns.length) ? '' : 'disabled'}>${ICONS.undo}${t.undo}</button>
      </header>
      <div class="entry">
        ${points ? `${marks}<span class="formula">${rows.length > 1 ? rows.join(' + ') : ''}</span>` : `
          <span class="hint">${t.tapRows}</span>
          ${editing ? `<button class="pill side" data-do="edit-cancel">${t.cancel}</button>` : `<button class="pill side" data-do="book">${t.noPoints}</button>`}`}
        ${points || editing ? `<output>${points}</output>` : ''}
      </div>
      <div class="keys">
        ${ROWS.map((n) => pointKey(n)).join('')}
        ${pointKey(QWIRKLE, `<span class="six">${TILES.map((_, i) => shape(i)).join('')}</span>Qwirkle ${QWIRKLE}`, 'qwirkle')}
        ${editing
          ? `<button class="pill done" data-do="edit-save">${t.saveTurn}</button>`
          : `<button class="pill done" data-do="book" ${rows.length ? '' : 'disabled'}>${t.done}</button>`}
      </div>
    </section>`;
}

const ranking = (game) => standings(game).map(({ player, total: points, rank }) => `
  <li class="player" style="${colorOf(player)}">
    ${stone(player.tile)}
    <span class="who"><span class="name">${rank}. ${escape(player.name)}</span>${tally(points)}</span>
    <span class="total">${points}</span>
  </li>`).join('');

const winText = (game) => t.wins(winners(game).map((player) => player.name));

const resultScreen = () => `
  <main class="page result">
    ${confetti()}
    <h2 class="big">${escape(winText(state.game))}!</h2>
    <ol class="ranking">${ranking(state.game)}</ol>
    <button class="pill primary wide" data-do="rematch">${t.rematch}</button>
    <div class="pills">
      <button class="pill" data-do="new-game">${t.newGame}</button>
      <button class="pill" data-do="undo">${t.reopen}</button>
    </div>
  </main>`;

const confetti = () => `<div class="confetti" aria-hidden="true">${Array.from({ length: 24 }, (_, i) =>
  `<span style="left:${(i * 37) % 100}%;animation-delay:${(i * 73) % 900}ms;animation-duration:${1800 + ((i * 191) % 1400)}ms">${shape(i % TILES.length)}</span>`).join('')}</div>`;

const historyScreen = () => `
  <main class="page">
    <h2 class="big">${t.oldGames}</h2>
    ${state.history.map((game, i) => `
      <article class="past">
        <h3>${new Date(game.end.at).toLocaleDateString(regionOf(language()), { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' })}</h3>
        <ol class="ranking">${ranking(game)}</ol>
        <button class="link" data-do="forget" data-index="${i}">${t.remove}</button>
      </article>`).join('') || `<p class="muted">${t.none}</p>`}
    <button class="pill wide" data-do="to-setup">${t.back}</button>
  </main>`;

/* Floating hint on the start page, as long as the app is not installed */

const INSTALL_AGAIN = 14 * 24 * 60 * 60 * 1000;

function renderInstallHint() {
  const way = view.screen === 'setup' && Date.now() >= state.installLater ? installWay() : null;
  document.body.classList.toggle('hinting', Boolean(way));
  const shown = way && `${way} ${language()}`;
  if (shown === (installHint.dataset.shown ?? null)) return; // leave it alone, or it slides in again
  installHint.hidden = !way;
  if (!way) { delete installHint.dataset.shown; return; }
  installHint.dataset.shown = shown;
  installHint.setAttribute('aria-label', t.installApp);
  installHint.innerHTML = `
    <img src="icons/icon.svg" alt="">
    <div><h2>${t.installTitle}</h2><p class="muted">${t.installWhy}</p></div>
    <button class="round" data-do="install-later" aria-label="${t.installLater}">×</button>
    <div class="how">${t.installHow[way]}</div>`;
}

const isIdle = () => !state.game && !state.seats.length && !app.querySelector('input')?.value && !sheet.open;

function render() {
  save(state);
  t = TEXTS[language()];
  document.documentElement.lang = language();
  const { screen } = view;
  keepAwake(screen === 'game' && !state.game.end);
  updateWhenIdle();
  renderInstallHint();
  const content = screen === 'game'
    ? (state.game.end ? resultScreen() : gameScreen())
    : { setup: setupScreen, starter: starterScreen, history: historyScreen }[screen]();
  const scroll = app.querySelector('.players')?.scrollTop ?? 0;
  app.className = screen === 'game' && !state.game.end ? 'playing' : '';
  app.innerHTML = content;
  const list = app.querySelector('.players');
  if (list) {
    list.scrollTop = scroll;
    list.querySelector('.active')?.scrollIntoView({ block: 'nearest' });
  }
}

/* Sheets */

function openSheet(html) {
  sheet.innerHTML = `${html}<button class="link" data-do="close">${t.close}</button>`;
  // Focus the sheet, not its first field, or phones open the keyboard at once.
  sheet.tabIndex = -1;
  if (!sheet.open) sheet.showModal();
  sheet.focus();
}

function endSheet() {
  const player = lastTilePlayer(state.game, state.rows);
  openSheet(`
    <h2>${t.isOver}</h2>
    ${player ? `
      <p>${t.bonusRule}</p>
      <button class="pill primary wide" style="${colorOf(player)}" data-do="end" data-bonus="1">${escape(t.playedLast(player.name))}</button>
      <button class="pill wide" data-do="end">${t.noBonus}</button>` : `<p>${t.nothingYet}</p>`}
    <button class="pill wide" data-do="discard">${t.discard}</button>`);
}

function settingsSheet() {
  openSheet(`
    <h2>${t.settings}</h2>
    <h3>Sprache · Language</h3>
    <div class="pills">${LANGUAGES.map(({ id, label }) => `<button class="pill" data-do="language" data-id="${id}" lang="${id}" aria-pressed="${id === language()}">${label}</button>`).join('')}</div>
    <h3>${t.sound}</h3>
    ${SOUND_MODES.map((mode) => `<button class="pill wide" data-do="sound" data-mode="${mode}" aria-pressed="${mode === state.sound}">${t.soundModes[mode]}</button>`).join('')}
    <p class="muted">${t.soundHelp}</p>
    ${state.sound === 'speech' ? `<div id="voices">${voiceOptions()}</div>` : ''}
    ${installWay() ? `<h3>${t.installApp}</h3><div class="how">${t.installHow[installWay()]}</div>` : ''}
    <h3>${t.passOn}</h3>
    <button class="pill primary wide" data-do="share">${ICONS.share}&nbsp;${t.share}</button>
    <button class="pill wide" data-do="qr">${t.showCode}</button>
    ${soundLog() ? `<details><summary>${t.soundLog}</summary><pre>${escape(soundLog())}</pre></details>` : ''}`);
}

// Always the public address, wherever this copy happens to run.
const ADDRESS = 'https://quirk.patrick-banholzer.de/';

// Opens the phone's share sheet. Browsers without one copy the address, and
// where that is not allowed either, the sheet with the address opens.
async function shareApp() {
  try {
    if (navigator.share) {
      await navigator.share({ title: 'Quirk', text: t.shareText, url: ADDRESS });
      return;
    }
    await navigator.clipboard.writeText(ADDRESS);
    sheet.close(); // it would cover the message
    say(t.copied);
  } catch (error) {
    if (error.name !== 'AbortError') qrSheet(); // AbortError: the user changed their mind
  }
}

let cardFile = null;

function qrSheet() {
  openSheet(`
    <h2>${t.codeTitle}</h2>
    <img class="qr" src="qr.svg" alt="${t.codeAlt}">
    <p class="address">quirk.patrick-banholzer.de</p>
    <a class="pill primary wide" href="${t.card}" target="_blank" data-do="card">${t.printCard}</a>
    <p class="muted">${t.cardHelp}</p>`);
  // The share sheet opens only right after a tap, so the file must be ready.
  const { card } = t;
  cardFile = null;
  fetch(card).then((response) => response.blob()).then((blob) => {
    cardFile = new File([blob], card, { type: 'application/pdf' });
  }).catch(() => { cardFile = null; });
}

// An installed iPhone app has no back button, so a PDF opened there would trap
// the user. The share sheet can print, save and send it instead.
function openCard(event) {
  if (navigator.standalone === undefined || !cardFile || !navigator.canShare?.({ files: [cardFile] })) return;
  event.preventDefault();
  navigator.share({ files: [cardFile] }).catch(() => {});
}

// Who the settings use as an example: the next player, or anybody.
const samplePlayer = () =>
  (state.game && !state.game.end ? currentPlayer(state.game) : { tile: 0, ...(state.seats[0] ?? { name: 'Ben' }) });

function voiceOptions() {
  const all = voicesHere();
  // English comes with dozens of voices, from many countries.
  const voices = all.slice(0, 8);
  const countries = new Set(voices.map((voice) => voice.lang.slice(-2))).size;
  const label = (voice) => `${voice.name}${isDull(voice) ? ` (${t.dullVoice})` : ''}${countries > 1 ? ` · ${voice.lang.slice(-2)}` : ''}`;
  const option = (action, id, label, on) =>
    `<button class="pill" data-do="${action}" data-id="${escape(id)}" aria-pressed="${on}">${escape(label)}</button>`;
  return `
    <h3>${t.toneOfVoice}</h3>
    <div class="pills">${TONES.map((item) => option('tone', item.id, t.tones[item.id], item === tone())).join('')}</div>
    ${voices.length > 1 ? `<h3>${t.voice}</h3>
      <div class="pills">${voices.map((voice) => option('voice', voice.voiceURI, label(voice), voice.voiceURI === chosenVoice().voiceURI)).join('')}</div>` : ''}`;
}

function tryVoice(changes) {
  Object.assign(state, changes);
  save(state);
  const { scrollTop } = sheet;
  settingsSheet();
  sheet.scrollTop = scrollTop;
  clearTimeout(speechTimer);
  speakNow(t.sayIsUp(spoken(samplePlayer())));
}

function joinSheet() {
  const open = state.people.filter((person) => !hasName(state.game.players, person.name));
  openSheet(`
    <h2>${t.whoJoins}</h2>
    ${nameForm('join')}
    <div class="pills">${open.map((person) => `<button class="pill" data-do="join-known" data-name="${escape(person.name)}">${escape(person.name)}</button>`).join('')}</div>`);
  sheet.querySelector('input').focus();
}

function playerSheet(tile) {
  const { game } = state;
  const player = game.players.find((p) => p.tile === tile);
  const turns = game.turns.map((turn, index) => ({ turn, index })).filter(({ turn }) => turn.tile === tile);
  openSheet(`
    <h2 class="with-stone">${stone(tile)}${escape(player.name)}</h2>
    <form class="fields" data-form="player" data-tile="${tile}">
      <label>${t.name} <input name="name" value="${escape(player.name)}" maxlength="20" autocomplete="off"></label>
      <label>${t.sayAs} <input name="say" value="${escape(player.say ?? '')}" placeholder="${escape(player.name)}" maxlength="30" autocomplete="off"></label>
      <div class="pills"><button class="pill primary" style="${colorOf(player)}">${t.save}</button>
        <button class="pill" type="button" data-do="listen">${t.listen}</button></div>
    </form>
    <h3>${t.turns}</h3>
    ${turns.length ? `<p class="muted">${t.tapToEdit}</p>
      <div class="pills">${turns.map(({ turn, index }, i) => `<button class="pill" data-do="edit" data-index="${index}" aria-label="${t.turnOf(i + 1, turnPoints(turn))}"><span class="muted">${i + 1}.</span>&nbsp;${turnPoints(turn)}</button>`).join('')}</div>` : `<p class="muted">${t.none}</p>`}`);
}

/* Actions */

let toastTimer;
function say(text) {
  clearTimeout(toastTimer);
  toast.textContent = text;
  toast.classList.add('on');
  toastTimer = setTimeout(() => toast.classList.remove('on'), 1800);
}

function remember(person) {
  state.people = [person, ...state.people.filter((p) => !hasName([p], person.name))].slice(0, 12);
}

function addSeat(person) {
  if (!person.name) return;
  if (hasName(state.seats, person.name)) { say(t.isSeated(person.name)); return; }
  state.seats.push(person);
  render();
}

function addPlayer(person) {
  if (!person.name) return;
  if (hasName(state.game.players, person.name)) { say(t.isPlaying(person.name)); return; }
  const before = currentPlayer(state.game).tile;
  state.game = join(state.game, person);
  remember(person);
  sheet.close();
  render();
  if (currentPlayer(state.game).tile !== before) announceNext();
}

function newPerson(form) {
  const name = form.elements.name.value.trim();
  return state.people.find((person) => hasName([person], name)) ?? { name };
}

// Moves a finished game to the list of old games.
function shelve() {
  if (state.game?.end) state.history = [state.game, ...state.history].slice(0, 50);
  state.game = null;
  state.rows = [];
}

const actions = {
  unseat: ({ index }) => { state.seats.splice(index, 1); render(); },
  // Dragging the grip is quicker, but a tap works with VoiceOver and a keyboard too.
  'seat-up': ({ index }) => {
    const from = Number(index);
    const [person] = state.seats.splice(from, 1);
    const to = from ? from - 1 : state.seats.length;
    state.seats.splice(to, 0, person);
    render();
    app.querySelectorAll('.grip')[to].focus();
  },
  'seat-known': ({ name }) => addSeat(state.people.find((person) => person.name === name)),
  'join-known': ({ name }) => addPlayer(state.people.find((person) => person.name === name)),
  'to-setup': () => { view.screen = 'setup'; render(); },
  'to-starter': () => { view.screen = 'starter'; render(); },
  'to-history': () => { view.screen = 'history'; render(); },
  start: ({ index }) => {
    state.game = createGame(state.seats, Number(index));
    state.rows = [];
    [...state.seats].reverse().forEach(remember);
    Object.assign(view, { screen: 'game', editing: null, drawn: 0 });
    render();
    const first = currentPlayer(state.game);
    announce(() => playMotif(first.tile), t.sayStarts(spoken(first)));
  },

  row: ({ points }) => {
    const n = Number(points);
    if (view.editing) view.editing.rows = [...view.editing.rows, n];
    else state.rows = [...state.rows, n];
    render();
    navigator.vibrate?.(n === QWIRKLE ? 40 : 15);
    if (state.sound === 'off') return;
    if (n === QWIRKLE) playFanfare();
    else playKey(n);
  },
  book: () => {
    state.game = bookTurn(state.game, state.rows);
    state.rows = [];
    view.drawn = 0;
    render();
    announceNext();
  },
  undo: () => {
    if (view.editing) { actions['edit-cancel'](); return; }
    Object.assign(state, undo(state.game, state.rows));
    view.drawn = sum(state.rows);
    render();
  },

  'show-player': ({ tile }) => playerSheet(Number(tile)),
  edit: ({ index }) => {
    view.editing = { index: Number(index), rows: [] };
    view.drawn = 0;
    sheet.close();
    render();
  },
  'edit-back': () => {
    view.editing.rows = view.editing.rows.slice(0, -1);
    view.drawn = sum(view.editing.rows);
    render();
  },
  'edit-cancel': () => { view.editing = null; view.drawn = sum(state.rows); render(); },
  'edit-save': () => {
    state.game = editTurn(state.game, view.editing.index, view.editing.rows);
    actions['edit-cancel']();
  },
  listen: (_, button) => {
    const { name, say: pronounced } = button.form.elements;
    speakNow(t.sayIsUp(pronounced.value.trim() || name.value.trim()));
  },

  settings: settingsSheet,
  language: ({ id }) => {
    state.language = id;
    render();
    settingsSheet();
  },
  install: async () => {
    const agreed = install(); // must start inside the tap
    sheet.close();
    if (!await agreed) state.installLater = Date.now() + INSTALL_AGAIN;
    render();
  },
  'install-later': () => { state.installLater = Date.now() + INSTALL_AGAIN; save(state); renderInstallHint(); },
  share: shareApp,
  qr: qrSheet,
  card: (_, link, event) => openCard(event),
  sound: ({ mode }) => {
    state.sound = mode;
    save(state);
    settingsSheet();
    announce(() => playMotif(samplePlayer().tile), t.sayIsUp(spoken(samplePlayer())));
  },
  tone: ({ id }) => tryVoice({ tone: id }),
  voice: ({ id }) => tryVoice({ voice: id }),
  'ask-join': joinSheet,
  'ask-end': endSheet,
  end: ({ bonus }) => {
    state.game = endGame(state.game, state.rows, { bonus: Boolean(bonus) });
    state.rows = [];
    Object.assign(view, { editing: null, drawn: 0 });
    sheet.close();
    render();
    scrollTo(0, 0);
    announce(playFanfare, winText({ ...state.game, players: state.game.players.map((p) => ({ ...p, name: spoken(p) })) }));
  },
  discard: (_, button) => {
    if (!button.dataset.sure) {
      button.dataset.sure = '1';
      button.textContent = t.discardSure;
      return;
    }
    sheet.close();
    shelve();
    actions['to-setup']();
  },
  rematch: () => {
    state.seats = seating(state.game);
    shelve();
    actions['to-starter']();
  },
  'new-game': () => { state.seats = []; shelve(); actions['to-setup'](); },
  forget: ({ index }) => { state.history.splice(index, 1); render(); },
  close: () => sheet.close(),
};

document.addEventListener('click', (event) => {
  if (event.target === sheet) { sheet.close(); return; }
  // A tap on a ticking switch clicks its label first, then the switch itself.
  // Only the second click counts: the phone has ticked by then.
  const cell = event.target.matches('.cell input') && event.target.closest('.cell');
  const button = cell ? cell.querySelector('[data-do]') : event.target.closest('[data-do]');
  if (button) actions[button.dataset.do](button.dataset, button, event);
});

document.addEventListener('submit', (event) => {
  event.preventDefault();
  const form = event.target;
  if (form.dataset.form === 'seat') {
    addSeat(newPerson(form));
    const input = app.querySelector('.name-form input');
    if (input) { input.value = ''; input.focus(); }
  } else if (form.dataset.form === 'join') {
    addPlayer(newPerson(form));
  } else {
    const tile = Number(form.dataset.tile);
    const name = form.elements.name.value.trim();
    const others = state.game.players.filter((player) => player.tile !== tile);
    if (!name || hasName(others, name)) { say(name ? t.isPlaying(name) : t.nameMissing); return; }
    const person = { name, say: form.elements.say.value.trim() };
    state.game = editPlayer(state.game, tile, person);
    remember(person);
    sheet.close();
    render();
  }
});

setPlayThroughMute(false);
view.drawn = sum(state.rows);
render();
onInstallChange(renderInstallHint);
voicesHere(); // asks the phone to load its voices
onVoicesChanged(() => {
  const box = document.getElementById('voices');
  if (box) box.innerHTML = voiceOptions();
});
startReordering(app, {
  // Colour and shape belong to the place, not to the person.
  restack: (list) => [...list.children].forEach((row, i) => { row.querySelector('.stone').outerHTML = stone(i); }),
  drop: (order) => { state.seats = order.map((i) => state.seats[i]); render(); },
});
startOffline(isIdle);
