// Everything is kept in one localStorage entry on this device.

const KEY = 'quirk';
const VERSION = 1;

const empty = () => ({
  v: VERSION,
  language: '',    // 'de', 'en' or '' for the language of the phone
  sound: 'speech', // 'speech' (sound and voice), 'sound' or 'off'
  voice: '',       // address of the chosen voice, '' for the best one
  tone: 'normal',  // 'normal', 'bright' or 'lively'
  installLater: 0, // when to offer installing again, after the hint was closed
  people: [],      // names used before, latest first: { name, say }
  seats: [],       // names entered for the next game
  game: null,
  rows: [],        // rows tapped for the turn being entered
  history: [],     // finished games, latest first
});

export function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    return saved?.v === VERSION ? { ...empty(), ...saved } : empty();
  } catch {
    return empty();
  }
}

export function save(state) {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch { /* storage blocked or full: the game goes on, it is just not kept */ }
}
