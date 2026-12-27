import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const ROOT = fileURLToPath(new URL('../app/', import.meta.url));
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.pdf': 'application/pdf',
  '.webmanifest': 'application/manifest+json',
};

// Serves app/ on a free port. With a `version` it does what the deploy
// workflow does: it stamps the files, which switches the offline copy on.
export async function serve({ version } = {}) {
  const stamp = { version };
  const server = createServer(async (req, res) => {
    let path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname));
    if (path.endsWith('/')) path += 'index.html';
    try {
      let body = await readFile(join(ROOT, path));
      if (stamp.version && /(sw|version)\.js$/.test(path)) {
        body = String(body).replace("VERSION = 'dev'", `VERSION = '${stamp.version}'`);
      }
      res.writeHead(200, { 'content-type': TYPES[extname(path)] ?? 'application/octet-stream' }).end(body);
    } catch {
      res.writeHead(404).end('not found');
    }
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  return { stamp, url: `http://127.0.0.1:${server.address().port}`, close: () => { server.closeAllConnections(); server.close(); } };
}

export const launch = () => chromium.launch({ channel: 'chrome' });

// An iPhone-sized page that records script errors, failed requests and every
// request that leaves the test server.
export async function openPage(browser, url, { locale = 'de-DE' } = {}) {
  const context = await browser.newContext({ locale, viewport: { width: 390, height: 760 }, hasTouch: true, deviceScaleFactor: 2 });
  context.setDefaultTimeout(5000);
  const page = await context.newPage();
  const problems = [];
  page.on('pageerror', (error) => problems.push(`error: ${error.message}`));
  page.on('console', (message) => { if (message.type() === 'error') problems.push(`console: ${message.text()}`); });
  page.on('request', (request) => { if (!request.url().startsWith(new URL(url).origin)) problems.push(`external: ${request.url()}`); });
  page.on('response', (response) => { if (response.status() >= 400) problems.push(`${response.status()}: ${response.url()}`); });
  await page.goto(url);
  return { page, problems };
}
