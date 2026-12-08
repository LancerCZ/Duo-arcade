import { test, expect } from '@playwright/test';
import jsQR from 'jsqr';
import { PNG } from 'pngjs';
import { pair, phones } from './duo.mjs';

test('hub, filters, live profiles and QR/link pairing', async ({ browser }) => {
  const duo = await phones(browser, { permissions: ['clipboard-read', 'clipboard-write'] });
  const { host, guest } = duo;
  try {
    await host.goto('/fixture');
    await expect(host.locator('.game-card')).toHaveCount(11);
    await host.getByRole('button', { name: 'Strategy', exact: true }).click();
    await expect(host.locator('.game-card')).toHaveCount(4);
    await host.getByRole('button', { name: 'All games' }).click();
    await host.getByRole('button', { name: 'Pong', exact: true }).click();
    await expect(host.getByRole('dialog')).toContainText('First to 5');
    await host.getByRole('button', { name: 'Connect a friend' }).click();
    await host.getByRole('button', { name: 'Edit player profile' }).click();
    await host.getByRole('textbox', { name: 'Nickname' }).fill('Nova');
    await host.getByRole('button', { name: 'Cat' }).click();
    await host.getByRole('button', { name: 'Pink' }).click();
    await host.getByRole('button', { name: 'Save profile' }).click();
    await host.getByRole('button', { name: 'Create room' }).click();
    await expect(host.getByText('WAITING FOR PLAYER TWO')).toBeVisible();
    await host.getByRole('button', { name: 'QR code' }).click();
    await expect(host.locator('.qr-display svg')).toBeVisible();
    const png = PNG.sync.read(await host.locator('.qr-display').screenshot());
    const decoded = jsQR(new Uint8ClampedArray(png.data), png.width, png.height);
    expect(decoded?.data).toMatch(/fixture\?room=[A-Z2-9]{6}$/);
    await host.getByRole('button', { name: 'Copy invite link' }).click();
    expect(await host.evaluate(() => navigator.clipboard.readText())).toBe(decoded.data);
    await host.getByRole('button', { name: 'Close dialog' }).click();
    await guest.goto(decoded.data);
    await expect(guest.getByText('BOTH PLAYERS CONNECTED')).toBeVisible();
    await expect(guest.locator('.room-players')).toContainText('Nova');
    await host.getByRole('button', { name: 'Mute sound and vibration' }).click();
    await host.reload();
    await expect(host.getByRole('button', { name: 'Unmute sound and vibration' })).toBeVisible();
    await expect(host.getByText('BOTH PLAYERS CONNECTED')).toBeVisible({ timeout: 20000 });
    await expect(guest.locator('.room-players')).toContainText('Nova');
  } finally { await duo.close(); }
});

test('manual codes, typing, unread, text safety, reactions, and photo delivery', async ({ browser }) => {
  const duo = await phones(browser), { host, guest } = duo;
  const errors = [];
  [host, guest].forEach((page) => page.on('pageerror', (error) => errors.push(error.message)));
  try {
    await pair(host, guest);
    await host.getByRole('button', { name: 'Chat', exact: true }).click();
    const payload = '<img src=x onerror=alert(1)>Hello';
    await host.getByRole('textbox', { name: 'Chat message' }).fill(payload);
    await host.getByRole('button', { name: 'Send message' }).click();
    await guest.getByRole('button', { name: 'Chat, 1 unread' }).click();
    await expect(guest.locator('.bubble')).toHaveText(payload);
    await expect(guest.locator('.bubble img')).toHaveCount(0);
    await guest.getByRole('textbox', { name: 'Chat message' }).fill('On my way');
    await expect(host.locator('.typing')).toHaveText('Player 2 is typing...');
    await guest.getByRole('button', { name: 'Choose emoji' }).click();
    await guest.locator('[data-emoji="0"]').click();
    await guest.getByRole('button', { name: 'Send message' }).click();
    await expect(host.locator('.bubble').last()).toHaveText('On my way\u{1F604}');
    await guest.locator('[data-react="3"]').click();
    await expect(host.locator('.floater')).toHaveText('\u{1F525}');

    const gallery = guest.locator('[data-pick-gallery]');
    await gallery.setInputFiles({ name: 'bad.svg', mimeType: 'image/svg+xml', buffer: Buffer.from('<svg/>') });
    await expect(guest.getByText('Choose a supported raster image')).toBeVisible();
    const image = await guest.evaluate(() => {
      const canvas = document.createElement('canvas'); canvas.width = 1600; canvas.height = 1200;
      const ctx = canvas.getContext('2d'); ctx.fillStyle = '#9255bb'; ctx.fillRect(0, 0, 1600, 1200); ctx.fillStyle = '#e7bf67'; ctx.fillRect(70, 90, 420, 620);
      return canvas.toDataURL('image/png').split(',')[1];
    });
    await gallery.setInputFiles({ name: 'doodle.png', mimeType: 'image/png', buffer: Buffer.from(image, 'base64') });
    await expect(guest.getByAltText('Picture preview')).toBeVisible();
    await guest.getByRole('button', { name: 'Send picture' }).click();
    await host.getByRole('button', { name: 'View picture' }).click();
    const full = host.getByAltText('Full size shared picture');
    await expect(full).toBeVisible();
    await expect.poll(() => full.evaluate((img) => img.naturalWidth)).toBe(960);
    await expect(host.getByRole('link', { name: 'Save picture' })).toHaveAttribute('download', 'duo-arcade-photo.jpg');
    const download = host.waitForEvent('download');
    await host.getByRole('link', { name: 'Save picture' }).click();
    expect((await download).suggestedFilename()).toBe('duo-arcade-photo.jpg');
    await expect(guest.locator('[data-pick-camera]')).toHaveAttribute('capture', 'environment');
    expect(await host.evaluate(() => Object.keys(localStorage))).not.toContain('duoa2-chat');
    expect(errors).toEqual([]);
  } finally { await duo.close(); }
});

test('direct link recovers after one browser goes offline', async ({ browser }) => {
  const duo = await phones(browser), { host, guest } = duo;
  try {
    const code = await pair(host, guest);
    await duo.contexts[1].setOffline(true);
    await expect(guest.getByText('RESTORING CONNECTION')).toBeVisible();
    await duo.contexts[1].setOffline(false);
    await Promise.all([host, guest].map((page) => expect(page.getByText('BOTH PLAYERS CONNECTED')).toBeVisible({ timeout: 18000 })));
    await expect(guest.locator('[data-room-code]')).toHaveText(code);
    await host.getByRole('button', { name: 'Chat', exact: true }).click();
    await host.getByRole('textbox', { name: 'Chat message' }).fill('Back online');
    await host.getByRole('button', { name: 'Send message' }).click();
    await guest.getByRole('button', { name: 'Chat, 1 unread' }).click();
    await expect(guest.locator('.bubble')).toHaveText('Back online');
  } finally { await duo.close(); }
});