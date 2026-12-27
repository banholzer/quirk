// Test page: finds out which sounds a phone plays, before the app relies on
// them. The user marks what they heard; the page adds what the browser reports.
import { audioState, canPlayThroughMute, playMotif, setPlayThroughMute } from '../js/sound.js';
import { canSpeak, onVoicesChanged, speak, voicesFor } from '../js/speech.js';

const germanVoices = () => voicesFor('de');

const RUNS = [
  { id: 'loud', label: '1', todo: 'Stummschaltung am Handy aus, Lautstärke hoch.', through: false },
  { id: 'muted', label: '2', todo: 'Stummschaltung am Handy an.', through: false },
  { id: 'through', label: '3', todo: 'Stummschaltung bleibt an. Die App versucht, sie zu übergehen.', through: true },
];

const CHECKS = [
  { id: 'motif', label: 'Nur Ton', run: () => playMotif(0) },
  { id: 'speech', label: 'Nur Ansage', run: (log) => announce(log) },
  {
    id: 'both',
    label: 'Ton, dann Ansage',
    // The speech starts after the tap has ended, as it will in the app.
    run: (log) => setTimeout(() => announce(log), playMotif(1)),
  },
  { id: 'music', label: 'Ton bei laufender Musik', hint: 'Vorher in einer anderen App Musik starten. Läuft sie danach weiter?', run: () => playMotif(2) },
];

const $ = (id) => document.getElementById(id);
const STORE = 'quirk.klangprobe';
const standalone = navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;

const empty = () => ({ answers: {}, events: {} });
function load() {
  try {
    return { ...empty(), ...JSON.parse(localStorage.getItem(STORE)) };
  } catch {
    return empty();
  }
}

let state = load();
let run = RUNS[0];

function save() {
  try {
    localStorage.setItem(STORE, JSON.stringify(state));
  } catch { /* private mode: the page still works, it just forgets */ }
  renderReport();
}

const selectedVoice = () => germanVoices().find((voice) => voice.voiceURI === $('voice').value);

function announce(log = () => {}) {
  speak(`${$('name').value.trim() || 'Ben'} ist dran`, { voice: selectedVoice(), onEvent: log });
}

function play(check) {
  const key = `${run.id}.${check.id}`;
  const started = performance.now();
  state.events[key] = [];
  const log = (event) => {
    state.events[key].push(`${event} ${Math.round(performance.now() - started)}ms`);
    save();
  };
  check.run(log);
  setTimeout(() => log(`audio ${audioState()}`), 300);
}

function answer(check, value) {
  state.answers[`${run.id}.${check.id}`] = value;
  save();
  renderChecks();
}

function button(label, className, onClick, pressed) {
  const el = document.createElement('button');
  el.type = 'button';
  el.className = `pill ${className}`;
  el.textContent = label;
  if (pressed !== undefined) el.setAttribute('aria-pressed', pressed);
  el.addEventListener('click', onClick);
  return el;
}

function renderRuns() {
  $('runs').replaceChildren(...RUNS.map((item) => {
    const el = button(item.label, '', () => selectRun(item), item === run);
    el.setAttribute('aria-label', `Durchgang ${item.label}`);
    return el;
  }));
  const todo = run.through && !canPlayThroughMute()
    ? 'Dieser Browser kann die Stummschaltung nicht übergehen. Du kannst diesen Durchgang auslassen.'
    : run.todo;
  $('todo').textContent = `Durchgang ${run.label}: ${todo}`;
}

function renderChecks() {
  $('checks').replaceChildren(...CHECKS.map((check) => {
    const given = state.answers[`${run.id}.${check.id}`];
    const box = document.createElement('div');
    box.className = 'check';
    box.dataset.check = check.id;
    if (check.hint) {
      const hint = document.createElement('p');
      hint.className = 'muted';
      hint.textContent = check.hint;
      box.append(hint);
    }
    const row = document.createElement('div');
    row.className = 'row';
    const [yes, no] = check.id === 'music' ? ['Läuft weiter', 'Musik stoppt'] : ['Gehört', 'Nichts gehört'];
    row.append(
      button(check.label, 'primary play', () => play(check)),
      button(yes, 'answer yes', () => answer(check, 'ja'), given === 'ja'),
      button(no, 'answer no', () => answer(check, 'nein'), given === 'nein'),
    );
    box.append(row);
    return box;
  }));
}

function renderVoices() {
  const voices = germanVoices();
  const chosen = $('voice').value || state.voice;
  $('voice').replaceChildren(...(voices.length ? voices : [{ name: 'Standard', voiceURI: '' }])
    .map((voice) => new Option(voice.name, voice.voiceURI, false, voice.voiceURI === chosen)));
  if (!canSpeak()) $('voice-hint').textContent = 'Dieser Browser hat keine Sprachausgabe.';
  else if (!voices.length) $('voice-hint').textContent = 'Der Browser meldet keine deutsche Stimme. Probier es trotzdem.';
  else $('voice-hint').textContent = `${voices.length} deutsche Stimmen gefunden. Lass die beste ausgewählt.`;
  renderReport();
}

function reportText() {
  const lines = [
    'Quirk Klangprobe',
    `Ort: ${standalone ? 'Home-Bildschirm' : 'Browser'}`,
    `Gerät: ${navigator.userAgent}`,
    `Stummschaltung übergehen: ${canPlayThroughMute() ? 'möglich' : 'nicht möglich'}`,
    `Stimme: ${selectedVoice()?.name ?? 'Standard'}`,
    `Deutsche Stimmen: ${germanVoices().map((voice) => `${voice.name} [${voice.voiceURI}]`).join(', ') || 'keine'}`,
  ];
  for (const { id, label } of RUNS) {
    lines.push(`Durchgang ${label}`);
    for (const check of CHECKS) {
      const key = `${id}.${check.id}`;
      const events = state.events[key]?.join(', ');
      lines.push(`  ${check.label}: ${state.answers[key] ?? 'offen'}${events ? ` (${events})` : ''}`);
    }
  }
  return lines.join('\n');
}

function renderReport() {
  $('report').textContent = reportText();
}

function selectRun(next) {
  run = next;
  setPlayThroughMute(run.through);
  renderRuns();
  renderChecks();
}

$('where').textContent = standalone ? 'vom Home-Bildschirm' : 'im Browser';
$('try-voice').addEventListener('click', () => announce());
$('voice').addEventListener('change', () => {
  state.voice = $('voice').value;
  save();
});
$('copy').addEventListener('click', async () => {
  // writeText must start inside the tap, so nothing may be awaited before it.
  try {
    await navigator.clipboard.writeText(reportText());
    $('copy').textContent = 'Kopiert';
  } catch {
    getSelection().selectAllChildren($('report'));
    $('copy').textContent = 'Bitte von Hand kopieren';
  }
  setTimeout(() => { $('copy').textContent = 'Ergebnis kopieren'; }, 2000);
});
$('reset').addEventListener('click', () => {
  state = empty();
  save();
  renderChecks();
});

onVoicesChanged(renderVoices);
selectRun(run);
renderVoices();
