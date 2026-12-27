import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import jsQR from 'jsqr';
import { launch, openPage, serve } from './helpers.mjs';
import { TEXTS } from '../app/js/texts.js';

let server;
let browser;
before(async () => { server = await serve(); browser = await launch(); });
after(async () => { await browser?.close(); server?.close(); });

// Opens the app with a stubbed voice and helpers that act like a player.
async function open(...names) {
  const { page, problems } = await openPage(browser, `${server.url}/`);
  const stub = () => {
    window.spoken = [];
    speechSynthesis.speak = (utterance) => window.spoken.push(utterance.text);
  };
  await page.addInitScript(stub);
  await page.reload();
  const tap = (name) => page.getByRole('button', { name, exact: true }).click();
  const addName = async (name) => { await page.getByLabel('Name').fill(name); await tap('Dazu'); };
  const rows = async (...points) => { for (const n of points) await page.locator(`[data-points="${n}"]`).click(); };
  const turn = async (...points) => { await rows(...points); await tap(points.length ? 'Fertig' : '0 Punkte'); };
  const heading = () => page.locator('.panel h2').textContent();
  const totals = () => page.locator('.player').evaluateAll((els) =>
    els.map((el) => `${el.querySelector('.name').textContent} ${el.querySelector('.total').textContent}`));
  for (const name of names) await addName(name);
  if (names.length) { await tap('Weiter'); await tap(names[0]); }
  return { page, problems, tap, addName, rows, turn, heading, totals };
}

test('a whole game: starter, points, last tile, result, rematch', async () => {
  const { page, problems, tap, addName, rows, turn, heading, totals } = await open();
  assert.equal(await page.getByRole('button', { name: 'Weiter' }).isDisabled(), true);
  for (const name of ['Anna', 'Ben']) await addName(name);
  await tap('Weiter');
  await tap('Ben');
  assert.equal(await heading(), 'Ben ist dran');
  await turn(4, 12);
  await turn();
  assert.deepEqual(await totals(), ['Ben 16', 'Anna 0']);
  assert.equal(await page.locator('.player').first().locator('.tally path').count(), 16);

  await rows(3);
  await tap('Spiel beenden und Endpunkte zählen');
  await tap('Ben hat den letzten Stein gelegt');
  await page.getByRole('heading', { name: 'Ben gewinnt!' }).waitFor();
  assert.deepEqual(await totals(), ['1. Ben 25', '2. Anna 0']);

  await tap('Revanche');
  await tap('Anna');
  assert.deepEqual(await totals(), ['Anna 0', 'Ben 0']);
  assert.deepEqual(problems, []);
});

test('a late player joins during round 1, not in round 2', async () => {
  const { page, tap, addName, turn, heading } = await open('Anna', 'Ben');
  await turn(2);
  await turn(3);
  await tap('+ Mitspieler');
  await addName('Dora');
  assert.equal(await heading(), 'Dora ist dran');
  await turn(4);
  assert.equal(await heading(), 'Anna ist dran');
  await turn(2);
  assert.equal(await page.getByRole('button', { name: '+ Mitspieler' }).count(), 0);
});

test('the next player is called by name, as the sound setting says', async () => {
  const { page, tap, turn } = await open('Anna', 'Ben');
  const spoken = () => page.evaluate(() => window.spoken);
  await page.waitForFunction(() => window.spoken.length === 1);
  await turn(2);
  await page.waitForFunction(() => window.spoken.length === 2);
  assert.deepEqual(await spoken(), ['Anna fängt an', 'Ben ist dran']);

  await tap('Einstellungen');
  await tap('Nur Ton');
  await tap('Schließen');
  await turn(2);
  await page.waitForTimeout(800);
  assert.equal((await spoken()).length, 2);
});

