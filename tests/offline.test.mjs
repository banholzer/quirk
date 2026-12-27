import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { after, before, test } from 'node:test';
import { launch, openPage, serve } from './helpers.mjs';

let browser;
before(async () => { browser = await launch(); });
after(async () => { await browser?.close(); });

const APP = new URL('../app/', import.meta.url);
const version = (page) => page.locator('footer').textContent().then((text) => text.match(/Version (\S+)\./)[1]);
const activeWorker = (page) => page.waitForFunction(() => navigator.serviceWorker.controller?.state === 'activated');
const tap = (page, name) => page.getByRole('button', { name, exact: true }).click();

async function startGame(page) {
  for (const name of ['Anna', 'Ben']) { await page.getByLabel('Name').fill(name); await tap(page, 'Dazu'); }
  await tap(page, 'Weiter');
  await tap(page, 'Anna');
}

test('the offline copy lists every file of the app', async () => {
  const listed = [...(await readFile(new URL('sw.js', APP), 'utf8')).matchAll(/^ {2}'(.+)',$/gm)].map((m) => m[1]);
  const files = (await readdir(APP, { recursive: true, withFileTypes: true }))
    .filter((entry) => entry.isFile())
    .map((entry) => `${entry.parentPath}/${entry.name}`.split('/app/').at(-1).replace(/^\/+/, '').replace('//', '/'))
    .filter((file) => !file.startsWith('klangprobe/') && file !== 'sw.js')
    .map((file) => (file === 'index.html' ? './' : file));
  assert.deepEqual(listed.sort(), files.sort());
});

test('the app starts and plays without a server', async (t) => {
  const server = await serve({ version: 'one' });
  t.after(server.close);
  const { page } = await openPage(browser, `${server.url}/`);
  await activeWorker(page);
  server.close();
  await page.reload();
  await startGame(page);
  assert.equal(await page.locator('.panel h2').textContent(), 'Anna ist dran');
});

// Chrome never lets a new worker take over while a test is attached to it, so
// this checks what the page does and plays the last step itself.
test('a new version waits for the end of the game', async (t) => {
  const server = await serve({ version: 'one' });
  t.after(server.close);
  const { page } = await openPage(browser, `${server.url}/`);
  await activeWorker(page);
  await page.evaluate(() => {
    window.sent = [];
    ServiceWorker.prototype.postMessage = (message) => window.sent.push(message);
  });
  await startGame(page);
  server.stamp.version = 'two';
  await page.evaluate(async () => { await (await navigator.serviceWorker.ready).update(); });
  await page.waitForFunction(async () => Boolean((await navigator.serviceWorker.ready).waiting));
  await page.locator('[data-points="5"]').click();
  assert.deepEqual(await page.evaluate(() => window.sent), []);

  // A takeover during the game must not reload the page either.
  await page.evaluate(() => navigator.serviceWorker.dispatchEvent(new Event('controllerchange')));
  assert.equal(await page.locator('.panel output').textContent(), '5');
  assert.deepEqual(await page.evaluate(() => window.sent), []);

  await tap(page, 'Spiel beenden und Endpunkte zählen');
  await tap(page, 'Ohne Bonus beenden');
  await tap(page, 'Neues Spiel');
  await page.waitForFunction(() => window.sent === undefined); // reloaded
});

test('without a game the new version is asked for at once', async (t) => {
  const server = await serve({ version: 'one' });
  t.after(server.close);
  const { page } = await openPage(browser, `${server.url}/`);
  await activeWorker(page);
  assert.equal(await version(page), 'one');
  await page.evaluate(() => {
    window.sent = [];
    ServiceWorker.prototype.postMessage = (message) => window.sent.push(message);
  });
  server.stamp.version = 'two';
  await page.evaluate(async () => { await (await navigator.serviceWorker.ready).update(); });
  await page.waitForFunction(() => window.sent.length > 0);
  assert.equal(await page.evaluate(() => window.sent[0]), 'activate');
});

test('the screen stays on during a game and is let go afterwards', async (t) => {
  const server = await serve();
  t.after(server.close);
  const { page } = await openPage(browser, `${server.url}/`);
  await page.addInitScript(() => {
    window.locks = [];
    Object.defineProperty(navigator, 'wakeLock', { value: {
      request: async () => {
        const lock = { released: false, release: async () => { lock.released = true; } };
        window.locks.push(lock);
        return lock;
      },
    } });
  });
  await page.reload();
  const held = () => page.evaluate(() => window.locks.map((lock) => !lock.released));
  await startGame(page);
  assert.deepEqual(await held(), [true]);
  await page.evaluate(() => { window.locks[0].released = true; }); // the system takes it
  await page.locator('[data-points="5"]').click();
  assert.deepEqual(await held(), [false, true]);
  await tap(page, 'Spiel beenden und Endpunkte zählen');
  await tap(page, 'Ohne Bonus beenden');
  assert.deepEqual(await held(), [false, false]);
});
