import { createServer } from 'node:http';
import { resolve } from 'node:path';
import assert from 'node:assert/strict';
import express from 'express';
import { chromium, devices } from 'playwright';

const app = express();
app.use('/built-project', express.static(resolve('dist')));
app.use('/pages-project', express.static(resolve(process.argv[2] || 'public/arcade')));
const server = createServer(app);
await new Promise((done) => server.listen(0, '127.0.0.1', done));
const origin = `http://127.0.0.1:${server.address().port}`;
const browser = await chromium.launch();
const errors = [];

try {
  const desktop = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  desktop.on('pageerror', (error) => errors.push(error.message));
  await desktop.goto(`${origin}/built-project/`, { waitUntil: 'networkidle' });
  assert.equal(await desktop.locator('.game-card').count(), 11);
  assert.ok(await desktop.locator('.hero-visual img').evaluate((image) => image.naturalWidth > 0));
  assert.equal(await desktop.evaluate(() => document.documentElement.scrollWidth), 1440);

  const host = await browser.newPage({ ...devices['Pixel 7'], reducedMotion: 'reduce' });
  const guest = await browser.newPage({ ...devices['Pixel 7'], reducedMotion: 'reduce' });
  for (const page of [host, guest]) page.on('pageerror', (error) => errors.push(error.message));
  const url = `${origin}/pages-project/`;
  await host.goto(url, { waitUntil: 'networkidle' });
  assert.equal(await host.locator('.game-card').count(), 11);
  assert.equal(await host.evaluate(() => document.documentElement.scrollWidth), 412);
  await host.getByRole('button', { name: 'Create room' }).click();
  await host.locator('[data-room-code]').waitFor({ timeout: 20000 });
  const code = await host.locator('[data-room-code]').textContent();
  await guest.goto(`${url}?room=${code}`);
  await Promise.all([host, guest].map((page) => page.getByText('BOTH PLAYERS CONNECTED').waitFor({ timeout: 20000 })));
  await host.getByRole('button', { name: 'Tic-Tac-Toe', exact: true }).click();
  await host.getByRole('button', { name: 'Suggest game' }).click();
  await guest.getByRole('button', { name: 'Accept', exact: true }).click();
  await host.locator('[data-cell="4"]').click();
  await guest.locator('[data-cell="4"][data-piece="0"]').waitFor();
  assert.deepEqual(errors, []);
  console.log('Vite output and upload folder load under project subpaths; public PeerJS pairing and a synced move passed.');
} finally {
  await browser.close();
  await new Promise((done) => server.close(done));
}