// iOS: a context that was interrupted says "running" but makes no sound.
test('every turn sounds, even when the last audio context has gone silent', async () => {
  const { page, tap, rows, turn } = await open('Anna', 'Ben');
  await page.evaluate(() => {
    window.heard = [];
    const Real = window.AudioContext;
    window.AudioContext = class extends Real {
      createOscillator() {
        const osc = super.createOscillator();
        const start = osc.start.bind(osc);
        osc.start = (at) => { window.heard.push(this.dead ? 'silent' : 'sound'); start(at); };
        return osc;
      }
    };
    window.live = [];
    const Tracked = window.AudioContext;
    window.AudioContext = function () { const ac = new Tracked(); window.live.push(ac); return ac; };
  });
  for (let i = 0; i < 6; i++) {
    await turn(2);
    // The announcement or a pause kills it.
    await page.evaluate(() => { window.live.at(-1).dead = true; });
  }
  const { heard, open: stillOpen } = await page.evaluate(() => ({
    heard: window.heard, open: window.live.filter((ac) => ac.state !== 'closed').length,
  }));
  assert.equal(heard.length, 6 * (2 + 6)); // the key, then three notes, with an overtone each
  assert.ok(!heard.includes('silent'));
  assert.ok(stillOpen <= 1, `${stillOpen} contexts are open`); // iOS allows only a few
  await rows(12);
  await page.waitForTimeout(400);
  await tap('Einstellungen');
  assert.match(await page.locator('details pre').textContent(), /new: running/);
});

test('voice and tone can be compared, and the choice is kept', async () => {
  const { page, tap, turn } = await open('Anna', 'Ben');
  await page.addInitScript(() => {
    window.said = [];
    window.SpeechSynthesisUtterance = class { constructor(text) { this.text = text; } };
    const anna = (kind) => ({ name: 'Anna', lang: 'de-DE', localService: true, voiceURI: `com.apple.voice.${kind}.de-DE.Anna` });
    const voices = [anna('super-compact'), anna('compact')];
    speechSynthesis.getVoices = () => voices;
    speechSynthesis.speak = (u) => window.said.push(`${u.voice.voiceURI.split('.')[3]} ${u.pitch}`);
  });
  await page.reload();
  await tap('Einstellungen');
  await tap('Heller');
  await tap('Anna (einfach)');
  assert.deepEqual(await page.evaluate(() => window.said), ['compact 1.2', 'super-compact 1.2']);
  await page.reload();
  await turn(2);
  await page.waitForFunction(() => window.said.length === 1);
  assert.deepEqual(await page.evaluate(() => window.said), ['super-compact 1.2']);
});

test('undo, correcting an older turn and a different pronunciation', async () => {
  const { page, tap, rows, turn, heading, totals } = await open('Anna', 'Ben');
  await turn(2, 3);
  await turn(4);
  await tap('Rückgängig');
  assert.equal(await heading(), 'Ben ist dran');
  assert.equal(await page.locator('.panel output').textContent(), '4');
  await tap('Fertig');

  await page.locator('.player').first().click();
  await page.getByLabel(/^Ansage/).fill('Änna');
  await tap('Speichern');
  await page.locator('.player').first().click();
  await tap('Runde 1: 5 Punkte');
  assert.equal(await heading(), 'Anna: Zug ändern');
  await rows(12);
  await tap('Ändern');
  assert.deepEqual(await totals(), ['Anna 12', 'Ben 4']);
  assert.equal(await heading(), 'Anna ist dran');

  await turn(2);
  await page.evaluate(() => { window.spoken = []; });
  await turn(2);
  await page.waitForFunction(() => window.spoken.length === 1);
  assert.deepEqual(await page.evaluate(() => window.spoken), ['Änna ist dran']);
});

test('closing the app in the middle of a turn loses nothing', async () => {
  const { page, rows, turn, heading, totals } = await open('Anna', 'Ben');
  await turn(5);
  await rows(3, 2);
  await page.reload();
  assert.equal(await heading(), 'Ben ist dran');
  assert.equal(await page.locator('.panel output').textContent(), '5');
  assert.deepEqual(await totals(), ['Anna 5', 'Ben 0']);
});

test('finished games are listed and can be deleted', async () => {
  const { page, tap, turn } = await open('Anna', 'Ben');
  await turn(5);
  await tap('Spiel beenden und Endpunkte zählen');
  await tap('Ohne Bonus beenden');
  await tap('Neues Spiel');
  await tap('Alte Spiele');
  assert.equal(await page.locator('.past').count(), 1);
  await tap('Löschen');
  assert.equal(await page.locator('.past').count(), 0);
});

test('a game is discarded only after a second tap', async () => {
  const { page, tap, turn } = await open('Anna', 'Ben');
  await turn(5);
  await tap('Spiel beenden und Endpunkte zählen');
  await tap('Spiel verwerfen');
  assert.equal(await page.locator('.panel').count(), 1);
  await page.getByRole('button', { name: /^Wirklich verwerfen/ }).click();
  await page.getByRole('heading', { name: 'Wer spielt mit?' }).waitFor();
});

