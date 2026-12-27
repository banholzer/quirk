// Speech uses the voices built into the device (Web Speech API).

export const canSpeak = () => 'speechSynthesis' in window;

// iOS lists these robotic voices for every language. Use them last.
const ROBOTIC = /^(Eddy|Flo|Grandma|Grandpa|Oma|Opa|Reed|Rocko|Sandy|Shelley)\b/i;
const HIGH_QUALITY = /premium|enhanced|erweitert|neural|natural/i;

const isGerman = (voice) => /^de([-_]|$)/i.test(voice.lang);

// Safari offers only the preinstalled voices, and lists some of them twice under
// the same name: once normal and once "super-compact", which sounds dull. Only
// the address tells them apart.
export const isDull = (voice) => /super-?compact/i.test(voice.voiceURI);

function score(voice) {
  return (HIGH_QUALITY.test(`${voice.name} ${voice.voiceURI}`) ? 16 : 0)
    + (ROBOTIC.test(voice.name) ? 0 : 8)
    + (isDull(voice) ? 0 : 4)
    + (voice.localService ? 2 : 0)
    + (/^de[-_]DE$/i.test(voice.lang) ? 1 : 0);
}

// German voices, best first.
export function rankVoices(voices) {
  return voices.filter(isGerman).sort((a, b) => score(b) - score(a));
}

export const germanVoices = () => (canSpeak() ? rankVoices(speechSynthesis.getVoices()) : []);

export function onVoicesChanged(callback) {
  if (canSpeak()) speechSynthesis.addEventListener?.('voiceschanged', callback);
}

export function stopSpeaking() {
  if (canSpeak() && (speechSynthesis.speaking || speechSynthesis.pending)) speechSynthesis.cancel();
}

// Safari can drop an utterance that nothing refers to any more.
let current = null;

// Speaks German text. Without a voice the browser picks one by language, which
// still works when it lists no voices. `onEvent` gets start, end and error.
export function speak(text, { voice = germanVoices()[0], pitch = 1, rate = 1, onEvent = () => {} } = {}) {
  if (!canSpeak()) {
    onEvent('unsupported');
    return;
  }
  stopSpeaking();
  current = new SpeechSynthesisUtterance(text);
  current.lang = voice?.lang.replace('_', '-') ?? 'de-DE';
  if (voice) current.voice = voice;
  current.pitch = pitch;
  current.rate = rate;
  current.onstart = () => onEvent('start');
  current.onend = () => onEvent('end');
  current.onerror = (event) => onEvent(`error ${event.error}`);
  speechSynthesis.speak(current);
}
