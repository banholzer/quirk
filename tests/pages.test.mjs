import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { launch, openPage, serve } from './helpers.mjs';

let server;
let browser;
before(async () => { server = await serve(); browser = await launch(); });
after(async () => { await browser?.close(); server?.close(); });

test('the start page links to the sound check', async () => {
  const { page, problems } = await openPage(browser, `${server.url}/`);
  await page.getByRole('link', { name: 'Zur Klangprobe' }).click();
  await page.getByRole('heading', { name: 'Klangprobe' }).waitFor();
  assert.deepEqual(problems, []);
});

test('the sound check plays, keeps the answers and reports them', async () => {
  const { page, problems } = await openPage(browser, `${server.url}/klangprobe/`);
  const report = () => page.locator('#report').textContent();

  await page.getByRole('button', { name: 'Nur Ton' }).click();
  await page.waitForFunction(() => document.querySelector('#report').textContent.includes('audio running'));
  await page.locator('[data-check=motif]').getByRole('button', { name: 'Gehört', exact: true }).click();
  await page.getByRole('button', { name: 'Durchgang 2' }).click();
  await page.locator('[data-check=motif]').getByRole('button', { name: 'Nichts gehört' }).click();

  await page.reload();
  const [, first, second] = (await report()).split(/Durchgang \d/);
  assert.match(first, /Nur Ton: ja \(audio running/);
  assert.match(second, /Nur Ton: nein/);
  assert.match(first, /Nur Ansage: offen/);
  assert.deepEqual(problems, []);
});

test('the announcement comes after the motif and uses the name', async () => {
  const { page } = await openPage(browser, `${server.url}/klangprobe/`);
  await page.evaluate(() => {
    window.spoken = [];
    const tapped = performance.now();
    speechSynthesis.speak = (u) => window.spoken.push({ text: u.text, lang: u.lang, after: performance.now() - tapped });
  });
  await page.getByLabel('Name').fill('Clara');
  await page.getByRole('button', { name: 'Ton, dann Ansage' }).click();
  await page.waitForFunction(() => window.spoken.length === 1);
  const [spoken] = await page.evaluate(() => window.spoken);
  assert.equal(spoken.text, 'Clara ist dran');
  assert.equal(spoken.lang, 'de-DE');
  assert.ok(spoken.after > 500, `spoken after ${spoken.after} ms`);
});

test('nothing is wider than a small phone', async () => {
  const { page } = await openPage(browser, `${server.url}/klangprobe/`);
  await page.setViewportSize({ width: 320, height: 568 });
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 320);
});