test('a name with HTML in it is shown as text', async () => {
  const { page, totals } = await open('<b>Anna</b>', 'Ben');
  assert.equal((await totals())[0], '<b>Anna</b> 0');
  assert.equal(await page.locator('.players b').count(), 0);
});

test('six players with many points fit a small phone, also with a wide font', async () => {
  const { page, tap, rows, turn } = await open('Maximiliane Sophie', 'Ben', 'Clara', 'Dora', 'Emil', 'Finn');
  await page.setViewportSize({ width: 320, height: 568 });
  for (let i = 0; i < 6; i++) await turn(12, 12, 12);
  await rows(12, 5, 4);
  // Fonts differ from phone to phone, and people enlarge them.
  // DejaVu Sans is the widest common font and the one GitHub's runner uses.
  for (const css of ['html {}', 'body { font-family: "DejaVu Sans" }', 'html { font-size: 110% } body, button { letter-spacing: .08em }']) {
    await page.addStyleTag({ content: css });
    const { width, ends, starts, cut } = await page.evaluate(() => {
      const box = document.querySelector('.panel').getBoundingClientRect();
      const cut = [...document.querySelectorAll('.bar *, .panel *')].filter((el) => el.getBoundingClientRect().right > 320.5 || (el.matches('.pill, h1') && el.scrollWidth > el.clientWidth + 1));
      return { width: document.documentElement.scrollWidth, ends: box.bottom, starts: box.top, cut: cut.map((el) => el.textContent.trim()) };
    });
    assert.equal(width, 320);
    assert.deepEqual(cut, []);
    assert.ok(ends <= 568.5, `panel ends at ${ends}`);
    assert.ok(starts > 150, `only ${starts} px left for the players`);
  }
  await tap('Fertig');
});

test('the settings show a QR code that leads to the app, and the card to print', async () => {
  const { page, problems, tap } = await open();
  await tap('Einstellungen');
  await tap('QR-Code zeigen und drucken');
  await page.waitForFunction(() => document.querySelector('.qr').naturalWidth > 0);
  const { data, width, height } = await page.evaluate(() => {
    const canvas = new OffscreenCanvas(600, 600);
    const context = canvas.getContext('2d');
    context.drawImage(document.querySelector('.qr'), 0, 0, 600, 600);
    const image = context.getImageData(0, 0, 600, 600);
    return { data: [...image.data], width: image.width, height: image.height };
  });
  assert.equal(jsQR(new Uint8ClampedArray(data), width, height)?.data, 'https://quirk.patrick-banholzer.de/');

  const link = page.getByRole('link', { name: 'PDF zum Ausdrucken' });
  const pdf = await page.request.get(await link.evaluate((a) => a.href));
  assert.equal(pdf.headers()['content-type'], 'application/pdf');
  assert.deepEqual(problems, []);
});

test('the installed iPhone app shares the card instead of opening it', async () => {
  const { page, tap } = await open();
  await page.evaluate(() => {
    navigator.standalone = true;
    navigator.canShare = () => true;
    navigator.share = async ({ files }) => { window.shared = [files[0].name, files[0].type, files[0].size > 1000]; };
  });
  await tap('Einstellungen');
  const loaded = page.waitForResponse(/quirk-qr\.pdf$/).then((response) => response.finished());
  await tap('QR-Code zeigen und drucken');
  await loaded;
  await page.waitForTimeout(100);
  await page.getByRole('link', { name: 'PDF zum Ausdrucken' }).click();
  assert.deepEqual(await page.evaluate(() => window.shared), ['quirk-qr.pdf', 'application/pdf', true]);
  assert.equal(page.context().pages().length, 1);
});

// Opens the start page as a browser that is not the installed app.
async function openUninstalled(setUp) {
  const { page, problems } = await openPage(browser, `${server.url}/`);
  await page.addInitScript(setUp);
  await page.reload();
  const hint = page.getByRole('complementary', { name: 'App installieren' });
  return { page, problems, hint };
}
const iphone = (standalone) => `navigator.standalone = ${standalone}`;

