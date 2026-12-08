import { test, expect } from '@playwright/test';
import { choose, pair, phones } from './duo.mjs';

test('Air Hockey: both players move mallets and see a live puck', async ({ browser }) => {
  const duo = await phones(browser), { host, guest } = duo;
  try {
    await pair(host, guest);
    await choose(host, guest, 'Air Hockey');
    const h = host.locator('.arena-canvas'), g = guest.locator('.arena-canvas');
    await expect(host.locator('.play-mask')).toBeHidden();
    await expect(guest.locator('.play-mask')).toBeHidden();
    const { width, height } = await h.boundingBox();
    await h.tap({ position: { x: Math.round(width * .25), y: Math.round(height * .8) } });
    await g.tap({ position: { x: Math.round(width * .75), y: Math.round(height * .8) } });
    await expect(h).toHaveAttribute('data-mallet', /^[78]\d,3[12]\d$/);
    await expect(g).toHaveAttribute('data-mallet', /^2[34][0-9],3[12][0-9]/);
    await expect(h).not.toHaveAttribute('data-puck', '160,200');
    await expect(g).not.toHaveAttribute('data-puck', '160,200');
  } finally { await duo.close(); }
});

test('Tank Duel: hold a touch control and see a fired projectile on both clients', async ({ browser }) => {
  const duo = await phones(browser), { host, guest } = duo;
  try {
    await pair(host, guest);
    await choose(host, guest, 'Tank Duel');
    const g = guest.locator('.arena-canvas'), h = host.locator('.arena-canvas');
    await expect(guest.locator('.play-mask')).toBeHidden();
    const right = guest.getByRole('button', { name: 'Drive right' });
    await right.scrollIntoViewIfNeeded();
    const rect = await right.boundingBox();
    const device = await duo.contexts[1].newCDPSession(guest);
    await device.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 }] });
    await expect(g).not.toHaveAttribute('data-tank', '154,350');
    await device.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await guest.getByRole('button', { name: 'Fire', exact: true }).tap();
    await expect(g).toHaveAttribute('data-shots', '1');
    await expect(h).toHaveAttribute('data-shots', '1');
  } finally { await duo.close(); }
});

test('Battleship: place a private fleet, alternate shots, and sink all three ships', async ({ browser }) => {
  const duo = await phones(browser), { host, guest } = duo;
  try {
    await pair(host, guest);
    await choose(host, guest, 'Battleship');
    const cell = (page, ocean, i) => page.locator(`[data-water="${ocean}"][data-square="${i}"]`);
    await host.getByRole('button', { name: 'Random fleet' }).tap();
    await expect(host.locator('.home-ocean .ship')).toHaveCount(7);
    await host.getByRole('button', { name: 'Clear', exact: true }).tap();
    for (const i of [21, 35, 39]) await cell(host, 'home', i).tap();
    await guest.getByRole('button', { name: 'Horizontal' }).tap();
    await cell(guest, 'home', 0).tap();
    await expect(cell(guest, 'home', 14)).toHaveClass(/ship/);
    await guest.getByRole('button', { name: 'Vertical' }).tap();
    await cell(guest, 'home', 23).tap();
    await cell(guest, 'home', 45).tap();
    await host.getByRole('button', { name: 'Ready', exact: true }).tap();
    await expect(host.locator('[data-game-status]')).toContainText('Waiting for your friend');
    await guest.getByRole('button', { name: 'Ready', exact: true }).tap();
    await expect(host.locator('.target-ocean')).toBeVisible();
    await expect(host.locator('.target-ocean .ship')).toHaveCount(0);
    await expect(cell(host, 'target', 14)).toHaveAttribute('aria-label', /unknown/);
    const targets = [0, 7, 14, 23, 24, 45, 46], misses = [3, 4, 5, 6, 9, 10];
    for (let i = 0; i < targets.length; i++) {
      await cell(host, 'target', targets[i]).tap();
      if (i < misses.length) await cell(guest, 'target', misses[i]).tap();
    }
    await expect(host.locator('.target-ocean .sunk')).toHaveCount(7);
    await expect(guest.locator('.home-ocean .sunk')).toHaveCount(7);
    await expect(host.locator('.result-bar')).toContainText('You win!');
  } finally { await duo.close(); }
});