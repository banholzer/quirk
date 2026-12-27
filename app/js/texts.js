// Everything the app shows or says, in both languages. Texts that take a name
// get it as it is: escape it first where it goes into HTML.
import { ICONS } from './draw.js';

const step = (icon, text) => `<li><span class="step">${ICONS[icon]}</span>${text}</li>`;

const de = {
  next: 'Weiter',
  back: 'Zurück',
  close: 'Schließen',
  save: 'Speichern',
  remove: 'Löschen',
  cancel: 'Abbrechen',
  done: 'Fertig',
  undo: 'Rückgängig',
  settings: 'Einstellungen',

  whoPlays: 'Wer spielt mit?',
  seating: 'Der Reihe nach, im Uhrzeigersinn.',
  reorder: 'Zum Umsetzen am Griff ziehen.',
  name: 'Name',
  add: 'Dazu',
  full: 'Mehr als sechs geht nicht.',
  moveUp: (name) => `${name} einen Platz nach oben`,
  moveLast: (name) => `${name} ans Ende`,
  unseat: (name) => `${name} entfernen`,
  oldGames: 'Alte Spiele',
  imprint: 'Impressum',
  imprintLink: 'https://www.patrick-banholzer.de/impressum/',
  source: 'Quelltext',
  about: (version) => `Punktezähler für Qwirkle, inoffiziell. Alle Daten bleiben auf diesem Gerät. Version ${version}.`,

  whoStarts: 'Wer fängt an?',
  starterRule: 'Wer die meisten passenden Steine auf der Hand hat. Bei Gleichstand der Jüngste.',
  changeNames: 'Reihenfolge oder Namen ändern',

  round: (n) => `Runde ${n}`,
  finish: 'Spiel beenden und Endpunkte zählen',
  addPlayer: '+ Mitspieler',
  whoJoins: 'Wer kommt dazu?',
  playerState: (name, points, active) => `${name}, ${points} Punkte${active ? ', ist dran' : ''}`,
  isUp: (name) => `${name} ist dran`,
  sayIsUp: (name) => `${name} ist dran`,
  sayStarts: (name) => `${name} fängt an`,
  enterPoints: 'Punkte eingeben',
  tapRows: 'Jede Reihe antippen',
  noPoints: '0 Punkte',
  editing: (name) => `${name}: Zug ändern`,
  saveTurn: 'Ändern',

  isOver: 'Spiel zu Ende?',
  bonusRule: 'Wer den letzten Stein legt, bekommt 6 Punkte dazu.',
  playedLast: (name) => `${name} hat den letzten Stein gelegt`,
  noBonus: 'Ohne Bonus beenden',
  nothingYet: 'Es sind noch keine Punkte notiert.',
  discard: 'Spiel verwerfen',
  discardSure: 'Wirklich verwerfen? Alle Punkte sind weg',
  wins: (names) => `${names.join(' und ')} ${names.length > 1 ? 'gewinnen' : 'gewinnt'}`,
  rematch: 'Revanche',
  newGame: 'Neues Spiel',
  reopen: 'Zurück ins Spiel',
  none: 'Noch keine.',

  sayAs: 'Ansage, falls der Name falsch klingt',
  listen: 'Anhören',
  turns: 'Züge',
  tapToEdit: 'Zum Ändern antippen.',
  turnOf: (n, points) => `Runde ${n}: ${points} Punkte`,
  isSeated: (name) => `${name} ist schon dabei`,
  isPlaying: (name) => `${name} spielt schon mit`,
  nameMissing: 'Der Name fehlt',

  sound: 'Ton',
  soundModes: { speech: 'Ton und Ansage', sound: 'Nur Ton', off: 'Kein Ton' },
  soundHelp: 'Nichts zu hören? Schalte die Stummschaltung aus und dreh die Medienlautstärke hoch. Die Ansage unterbricht auf dem iPhone Musik aus anderen Apps, der Ton allein nicht.',
  soundLog: 'Ton-Protokoll',
  toneOfVoice: 'Klang der Ansage',
  tones: { normal: 'Normal', bright: 'Heller', lively: 'Munter' },
  voice: 'Stimme',
  dullVoice: 'einfach',

  shareApp: 'App teilen',
  passOn: 'App weitergeben',
  share: 'Teilen',
  shareText: 'Quirk zählt die Punkte beim Qwirkle:',
  copied: 'Link kopiert',
  showCode: 'QR-Code zeigen und drucken',
  codeTitle: 'Quirk weitergeben',
  codeAlt: 'QR-Code zu quirk.patrick-banholzer.de',
  card: 'quirk-qr.pdf',
  printCard: 'PDF zum Ausdrucken',
  cardHelp: 'Der Code ist darauf 5 × 5 cm groß. Ausgeschnitten passt die Karte in die Spielanleitung.',

  installApp: 'App installieren',
  installTitle: 'Quirk als App installieren',
  installWhy: 'Eigenes Symbol, keine Browserleiste.',
  installLater: 'Hinweis schließen',
  installHow: {
    button: '<button class="pill primary wide" data-do="install">Installieren</button>',
    safari: `<p>Tippe nacheinander auf:</p>
      <ol class="steps">${step('lines', 'drei Striche in der Adressleiste')}${step('share', 'Teilen')}${step('more', 'Mehr anzeigen')}${step('plus', 'Zum Home-Bildschirm')}</ol>`,
    ios: `<p>Tippe auf <strong class="with-icon">Teilen ${ICONS.share}</strong> und dann auf <strong>Zum Home-Bildschirm</strong>.</p>
      <p class="muted">Kein Teilen zu sehen? Dann steckt es im Menü der Adressleiste.</p>`,
    menu: '<p>Öffne das Menü des Browsers und tippe auf <strong>App installieren</strong> oder <strong>Zum Startbildschirm hinzufügen</strong>.</p>',
  },
};