test('in Safari a floating hint explains how to install, and can be closed', async () => {
  const { page, problems, hint } = await openUninstalled(iphone(false));
  await hint.getByText('Zum Home-Bildschirm').waitFor();
  await page.setViewportSize({ width: 320, height: 568 });
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 320);

  await hint.getByRole('button', { name: 'Hinweis schließen' }).click();
  await page.reload();
  assert.equal(await hint.count(), 0);
  await page.getByRole('button', { name: 'Einstellungen' }).click();
  await page.locator('#sheet').getByText('Zum Home-Bildschirm').waitFor(); // still to be found there
  await page.evaluate(() => { const s = JSON.parse(localStorage.quirk); s.installLater = Date.now() - 1; localStorage.quirk = JSON.stringify(s); });
  await page.reload();
  await hint.waitFor(); // two weeks later
  assert.deepEqual(problems, []);
});

test('the hint stays away from a game, the installed app and other browsers', async () => {
  const { page, hint } = await openUninstalled(iphone(false));
  await hint.waitFor();
  for (const name of ['Anna', 'Ben']) {
    await page.getByLabel('Name', { exact: true }).fill(name);
    await page.getByRole('button', { name: 'Dazu' }).click();
  }
  await page.getByRole('button', { name: 'Weiter' }).click();
  assert.equal(await hint.count(), 0);
  await page.getByRole('button', { name: 'Anna' }).click();
  assert.equal(await hint.count(), 0);

  assert.equal(await (await openUninstalled(iphone(true))).hint.count(), 0);
  assert.equal(await (await openUninstalled('')).hint.count(), 0);
});

test('on Android the button uses the offer of the browser', async () => {
  const { page, hint } = await openUninstalled('');
  const offer = (outcome) => page.evaluate((result) => {
    const event = new Event('beforeinstallprompt', { cancelable: true });
    event.prompt = () => { window.asked = navigator.userActivation.isActive; };
    event.userChoice = Promise.resolve({ outcome: result });
    dispatchEvent(event);
    return event.defaultPrevented;
  }, outcome);
  assert.equal(await offer('accepted'), true);
  await hint.getByRole('button', { name: 'Installieren' }).click();
  assert.equal(await page.evaluate(() => window.asked), true);
  await hint.waitFor({ state: 'hidden' });

  await offer('dismissed');
  await hint.getByRole('button', { name: 'Installieren' }).click();
  await hint.waitFor({ state: 'hidden' });
  await offer('accepted'); // the browser offers again, but the user just said no
  assert.equal(await hint.count(), 0);
});

test('Safari 27 gets the way through its page menu, older ones the general text', async () => {
  const safari = (version) => `navigator.standalone = false;
    Object.defineProperty(navigator, 'userAgent', { value: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/${version} Mobile/15E148 Safari/604.1' });`;
  const { hint, page } = await openUninstalled(safari('27.2'));
  assert.deepEqual((await hint.getByRole('listitem').allTextContents()).map((text) => text.trim()),
    ['drei Striche in der Adressleiste', 'Teilen', 'Mehr anzeigen', 'Zum Home-Bildschirm']);
  await page.setViewportSize({ width: 320, height: 568 });
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 320);
  for (const css of ['html {}', 'body { font-family: "DejaVu Sans" }']) {
    await page.addStyleTag({ content: css });
    await hint.evaluate((el) => Promise.all(el.getAnimations().map((animation) => animation.finished)));
    const field = await page.locator('.name-form').boundingBox();
    const { y } = await hint.boundingBox();
    assert.ok(y >= field.y + field.height, `the hint covers the name field: ${y} < ${field.y + field.height}`);
  }

  const older = await openUninstalled(safari('18.6'));
  await older.hint.getByText('Kein Teilen zu sehen?').waitFor();
  assert.equal(await older.hint.getByRole('listitem').count(), 0);
});

test('the app address can be shared, from the start page and the settings', async () => {
  const { page, tap } = await open();
  await page.evaluate(() => {
    window.shared = [];
    navigator.share = async (data) => { window.shared.push(`${data.text} ${data.url} ${navigator.userActivation.isActive}`); };
  });
  await tap('App teilen');
  await tap('Einstellungen');
  await page.locator('#sheet').getByRole('button', { name: 'Teilen' }).click();
  const expected = 'Quirk zählt die Punkte beim Qwirkle: https://quirk.patrick-banholzer.de/ true';
  assert.deepEqual(await page.evaluate(() => window.shared), [expected, expected]);
});

