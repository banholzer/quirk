// Draws the QR code of the app and the card to print. Run it with
// `npm run qr` after changing the address or the card, and commit the result.
import { readFile, writeFile } from 'node:fs/promises';
import { chromium } from 'playwright-core';
import qrcode from 'qrcode-generator';

const ADDRESS = 'https://quirk.patrick-banholzer.de/';
const CODE_MM = 50; // printed size of the code itself, without its white border
const BORDER = 4;   // white modules around the code that scanners need
const app = (file) => new URL(`../app/${file}`, import.meta.url);

const code = qrcode(0, 'Q'); // Q: still readable with a quarter of it damaged
code.addData(ADDRESS);
code.make();
const count = code.getModuleCount();
const size = count + 2 * BORDER;

let path = '';
for (let y = 0; y < count; y++) {
  for (let x = 0; x < count; x++) {
    if (code.isDark(y, x)) path += `M${x + BORDER} ${y + BORDER}h1v1h-1z`;
  }
}
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" shape-rendering="crispEdges"><path fill="#fff" d="M0 0h${size}v${size}H0z"/><path d="${path}"/></svg>\n`;
await writeFile(app('qr.svg'), svg);

const icon = (await readFile(app('icons/icon.svg'), 'utf8'));
const card = `<!doctype html><html lang="de"><meta charset="utf-8"><title>Quirk: QR-Code zum Ausdrucken</title><style>
  @page { size: A4; margin: 0; }
  body { margin: 0; color: #17181c; font: 10pt/1.35 "Noto Sans", sans-serif; }
  .note { position: absolute; top: 12mm; left: 20mm; color: #555; }
  .card {
    position: absolute; top: 25mm; left: 20mm; box-sizing: border-box; width: 74mm; height: 105mm;
    padding: 6mm 4mm 0; border: .25mm dashed #999; text-align: center;
  }
  .head { display: flex; align-items: center; justify-content: center; gap: 3mm; font-size: 22pt; font-weight: 800; line-height: 1; }
  .head svg { width: 11mm; height: 11mm; border-radius: 2.5mm; }
  p { margin: 0; }
  .what { margin-top: 2.5mm; font-size: 11pt; font-weight: 600; }
  .code { display: block; width: ${(CODE_MM * size) / count}mm; margin: 0 auto -1.5mm; }
  .address { font-size: 10pt; font-weight: 700; }
  .small { margin-top: 1.5mm; color: #555; font-size: 7.5pt; }
</style>
<p class="note">Beim Drucken „Originalgröße“ oder 100 % wählen, dann an der Linie ausschneiden.</p>
<div class="card">
  <div class="head">${icon}Quirk</div>
  <p class="what">Punkte zählen mit dem Handy</p>
  ${svg.replace('<svg ', '<svg class="code" ')}
  <p class="address">${ADDRESS.replace(/^https:\/\/|\/$/g, '')}</p>
  <p class="small">Punktezähler für Qwirkle, inoffiziell.<br>Kostenlos und ohne Anmeldung.</p>
</div></html>`;
const browser = await chromium.launch({ channel: 'chrome' });
const page = await browser.newPage();
await page.setContent(card);
await page.pdf({ path: app('quirk-qr.pdf').pathname, preferCSSPageSize: true, printBackground: true });
await browser.close();
console.log(`${ADDRESS} as ${count} x ${count} modules, ${CODE_MM} mm`);
