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
import { germanVoices, isDull, speak, stopSpeaking } from './speech.js';
import { load, save } from './store.js';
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

const escape = (text) => String(text).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const sum = (numbers) => numbers.reduce((a, b) => a + b, 0);
const names = (players) => players.map((player) => player.name).join(' und ');
const spoken = (player) => player.say || player.name;
const colorOf = (player) => `--accent:var(--${TILES[player.tile].color})`;

/* Sound */

const SOUND_MODES = [
  { id: 'speech', label: 'Ton und Ansage' },
  { id: 'sound', label: 'Nur Ton' },
  { id: 'off', label: 'Kein Ton' },
];
const soundMode = () => SOUND_MODES.find((mode) => mode.id === state.sound) ?? SOUND_MODES[0];

const TONES = [
  { id: 'normal', label: 'Normal', pitch: 1, rate: 1 },
  { id: 'bright', label: 'Heller', pitch: 1.2, rate: 1 },
  { id: 'lively', label: 'Munter', pitch: 1.3, rate: 1.12 },
];
const tone = () => TONES.find((item) => item.id === state.tone) ?? TONES[0];
const chosenVoice = () => {
  const voices = germanVoices();
  return voices.find((voice) => voice.voiceURI === state.voice) ?? voices[0];
};
const speakNow = (text) => speak(text, { voice: chosenVoice(), pitch: tone().pitch, rate: tone().rate });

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
  announce(() => playMotif(player.tile), `${spoken(player)} ist dran`);
};

/* Screens */

function setupScreen() {
  const open = state.people.filter((person) => !hasName(state.seats, person.name));
  const full = state.seats.length >= MAX_PLAYERS;
  return `
    <main class="page">
      <header class="brand"><img src="icons/icon.svg" alt=""><h1>Quirk</h1>
        <button class="round" data-do="share" aria-label="App teilen">${ICONS.share}</button>
        <button class="round" data-do="settings" aria-label="Einstellungen">${ICONS.settings}</button></header>
      <h2>Wer spielt mit?</h2>
      <p class="muted">Der Reihe nach, im Uhrzeigersinn.${state.seats.length > 1 ? ' Zum Umsetzen am Griff ziehen.' : ''}</p>
      <ol class="seats">${state.seats.map((person, i) => `
        <li>${state.seats.length > 1 ? `<button class="grip" data-do="seat-up" data-index="${i}" aria-label="${escape(person.name)} ${i ? 'einen Platz nach oben' : 'ans Ende'}">${ICONS.grip}</button>` : ''}${stone(i)}<span class="name">${escape(person.name)}</span>
          <button class="round" data-do="unseat" data-index="${i}" aria-label="${escape(person.name)} entfernen">×</button></li>`).join('')}
      </ol>
      ${full ? '<p class="muted">Mehr als sechs geht nicht.</p>' : nameForm('seat')}
      ${!full && open.length ? `<div class="pills">${open.map((person) => `<button class="pill" data-do="seat-known" data-name="${escape(person.name)}">${escape(person.name)}</button>`).join('')}</div>` : ''}
      <button class="pill primary wide" data-do="to-starter" ${state.seats.length < MIN_PLAYERS ? 'disabled' : ''}>Weiter</button>
      <footer>
        ${state.history.length ? '<button class="link" data-do="to-history">Alte Spiele</button> · ' : ''}<a href="https://www.patrick-banholzer.de/impressum/">Impressum</a> · <a href="https://github.com/banholzer/quirk">Quelltext</a>
        <p class="muted">Punktezähler für Qwirkle, inoffiziell. Alle Daten bleiben auf diesem Gerät. Version ${VERSION}.</p>
      </footer>
    </main>`;
}

const nameForm = (kind) => `
  <form class="name-form" data-form="${kind}">
    <input name="name" aria-label="Name" placeholder="Name" maxlength="20" autocomplete="off" autocapitalize="words" enterkeyhint="done">
    <button class="pill">Dazu</button>
  </form>`;

const starterScreen = () => `
  <main class="page">
    <h2 class="big">Wer fängt an?</h2>
    <p class="muted">Wer die meisten passenden Steine auf der Hand hat. Bei Gleichstand der Jüngste.</p>
    <div class="starters">${state.seats.map((person, i) => `
      <button class="pill starter" style="--accent:var(--${TILES[i].color})" data-do="start" data-index="${i}">${stone(i)}${escape(person.name)}</button>`).join('')}
    </div>
    <button class="pill wide" data-do="to-setup">Reihenfolge oder Namen ändern</button>
  </main>`;