test('without a share sheet the address is copied, or at least shown', async () => {
  const { page, tap } = await open();
  await page.evaluate(() => {
    navigator.share = undefined;
    navigator.clipboard.writeText = async (text) => { window.copied = text; };
  });
  await tap('App teilen');
  await page.getByText('Link kopiert').waitFor();
  assert.equal(await page.evaluate(() => window.copied), 'https://quirk.patrick-banholzer.de/');

  await page.evaluate(() => { navigator.clipboard.writeText = async () => { throw new DOMException('', 'NotAllowedError'); }; });
  await tap('App teilen');
  await page.locator('#sheet').getByText('quirk.patrick-banholzer.de').waitFor();
  await tap('Schließen');

  await page.evaluate(() => { navigator.share = async () => { throw new DOMException('', 'AbortError'); }; });
  await tap('App teilen');
  assert.equal(await page.evaluate(() => document.querySelector('#sheet').open), false);
});

// Records the sounds and vibrations a page asks for.
const listen = () => {
  window.felt = [];
  navigator.vibrate = (ms) => window.felt.push(ms);
  const start = OscillatorNode.prototype.start;
  window.notes = 0;
  OscillatorNode.prototype.start = function (at) { window.notes += 1; start.call(this, at); };
};

test('each points key is heard and felt, without sound only felt', async () => {
  const { page, tap, rows } = await open('Anna', 'Ben');
  await page.evaluate(listen);
  await rows(2, 5, 12);
  const { felt, notes } = await page.evaluate(() => ({ felt: window.felt, notes: window.notes }));
  assert.deepEqual(felt, [15, 15, 40]);
  assert.equal(notes, 2 + 2 + 14);

  await tap('Einstellungen');
  await tap('Kein Ton');
  await tap('Schließen');
  await page.evaluate(() => { window.notes = 0; });
  await rows(3);
  assert.deepEqual(await page.evaluate(() => [window.notes, window.felt.at(-1)]), [0, 15]);
});

// Chrome has no ticking switch, so this checks only that a tap reaches it and counts once.
test('on the iPhone a tap lands on a switch and counts once', async () => {
  const { page, problems, tap, heading } = await open('Anna', 'Ben');
  await page.addInitScript(() => {
    navigator.vibrate = undefined;
    HTMLInputElement.prototype.switch = false;
    window.toggled = 0;
    addEventListener('click', (event) => { if (event.target.matches('.cell input') && event.isTrusted) window.toggled += 1; }, true);
  });
  await page.reload();
  for (const n of [2, 5, 12]) {
    const { x, y, width, height } = await page.locator(`[data-points="${n}"]`).boundingBox();
    await page.touchscreen.tap(x + width / 3, y + height / 3);
  }
  assert.equal(await page.locator('.panel output').textContent(), '19');
  assert.equal(await page.evaluate(() => window.toggled), 3);
  await page.locator('[data-points="3"]').evaluate((button) => button.click()); // as VoiceOver does
  assert.equal(await page.locator('.panel output').textContent(), '22');
  await tap('Rückgängig');
  await tap('Fertig');
  assert.equal(await heading(), 'Ben ist dran');
  assert.deepEqual(problems, []);
});

