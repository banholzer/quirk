import assert from 'node:assert/strict';
import { test } from 'node:test';
import { rankVoices } from '../app/js/speech.js';

const voice = (name, lang = 'de-DE', localService = true) => ({ name, lang, localService });
const names = (voices) => rankVoices(voices).map((v) => v.name);

test('only German voices are offered', () => {
  assert.deepEqual(names([voice('Samantha', 'en-US'), voice('Anna'), voice('Dena', 'den-CA')]), ['Anna']);
});

test('English prefers the accent of the phone and puts the joke voices last', () => {
  const joke = { ...voice('Bells', 'en-US'), voiceURI: 'com.apple.speech.synthesis.voice.Bells' };
  const voices = [joke, voice('Anna'), voice('Samantha', 'en-US'), voice('Daniel', 'en-GB')];
  const english = (region) => rankVoices(voices, 'en', region).map((v) => v.name);
  assert.deepEqual(english('en-GB'), ['Daniel', 'Samantha', 'Bells']);
  assert.deepEqual(english('en-US'), ['Samantha', 'Daniel', 'Bells']);
});

test('better voices come first, robotic ones last', () => {
  assert.deepEqual(
    names([voice('Eddy (Deutsch (Deutschland))'), voice('Anna'), voice('Petra (Premium)')]),
    ['Petra (Premium)', 'Anna', 'Eddy (Deutsch (Deutschland))'],
  );
});

test('a voice on the device beats one that needs the network', () => {
  assert.deepEqual(names([voice('Google Deutsch', 'de-DE', false), voice('Anna')]), ['Anna', 'Google Deutsch']);
});

test('Android writes the language with an underscore', () => {
  assert.deepEqual(names([voice('Deutsch Deutschland', 'de_DE')]), ['Deutsch Deutschland']);
});

test('of two voices with the same name the enhanced one wins', () => {
  const compact = { ...voice('Anna'), voiceURI: 'com.apple.voice.compact.de-DE.Anna' };
  const enhanced = { ...voice('Anna'), voiceURI: 'com.apple.voice.enhanced.de-DE.Anna' };
  assert.equal(rankVoices([compact, enhanced])[0], enhanced);
});

test('the dull super-compact voice comes after the normal one of the same name', () => {
  const dull = { ...voice('Anna'), voiceURI: 'com.apple.voice.super-compact.de-DE.Anna' };
  const normal = { ...voice('Anna'), voiceURI: 'com.apple.voice.compact.de-DE.Anna' };
  assert.deepEqual(rankVoices([voice('Eddy'), dull, normal]).slice(0, 2), [normal, dull]);
});