function gameScreen() {
  const { game } = state;
  const active = view.editing ? null : currentPlayer(game);
  // Larger marks as long as everybody still fits on the screen.
  const roomy = game.players.length <= 3 && sum(game.turns.map(turnPoints)) <= 240;
  return `
    <header class="bar">
      <h1>Runde ${round(game)}</h1>
      <button class="pill finish" data-do="ask-end">${ICONS.flag}<span>Spiel beenden und Endpunkte zählen</span></button>
      <button class="round" data-do="settings" aria-label="Einstellungen">${ICONS.settings}</button>
    </header>
    <main class="players ${roomy ? 'roomy' : ''}">
      ${game.players.map((player) => playerRow(player, player === active)).join('')}
      ${canJoin(game) ? '<button class="pill join" data-do="ask-join">+ Mitspieler</button>' : ''}
    </main>
    ${entryPanel()}`;
}

function playerRow(player, active) {
  const points = total(state.game, player.tile);
  return `
    <button class="player ${active ? 'active' : ''}" style="${colorOf(player)}" data-do="show-player" data-tile="${player.tile}"
      aria-label="${escape(player.name)}, ${points} Punkte${active ? ', ist dran' : ''}">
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
    <section class="panel" style="${colorOf(player)}" aria-label="Punkte eingeben">
      <header>
        <h2>${editing ? `${escape(player.name)}: Zug ändern` : `${escape(player.name)} ist dran`}</h2>
        <button class="pill side" data-do="${editing ? 'edit-back' : 'undo'}" ${rows.length || (!editing && state.game.turns.length) ? '' : 'disabled'}>${ICONS.undo}Rückgängig</button>
      </header>
      <div class="entry">
        ${points ? `${marks}<span class="formula">${rows.length > 1 ? rows.join(' + ') : ''}</span>` : `
          <span class="hint">Jede Reihe antippen</span>
          ${editing ? '<button class="pill side" data-do="edit-cancel">Abbrechen</button>' : '<button class="pill side" data-do="book">0 Punkte</button>'}`}
        ${points || editing ? `<output>${points}</output>` : ''}
      </div>
      <div class="keys">
        ${ROWS.map((n) => pointKey(n)).join('')}
        ${pointKey(QWIRKLE, `<span class="six">${TILES.map((_, i) => shape(i)).join('')}</span>Qwirkle ${QWIRKLE}`, 'qwirkle')}
        ${editing
          ? '<button class="pill done" data-do="edit-save">Ändern</button>'
          : `<button class="pill done" data-do="book" ${rows.length ? '' : 'disabled'}>Fertig</button>`}
      </div>
    </section>`;
}

const ranking = (game) => standings(game).map(({ player, total: points, rank }) => `
  <li class="player" style="${colorOf(player)}">
    ${stone(player.tile)}
    <span class="who"><span class="name">${rank}. ${escape(player.name)}</span>${tally(points)}</span>
    <span class="total">${points}</span>
  </li>`).join('');

const winText = (game) => `${names(winners(game))} ${winners(game).length > 1 ? 'gewinnen' : 'gewinnt'}`;

const resultScreen = () => `
  <main class="page result">
    ${confetti()}
    <h2 class="big">${escape(winText(state.game))}!</h2>
    <ol class="ranking">${ranking(state.game)}</ol>
    <button class="pill primary wide" data-do="rematch">Revanche</button>
    <div class="pills">
      <button class="pill" data-do="new-game">Neues Spiel</button>
      <button class="pill" data-do="undo">Zurück ins Spiel</button>
    </div>
  </main>`;

const confetti = () => `<div class="confetti" aria-hidden="true">${Array.from({ length: 24 }, (_, i) =>
  `<span style="left:${(i * 37) % 100}%;animation-delay:${(i * 73) % 900}ms;animation-duration:${1800 + ((i * 191) % 1400)}ms">${shape(i % TILES.length)}</span>`).join('')}</div>`;