test('people who change seats are dragged to their new place, or tapped up', async () => {
  const { page, problems, tap, addName, turn, totals } = await open();
  const seats = () => page.locator('.seats .name').allTextContents();
  await addName('Anna');
  assert.equal(await page.locator('.grip').count(), 0);
  for (const name of ['Ben', 'Clara', 'Dora']) await addName(name);

  // With a real touch, which the browser would take for scrolling if it could.
  const cdp = await page.context().newCDPSession(page);
  const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
  const drag = async (from, to) => {
    const grips = page.locator('.grip');
    const [a, b] = [await grips.nth(from).boundingBox(), await grips.nth(to).boundingBox()];
    const [x, start, end] = [a.x + 20, a.y + 20, b.y + 20];
    await touch('touchStart', x, start);
    for (let i = 1; i <= 8; i++) await touch('touchMove', x, start + ((end - start) * i) / 8);
    const colours = await page.locator('.seats .stone').evaluateAll((els) => els.map((el) => el.innerHTML));
    await touch('touchEnd');
    assert.deepEqual(await page.locator('.seats .stone').evaluateAll((els) => els.map((el) => el.innerHTML)), colours); // nothing jumps
  };
  await drag(0, 2);
  assert.deepEqual(await seats(), ['Ben', 'Clara', 'Anna', 'Dora']);
  await drag(3, 0);
  assert.deepEqual(await seats(), ['Dora', 'Ben', 'Clara', 'Anna']);
  await tap('Clara einen Platz nach oben');
  assert.deepEqual(await seats(), ['Dora', 'Clara', 'Ben', 'Anna']);
  await tap('Dora ans Ende');
  assert.deepEqual(await seats(), ['Clara', 'Ben', 'Anna', 'Dora']);

  await tap('Weiter');
  await tap('Ben');
  assert.deepEqual(await totals(), ['Ben 0', 'Anna 0', 'Dora 0', 'Clara 0']);
  await turn(2);
  await tap('Spiel beenden und Endpunkte zählen');
  await tap('Ohne Bonus beenden');
  await tap('Revanche');
  await tap('Reihenfolge oder Namen ändern');
  assert.deepEqual(await seats(), ['Clara', 'Ben', 'Anna', 'Dora']);
  assert.deepEqual(problems, []);
});

// iOS blurs the top of an installed app unless WebKit finds a bar 4 px below the
// upper edge. No browser here draws the blur, so this checks what WebKit asks for.
test('a bar at the upper edge keeps the blur of iOS away and covers nothing', async () => {
  const { page, tap, addName, turn } = await open();
  assert.equal(await page.locator('meta[name="apple-mobile-web-app-status-bar-style"]').count(), 0);
  const look = async (where) => {
    const { bar, covered } = await page.evaluate(() => {
      const edge = document.getElementById('edge');
      edge.style.pointerEvents = 'auto'; // WebKit ignores pointer-events here
      const hit = document.elementFromPoint(innerWidth / 2, 4);
      edge.style.pointerEvents = '';
      const { position, backgroundColor, opacity } = getComputedStyle(hit);
      const box = hit.getBoundingClientRect();
      const top = scrollY ? [] : [...document.querySelectorAll('#app :is(button, h1, h2, img, .stone)')];
      return {
        bar: [position, backgroundColor === getComputedStyle(document.body).backgroundColor, opacity, box.width === innerWidth, box.height > 10],
        covered: top.filter((el) => el.getBoundingClientRect().top < box.bottom).map((el) => el.textContent),
      };
    });
    assert.deepEqual(bar, ['fixed', true, '1', true, true], where);
    assert.deepEqual(covered, [], where);
  };
  await look('setup');
  for (const name of ['Anna', 'Ben', 'Clara', 'Dora', 'Emil', 'Finn']) await addName(name);
  await page.setViewportSize({ width: 320, height: 568 });
  await page.evaluate(() => scrollTo(0, 200));
  await look('setup, scrolled');
  await tap('Weiter');
  await page.evaluate(() => scrollTo(0, 0));
  await look('starter');
  await tap('Anna');
  await look('game');
  await turn(5);
  await tap('Spiel beenden und Endpunkte zählen');
  await tap('Ohne Bonus beenden');
  await look('result');
  await tap('Neues Spiel');
  await tap('Alte Spiele');
  await look('old games');
});

test('both languages have the same texts', () => {
  const shape = (texts) => Object.entries(texts).flatMap(([key, value]) =>
    (typeof value === 'object' ? shape(value).map((inner) => `${key}.${inner}`) : `${key} ${typeof value} ${value.length && typeof value === 'function' ? value.length : ''}`));
  assert.deepEqual(shape(TEXTS.en), shape(TEXTS.de));
});

