// Sounds are synthesised, so there are no audio files and no licences to track.

let ctx = null;
let born = 0;  // when `ctx` was made, by the wall clock
const log = []; // what the last sounds found, for the settings

export const canPlayThroughMute = () => 'audioSession' in navigator;

// "ambient" obeys the iPhone's mute switch and mixes with music from other
// apps. "playback" ignores the switch, but may pause that music.
export function setPlayThroughMute(on) {
  if (!canPlayThroughMute()) return;
  navigator.audioSession.type = on ? 'playback' : 'ambient';
}

export const audioState = () => ctx?.state ?? 'none';

export const soundLog = () => log.join('\n');

const seconds = (n) => `${n.toFixed(1)} s`;

// A new audio context for every sound. On iOS a context can fall silent after
// an announcement, a pause or a locked screen: it still says "running", but its
// clock stands still and resume() does nothing (WebKit bug 263627). All sounds
// here follow a tap, so a new context may always start.
function context() {
  const old = ctx && `old: ${ctx.state}, clock ${seconds(ctx.currentTime)} of ${seconds((performance.now() - born) / 1000)}`;
  ctx?.close();
  const ac = new (window.AudioContext || window.webkitAudioContext)();
  ctx = ac;
  born = performance.now();
  if (ac.state !== 'running') ac.resume();
  setTimeout(() => {
    if (ctx !== ac) return; // another sound has followed already
    log.unshift(`${new Date().toLocaleTimeString('de-DE')} new: ${ac.state}, clock ${seconds(ac.currentTime)} of 0.3 s${old ? `; ${old}` : ''}`);
    log.length = Math.min(log.length, 12);
  }, 300);
  return ac;
}

// One marimba-like note: a sine with a short, quiet overtone.
function note(ac, freq, at, length = 0.5, volume = 0.5) {
  for (const [ratio, level, decay] of [[1, volume, length], [4, volume * 0.25, length * 0.3]]) {
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.frequency.value = freq * ratio;
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(level, at + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + decay);
    osc.connect(gain).connect(ac.destination);
    osc.start(at);
    osc.stop(at + decay + 0.05);
  }
}

// One motif per player, all from the C major pentatonic scale (Hz).
const MOTIFS = [
  [523.25, 659.25, 783.99],
  [783.99, 659.25, 880.0],
  [587.33, 880.0, 783.99],
  [659.25, 523.25, 783.99],
  [880.0, 783.99, 1046.5],
  [523.25, 783.99, 1046.5],
];

// Plays a player's motif and returns its length in milliseconds. Call it
// from a tap: browsers keep the audio context silent otherwise.
export function playMotif(player = 0) {
  const ac = context();
  const start = ac.currentTime + 0.03;
  MOTIFS[player % MOTIFS.length].forEach((freq, i) => note(ac, freq, start + i * 0.13));
  return 560;
}

// A short knock for each points key, higher for more points.
const KEY_NOTES = { 2: 523.25, 3: 587.33, 4: 659.25, 5: 783.99 };
export function playKey(points) {
  const ac = context();
  note(ac, KEY_NOTES[points], ac.currentTime + 0.01, 0.14, 0.4);
}

// A rising run for a completed row of six and for the end of the game.
export function playFanfare() {
  const ac = context();
  const start = ac.currentTime + 0.03;
  [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5].forEach((freq, i) => note(ac, freq, start + i * 0.075, 0.6, 0.4));
  note(ac, 783.99, start + 0.45, 0.9, 0.3);
  return 1000;
}
