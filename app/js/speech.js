// Speech uses the voices built into the device (Web Speech API).

export const canSpeak = () => 'speechSynthesis' in window;

// iOS lists these robotic voices for every language. Use them last.
const ROBOTIC = /^(Eddy|Flo|Grandma|Grandpa|Oma|Opa|Reed|Rocko|Sandy|Shelley)\b/i;
const HIGH_QUALITY = /premium|enhanced|erweitert|neural|natural/i;

// Apple's old voices, many of them jokes (Bells, Bubbles, Zarvox). English only.
const NOVELTY = /\.speech\.synthesis\.voice\./i;

const speaks = (voice, language) => voice.lang.toLowerCase().split(/[-_]/)[0] === language;

// Safari offers only the preinstalled voices, and lists some of them twice under
// the same name: once normal and once "super-compact", which sounds dull. Only
// the address tells them apart.
export const isDull = (voice) => /super-?compact/i.test(voice.voiceURI);

function score(voice, region) {
  return (HIGH_QUALITY.test(`${voice.name} ${voice.voiceURI}`) ? 16 : 0)
    + (ROBOTIC.test(voice.name) || NOVELTY.test(voice.voiceURI) ? 0 : 8)
    + (isDull(voice) ? 0 : 4)
    + (voice.localService ? 2 : 0)
    + (voice.lang.replace('_', '-').toLowerCase() === region.toLowerCase() ? 1 : 0);
}

// The voices of a language, best first. `region` is the preferred accent.
export function rankVoices(voices, language = 'de', region = 'de-DE') {
  return voices.filter((voice) => speaks(voice, language)).sort((a, b) => score(b, region) - score(a, region));
}

// iOS loads the voices in the background. Its list is empty at first, and again
// for a while whenever it changes, so the last good one is kept.
let known = [];

export function voicesFor(language, region) {
  const now = canSpeak() ? speechSynthesis.getVoices() : [];
  if (now.length) known = [...now];
  return rankVoices(known, language, region);
}

export function onVoicesChanged(callback) {
  if (canSpeak()) speechSynthesis.addEventListener?.('voiceschanged', callback);
}

export function stopSpeaking() {
  if (canSpeak() && (speechSynthesis.speaking || speechSynthesis.pending)) speechSynthesis.cancel();
}

// Safari can drop an utterance that nothing refers to any more.
let current = null;

// Speaks a text. Without a voice the browser picks one by language, which still
// works when it lists no voices. `onEvent` gets start, end and error.
export function speak(text, { language = 'de-DE', voice, pitch = 1, rate = 1, onEvent = () => {} } = {}) {
  if (!canSpeak()) {
    onEvent('unsupported');
    return;
  }
  stopSpeaking();
  current = new SpeechSynthesisUtterance(text);
  current.lang = voice?.lang.replace('_', '-') ?? language;
  if (voice) current.voice = voice;
  current.pitch = pitch;
  current.rate = rate;
  current.onstart = () => onEvent('start');
  current.onend = () => onEvent('end');
  current.onerror = (event) => onEvent(`error ${event.error}`);
  speechSynthesis.speak(current);
}