test('an English phone plays in English, and the language can be switched', async () => {
  const { page, problems } = await openPage(browser, `${server.url}/`, { locale: 'en-GB' });
  await page.addInitScript(() => {
    navigator.standalone = false; // shows the install hint
    window.said = [];
    speechSynthesis.speak = (u) => window.said.push(`${u.lang}: ${u.text}`);
  });
  await page.reload();
  const tap = (name) => page.getByRole('button', { name, exact: true }).click();

  // Every German text that would look different in English.
  const flat = (texts) => Object.values(texts).flatMap((value) => (typeof value === 'object' ? flat(value) : typeof value === 'string' ? [value] : []));
  const english = new Set(flat(TEXTS.en));
  const german = flat(TEXTS.de).filter((text) => !english.has(text) && !text.startsWith('<'));
  const look = async (where) => {
    const seen = await page.evaluate(() => [...document.querySelectorAll('body *')].flatMap((el) =>
      [el.getAttribute('aria-label'), el.placeholder, ...[...el.childNodes].filter((node) => node.nodeType === 3).map((node) => node.data)])
      .filter(Boolean).map((text) => text.trim()));
    assert.deepEqual(seen.filter((text) => german.includes(text) || /[äöüß]|Punkte|Runde|ist dran|tippe/i.test(text)), [], where);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 320, where);
  };
  await page.setViewportSize({ width: 320, height: 568 });
  assert.equal(await page.evaluate(() => document.documentElement.lang), 'en');
  await look('start page with the install hint');
  await tap('Close hint');
  for (const name of ['Anna', 'Ben']) { await page.getByLabel('Name').fill(name); await tap('Add'); }
  await look('names');
  await tap('Next');
  await look('starter');
  await tap('Anna');
  await look('game');
  await page.waitForFunction(() => window.said.length === 1);
  await page.locator('[data-points="4"]').click();
  await tap('Done');
  await page.waitForFunction(() => window.said.length === 2);
  assert.deepEqual(await page.evaluate(() => window.said), ['en-GB: Anna, you start', 'en-GB: Ben, your turn']);
  await tap('0 points');
  await page.locator('.player').first().click();
  await look('player');
  await tap('Round 1: 4 points');
  await look('changing a turn');
  await tap('Cancel');
  await tap('End game and count final points');
  await look('end');
  await tap('Ben played the last tile');
  await page.getByRole('heading', { name: 'Ben wins!' }).waitFor();
  await look('result');
  await tap('New game');
  await tap('Past games');
  await look('past games');
  await tap('Back');

  await tap('Settings');
  await page.locator('details, h3').first().waitFor();
  await tap('Show and print the QR code');
  assert.equal(await page.getByRole('link', { name: 'PDF to print' }).getAttribute('href'), 'quirk-qr-en.pdf');
  await look('QR code');
  await tap('Close');
  await tap('Settings');
  await tap('Deutsch');
  await page.getByRole('heading', { name: 'Einstellungen' }).waitFor();
  await page.reload();
  await page.getByRole('heading', { name: 'Wer spielt mit?' }).waitFor(); // it is kept
  assert.equal(await page.evaluate(() => document.documentElement.lang), 'de');
  assert.deepEqual(problems, []);
});

// iOS loads the voices in the background: the list is empty at first and again
// whenever it changes, until "voiceschanged" comes.
test('the choice of voices stays while the phone reloads its list', async () => {
  const { page, tap } = await open('Anna', 'Ben');
  await page.addInitScript(() => {
    window.said = [];
    window.SpeechSynthesisUtterance = class { constructor(text) { this.text = text; } };
    const voice = (name, lang) => ({ name, lang, localService: true, voiceURI: `com.apple.voice.compact.${lang}.${name}` });
    const all = [voice('Anna', 'de-DE'), voice('Petra', 'de-DE'), voice('Samantha', 'en-US'), voice('Daniel', 'en-GB')];
    let list = [];
    speechSynthesis.getVoices = () => list;
    speechSynthesis.speak = (u) => { window.said.push(u.voice?.name); list = []; }; // speaking resets it
    window.voicesArrive = () => { list = all; speechSynthesis.dispatchEvent(new Event('voiceschanged')); };
  });
  await page.reload();
  const choice = () => page.locator('#sheet [data-do="voice"]').evaluateAll((els) =>
    els.map((el) => `${el.textContent}${el.getAttribute('aria-pressed') === 'true' ? ' *' : ''}`));
  await tap('Einstellungen');
  assert.deepEqual(await choice(), []);
  await page.evaluate(() => window.voicesArrive());
  assert.deepEqual(await choice(), ['Anna *', 'Petra']); // without another tap
  await tap('Petra');
  assert.deepEqual(await choice(), ['Anna', 'Petra *']);
  await tap('Heller');
  assert.deepEqual(await choice(), ['Anna', 'Petra *']);
  assert.deepEqual(await page.evaluate(() => window.said), ['Petra', 'Petra']);
  await tap('English');
  assert.deepEqual((await choice()).sort(), ['Daniel · GB', 'Samantha · US *']);
});
