// Takes the pictures for the README from the real app. Run it with
// `npm run shots` after changing how the app looks, and commit the result.
import { mkdir } from 'node:fs/promises';
import { launch, openPage, serve } from '../tests/helpers.mjs';

const SIZE = { width: 390, height: 780 };
const file = (name) => new URL(`../docs/screenshots/${name}.png`, import.meta.url).pathname;
await mkdir(new URL('../docs/screenshots/', import.meta.url), { recursive: true });

const server = await serve();
const browser = await launch();
const { page } = await openPage(browser, `${server.url}/`, { locale: 'en-GB' });
await page.setViewportSize(SIZE);
const tap = (name) => page.getByRole('button', { name, exact: true }).click();
const turn = async (rows) => {
  for (const points of rows) await page.locator(`[data-points="${points}"]`).click();
};

// With the round corners of a phone, on a transparent ground.
const frame = await browser.newPage({ viewport: SIZE, deviceScaleFactor: 1.5 });
async function shoot(name) {
  await page.waitForTimeout(1000);
  await page.evaluate(() => document.activeElement?.blur());
  const picture = (await page.screenshot()).toString('base64');
  await frame.setContent(`<style>body { margin: 0; background: none }
    div { box-sizing: border-box; height: 100vh; border: 2px solid #3a3d47; border-radius: 44px; background: url(data:image/png;base64,${picture}) center / ${SIZE.width}px }</style><div></div>`);
  await frame.screenshot({ path: file(name), omitBackground: true });
}

for (const name of ['Anna', 'Ben', 'Clara', 'Dora']) {
  await page.getByLabel('Name', { exact: true }).fill(name);
  await tap('Add');
}
await page.addStyleTag({ content: 'footer { display: none }' }); // it shows the version
await shoot('names');

await tap('Next');
await tap('Anna');
for (const rows of [[4], [3, 2], [5], [2, 2], [12], [4, 3], [3], [5, 2], [2, 4]]) {
  await turn(rows);
  await tap('Done');
}
await turn([4, 12]);
await shoot('counting');

await tap('Done');
await turn([5]);
await tap('End game and count final points');
await tap('Clara played the last tile');
await page.evaluate(() => document.getAnimations().forEach((animation) => {
  animation.pause();
  animation.currentTime = 2150; // the confetti has passed the names
}));
await shoot('result');

await browser.close();
server.close();