const historyScreen = () => `
  <main class="page">
    <h2 class="big">Alte Spiele</h2>
    ${state.history.map((game, i) => `
      <article class="past">
        <h3>${new Date(game.end.at).toLocaleDateString('de-DE', { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' })}</h3>
        <ol class="ranking">${ranking(game)}</ol>
        <button class="link" data-do="forget" data-index="${i}">Löschen</button>
      </article>`).join('') || '<p class="muted">Noch keine.</p>'}
    <button class="pill wide" data-do="to-setup">Zurück</button>
  </main>`;

/* Floating hint on the start page, as long as the app is not installed */

const INSTALL_AGAIN = 14 * 24 * 60 * 60 * 1000;

const INSTALL_HOW = {
  button: '<button class="pill primary wide" data-do="install">Installieren</button>',
  safari: `<p>Tippe nacheinander auf:</p>
    <ol class="steps">
      <li><span class="step">${ICONS.lines}</span>drei Striche in der Adressleiste</li>
      <li><span class="step">${ICONS.share}</span>Teilen</li>
      <li><span class="step">${ICONS.more}</span>Mehr anzeigen</li>
      <li><span class="step">${ICONS.plus}</span>Zum Home-Bildschirm</li>
    </ol>`,
  ios: `<p>Tippe auf <strong class="with-icon">Teilen ${ICONS.share}</strong> und dann auf <strong>Zum Home-Bildschirm</strong>.</p>
    <p class="muted">Kein Teilen zu sehen? Dann steckt es im Menü der Adressleiste.</p>`,
  menu: '<p>Öffne das Menü des Browsers und tippe auf <strong>App installieren</strong> oder <strong>Zum Startbildschirm hinzufügen</strong>.</p>',
};

function renderInstallHint() {
  const way = view.screen === 'setup' && Date.now() >= state.installLater ? installWay() : null;
  document.body.classList.toggle('hinting', Boolean(way));
  if (way === installHint.dataset.way) return; // leave it alone, or it slides in again
  installHint.hidden = !way;
  if (!way) { delete installHint.dataset.way; return; }
  installHint.dataset.way = way;
  installHint.innerHTML = `
    <img src="icons/icon.svg" alt="">
    <div><h2>Quirk als App installieren</h2><p class="muted">Eigenes Symbol, keine Browserleiste.</p></div>
    <button class="round" data-do="install-later" aria-label="Hinweis schließen">×</button>
    <div class="how">${INSTALL_HOW[way]}</div>`;
}

const isIdle = () => !state.game && !state.seats.length && !app.querySelector('input')?.value && !sheet.open;

function render() {
  save(state);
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
  sheet.innerHTML = `${html}<button class="link" data-do="close">Schließen</button>`;
  // Focus the sheet, not its first field, or phones open the keyboard at once.
  sheet.tabIndex = -1;
  if (!sheet.open) sheet.showModal();
  sheet.focus();
}

function endSheet() {
  const player = lastTilePlayer(state.game, state.rows);
  openSheet(`
    <h2>Spiel zu Ende?</h2>
    ${player ? `
      <p>Wer den letzten Stein legt, bekommt 6 Punkte dazu.</p>
      <button class="pill primary wide" style="${colorOf(player)}" data-do="end" data-bonus="1">${escape(player.name)} hat den letzten Stein gelegt</button>
      <button class="pill wide" data-do="end">Ohne Bonus beenden</button>` : '<p>Es sind noch keine Punkte notiert.</p>'}
    <button class="pill wide" data-do="discard">Spiel verwerfen</button>`);
}

function settingsSheet() {
  openSheet(`
    <h2>Einstellungen</h2>
    <h3>Ton</h3>
    ${SOUND_MODES.map((mode) => `<button class="pill wide" data-do="sound" data-mode="${mode.id}" aria-pressed="${mode === soundMode()}">${mode.label}</button>`).join('')}
    <p class="muted">Nichts zu hören? Schalte die Stummschaltung aus und dreh die Medienlautstärke hoch. Die Ansage unterbricht auf dem iPhone Musik aus anderen Apps, der Ton allein nicht.</p>
    ${state.sound === 'speech' ? voiceOptions() : ''}
    ${installWay() ? `<h3>App installieren</h3><div class="how">${INSTALL_HOW[installWay()]}</div>` : ''}
    <h3>App weitergeben</h3>
    <button class="pill primary wide" data-do="share">${ICONS.share}&nbsp;Teilen</button>
    <button class="pill wide" data-do="qr">QR-Code zeigen und drucken</button>
    ${soundLog() ? `<details><summary>Ton-Protokoll</summary><pre>${escape(soundLog())}</pre></details>` : ''}`);
}

// Always the public address, wherever this copy happens to run.
const ADDRESS = 'https://quirk.patrick-banholzer.de/';

// Opens the phone's share sheet. Browsers without one copy the address, and
// where that is not allowed either, the sheet with the address opens.
async function shareApp() {
  try {
    if (navigator.share) {
      await navigator.share({ title: 'Quirk', text: 'Quirk zählt die Punkte beim Qwirkle:', url: ADDRESS });
      return;
    }
    await navigator.clipboard.writeText(ADDRESS);
    sheet.close(); // it would cover the message
    say('Link kopiert');
  } catch (error) {
    if (error.name !== 'AbortError') qrSheet(); // AbortError: the user changed their mind
  }
}

const CARD = 'quirk-qr.pdf';
let cardFile = null;

function qrSheet() {
  openSheet(`
    <h2>Quirk weitergeben</h2>
    <img class="qr" src="qr.svg" alt="QR-Code zu quirk.patrick-banholzer.de">
    <p class="address">quirk.patrick-banholzer.de</p>
    <a class="pill primary wide" href="${CARD}" target="_blank" data-do="card">PDF zum Ausdrucken</a>
    <p class="muted">Der Code ist darauf 5 × 5 cm groß. Ausgeschnitten passt die Karte in die Spielanleitung.</p>`);
  // The share sheet opens only right after a tap, so the file must be ready.
  fetch(CARD).then((response) => response.blob()).then((blob) => {
    cardFile = new File([blob], CARD, { type: 'application/pdf' });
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
  const voices = germanVoices();
  const option = (action, id, label, on) =>
    `<button class="pill" data-do="${action}" data-id="${escape(id)}" aria-pressed="${on}">${escape(label)}</button>`;
  return `
    <h3>Klang der Ansage</h3>
    <div class="pills">${TONES.map((item) => option('tone', item.id, item.label, item === tone())).join('')}</div>
    ${voices.length > 1 ? `<h3>Stimme</h3>
      <div class="pills">${voices.map((voice) => option('voice', voice.voiceURI, `${voice.name}${isDull(voice) ? ' (einfach)' : ''}`, voice === chosenVoice())).join('')}</div>` : ''}`;
}

function tryVoice(changes) {
  Object.assign(state, changes);
  save(state);
  const { scrollTop } = sheet;
  settingsSheet();
  sheet.scrollTop = scrollTop;
  clearTimeout(speechTimer);
  speakNow(`${spoken(samplePlayer())} ist dran`);
}

function joinSheet() {
  const open = state.people.filter((person) => !hasName(state.game.players, person.name));
  openSheet(`
    <h2>Wer kommt dazu?</h2>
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
      <label>Name <input name="name" value="${escape(player.name)}" maxlength="20" autocomplete="off"></label>
      <label>Ansage, falls der Name falsch klingt <input name="say" value="${escape(player.say ?? '')}" placeholder="${escape(player.name)}" maxlength="30" autocomplete="off"></label>
      <div class="pills"><button class="pill primary" style="${colorOf(player)}">Speichern</button>
        <button class="pill" type="button" data-do="listen">Anhören</button></div>
    </form>
    <h3>Züge</h3>
    ${turns.length ? `<p class="muted">Zum Ändern antippen.</p>
      <div class="pills">${turns.map(({ turn, index }, i) => `<button class="pill" data-do="edit" data-index="${index}" aria-label="Runde ${i + 1}: ${turnPoints(turn)} Punkte"><span class="muted">${i + 1}.</span>&nbsp;${turnPoints(turn)}</button>`).join('')}</div>` : '<p class="muted">Noch keine.</p>'}`);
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
  if (hasName(state.seats, person.name)) { say(`${person.name} ist schon dabei`); return; }
  state.seats.push(person);
  render();
}

function addPlayer(person) {
  if (!person.name) return;
  if (hasName(state.game.players, person.name)) { say(`${person.name} spielt schon mit`); return; }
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
    announce(() => playMotif(first.tile), `${spoken(first)} fängt an`);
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
    speakNow(`${pronounced.value.trim() || name.value.trim()} ist dran`);
  },

  settings: settingsSheet,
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
    announce(() => playMotif(samplePlayer().tile), `${spoken(samplePlayer())} ist dran`);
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
      button.textContent = 'Wirklich verwerfen? Alle Punkte sind weg';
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
    if (!name || hasName(others, name)) { say(name ? `${name} spielt schon mit` : 'Der Name fehlt'); return; }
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
startReordering(app, {
  // Colour and shape belong to the place, not to the person.
  restack: (list) => [...list.children].forEach((row, i) => { row.querySelector('.stone').outerHTML = stone(i); }),
  drop: (order) => { state.seats = order.map((i) => state.seats[i]); render(); },
});
startOffline(isIdle);
