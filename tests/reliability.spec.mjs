import { test, expect } from '@playwright/test';
import { choose, pair, phones } from './duo.mjs';

test('an occupied room rejects a third phone, then accepts it after the guest leaves', async ({ browser }) => {
  const duo = await phones(browser), { host, guest } = duo;
  const extra = await browser.newPage();
  try {
    const code = await pair(host, guest);
    await extra.goto(`http://127.0.0.1:4175/fixture?room=${code}`);
    await expect(extra.getByText('That room already has two players.')).toBeVisible();
    await guest.getByRole('button', { name: 'Leave room', exact: true }).click();
    await guest.getByRole('dialog').getByRole('button', { name: 'Leave room', exact: true }).click();
    await expect(host.getByText('WAITING FOR PLAYER TWO')).toBeVisible();
    await extra.getByRole('button', { name: 'Try again' }).click();
    await expect(host.getByText('BOTH PLAYERS CONNECTED')).toBeVisible();
    await expect(extra.getByText('BOTH PLAYERS CONNECTED')).toBeVisible();
  } finally { await extra.close(); await duo.close(); }
});

test('high data-channel latency pauses a live game and a countdown resumes it', async ({ browser }) => {
  const duo = await phones(browser), { host, guest } = duo;
  try {
    for (const context of duo.contexts) await context.addInitScript(() => {
      window.testDelay = 0;
      const native = RTCDataChannel.prototype.send;
      RTCDataChannel.prototype.send = function (data) {
        if (!window.testDelay) return native.call(this, data);
        setTimeout(() => { if (this.readyState === 'open') native.call(this, data); }, window.testDelay);
      };
    });
    await pair(host, guest);
    await choose(host, guest, 'Pong');
    await expect(host.locator('.play-mask')).toBeHidden();
    await Promise.all([host, guest].map((page) => page.evaluate(() => { window.testDelay = 400; })));
    await expect(host.locator('.play-mask')).toContainText('Waiting for a steadier connection', { timeout: 13000 });
    await expect(guest.locator('.play-mask')).toContainText('Waiting for a steadier connection');
    await Promise.all([host, guest].map((page) => page.evaluate(() => { window.testDelay = 0; })));
    await expect(host.locator('.play-mask')).toContainText('Get ready');
    await expect(host.locator('.play-mask')).toBeHidden();
    await expect(guest.locator('.play-mask')).toBeHidden();
  } finally { await duo.close(); }
});