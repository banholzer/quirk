import assert from 'node:assert/strict';
import { test } from 'node:test';
import { rankVoices } from '../app/js/speech.js';

const voice = (name, lang = 'de-DE', localService = true) => ({ name, lang, localService });
const names = (voices) => rankVoices(voices).map((v) => v.name);

test('only German voices are offered', () => {
  assert.deepEqual(names([voice('Samantha', 'en-US'), voice('Anna'), voice('Dena', 'den-CA')]), ['Anna']);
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