const en = {
  next: 'Next',
  back: 'Back',
  close: 'Close',
  save: 'Save',
  remove: 'Delete',
  cancel: 'Cancel',
  done: 'Done',
  undo: 'Undo',
  settings: 'Settings',

  whoPlays: 'Who is playing?',
  seating: 'In seating order, clockwise.',
  reorder: 'Drag the grip to change seats.',
  name: 'Name',
  add: 'Add',
  full: 'Six players at most.',
  moveUp: (name) => `Move ${name} up`,
  moveLast: (name) => `Move ${name} to the end`,
  unseat: (name) => `Remove ${name}`,
  oldGames: 'Past games',
  imprint: 'Legal notice',
  imprintLink: 'https://www.patrick-banholzer.de/en/legal-notice/',
  source: 'Source code',
  about: (version) => `Score keeper for Qwirkle, unofficial. All data stays on this device. Version ${version}.`,

  whoStarts: 'Who starts?',
  // The English rules break a tie the other way round than the German ones.
  starterRule: 'Whoever holds the most matching tiles. If there is a tie, the oldest.',
  changeNames: 'Change seats or names',

  round: (n) => `Round ${n}`,
  finish: 'End game and count final points',
  addPlayer: '+ Player',
  whoJoins: 'Who is joining?',
  playerState: (name, points, active) => `${name}, ${points} points${active ? ', to play' : ''}`,
  isUp: (name) => `${name}’s turn`,
  sayIsUp: (name) => `${name}, your turn`,
  sayStarts: (name) => `${name}, you start`,
  enterPoints: 'Enter points',
  tapRows: 'Tap once for each row',
  noPoints: '0 points',
  editing: (name) => `${name}: change turn`,
  saveTurn: 'Change',

  isOver: 'Is the game over?',
  bonusRule: 'Whoever plays the last tile gets 6 extra points.',
  playedLast: (name) => `${name} played the last tile`,
  noBonus: 'End without bonus',
  nothingYet: 'There are no points yet.',
  discard: 'Discard game',
  discardSure: 'Really discard it? All points will be lost',
  wins: (names) => `${names.join(' and ')} ${names.length > 1 ? 'win' : 'wins'}`,
  rematch: 'Rematch',
  newGame: 'New game',
  reopen: 'Back to the game',
  none: 'None yet.',

  sayAs: 'Say it like this, if the name sounds wrong',
  listen: 'Listen',
  turns: 'Turns',
  tapToEdit: 'Tap one to change it.',
  turnOf: (n, points) => `Round ${n}: ${points} points`,
  isSeated: (name) => `${name} is already in`,
  isPlaying: (name) => `${name} is already playing`,
  nameMissing: 'The name is missing',

  sound: 'Sound',
  soundModes: { speech: 'Sound and voice', sound: 'Sound only', off: 'No sound' },
  soundHelp: 'Can’t hear anything? Turn silent mode off and the media volume up. On the iPhone, the voice stops music from other apps, sound alone does not.',
  soundLog: 'Sound log',
  toneOfVoice: 'Tone of the voice',
  tones: { normal: 'Normal', bright: 'Brighter', lively: 'Livelier' },
  voice: 'Voice',
  dullVoice: 'basic',

  shareApp: 'Share the app',
  passOn: 'Pass the app on',
  share: 'Share',
  shareText: 'Quirk keeps score for Qwirkle:',
  copied: 'Link copied',
  showCode: 'Show and print the QR code',
  codeTitle: 'Pass Quirk on',
  codeAlt: 'QR code to quirk.patrick-banholzer.de',
  card: 'quirk-qr-en.pdf',
  printCard: 'PDF to print',
  cardHelp: 'The code on it is 5 × 5 cm. Cut it out, and the card fits into the rule book.',

  installApp: 'Install the app',
  installTitle: 'Install Quirk as an app',
  installWhy: 'An icon of its own, no browser bar.',
  installLater: 'Close hint',
  installHow: {
    button: '<button class="pill primary wide" data-do="install">Install</button>',
    safari: `<p>Tap one after the other:</p>
      <ol class="steps">${step('lines', 'the three lines in the address bar')}${step('share', 'Share')}${step('more', 'the arrow for more options')}${step('plus', 'Add to Home Screen')}</ol>`,
    ios: `<p>Tap <strong class="with-icon">Share ${ICONS.share}</strong>, then <strong>Add to Home Screen</strong>.</p>
      <p class="muted">No Share to be seen? Then it is in the menu of the address bar.</p>`,
    menu: '<p>Open the menu of the browser and tap <strong>Install app</strong> or <strong>Add to Home screen</strong>.</p>',
  },
};

export const TEXTS = { de, en };
export const LANGUAGES = [{ id: 'de', label: 'Deutsch' }, { id: 'en', label: 'English' }];

// The language of the phone, as far as we have it.
export const phoneLanguage = () => (/^de\b/i.test(navigator.language) ? 'de' : 'en');

// 'en-GB' on a British phone. Without a hint, the countries of the two rule books.
export const regionOf = (language) =>
  navigator.languages?.find((item) => item.startsWith(`${language}-`)) ?? { de: 'de-DE', en: 'en-US' }[language];
