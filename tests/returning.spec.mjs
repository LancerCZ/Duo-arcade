import { test, expect } from '@playwright/test';
import { choose, pair, phones } from './duo.mjs';

test('Tic-Tac-Toe: keep the board on reload, play through, save results, and rematch', async ({ browser }) => {
  const duo = await phones(browser), { host, guest } = duo;
  try {
    await pair(host, guest);
    await choose(host, guest, 'Tic-Tac-Toe');
    const cell = (page, i) => page.locator(`[data-cell="${i}"]`);
    await expect(cell(guest, 0)).toBeDisabled();
    await cell(host, 0).tap();
    await cell(guest, 3).tap();
    await expect(cell(host, 3)).toHaveAttribute('data-piece', '1');
    await host.reload();
    await expect(cell(host, 3)).toHaveAttribute('data-piece', '1');
    await expect(cell(guest, 0)).toHaveAttribute('data-piece', '0');
    await cell(host, 1).tap();
    await guest.getByRole('button', { name: 'Chat', exact: true }).click();
    const board = await guest.locator('.game-board').boundingBox(), chat = await guest.locator('.chat-panel').boundingBox();
    expect(chat.y).toBeGreaterThanOrEqual(board.y + board.height);
    await guest.getByRole('textbox', { name: 'Chat message' }).fill('Nice opening');
    await guest.getByRole('button', { name: 'Send message' }).click();
    await expect(host.getByRole('button', { name: 'Chat, 1 unread' })).toBeVisible();
    await guest.locator('[data-chat-close]').click();
    await cell(guest, 4).tap();
    await cell(host, 2).tap();
    await expect(host.locator('.result-bar')).toContainText('You win!');
    await expect(guest.locator('.result-bar')).toContainText('Player 1 wins!');
    await host.getByRole('button', { name: 'Scoreboard' }).click();
    await expect(host.locator('.record-overview strong').first()).toHaveText('1');
    await expect(host.locator('.record-list li').filter({ hasText: 'First Win' })).toContainText('UNLOCKED');
    await guest.getByRole('button', { name: 'History' }).click();
    await expect(guest.locator('.record-result.loss')).toHaveText('LOSS');
    await host.getByRole('button', { name: 'History' }).click();
    await expect(host.locator('.record-result.win')).toHaveText('WIN');
    await host.reload();
    await expect(host.locator('.result-bar')).toContainText('You win!');
    await expect(host.getByRole('button', { name: 'Rematch' })).toBeEnabled();
    await host.getByRole('button', { name: 'Rematch' }).click();
    await guest.getByRole('button', { name: 'Accept' }).click();
    await expect(cell(guest, 0)).toBeEnabled();
    await expect(cell(host, 0)).toHaveAttribute('data-piece', '-1');
    await cell(guest, 0).tap();
    await expect(cell(host, 0)).toHaveAttribute('data-piece', '1');
  } finally { await duo.close(); }
});

test('Four in a Row: guest suggests and both receive the same four-in-a-row', async ({ browser }) => {
  const duo = await phones(browser), { host, guest } = duo;
  try {
    await pair(host, guest);
    await choose(guest, host, 'Four in a Row');
    const drop = (page, x) => page.locator(`[data-column="${x}"][data-row="0"]`).tap();
    for (let x = 0; x < 4; x++) {
      await drop(host, x);
      if (x < 3) await drop(guest, x);
    }
    await expect(host.locator('.line-win')).toHaveCount(4);
    await expect(guest.locator('.line-win')).toHaveCount(4);
    await expect(guest.locator('.result-bar')).toContainText('Player 1 wins!');
  } finally { await duo.close(); }
});

test('Pong: drag both paddles and pause play while one client is hidden', async ({ browser }) => {
  const duo = await phones(browser), { host, guest } = duo;
  try {
    await pair(host, guest);
    await choose(host, guest, 'Pong');
    const h = host.locator('.arena-canvas'), g = guest.locator('.arena-canvas');
    await expect(host.locator('.play-mask')).toBeHidden();
    await h.tap({ position: { x: 27, y: 175 } });
    await g.tap({ position: { x: 27, y: 175 } });
    await expect(h).toHaveAttribute('data-paddle-x', '39');
    await expect(g).toHaveAttribute('data-paddle-x', '39');
    await guest.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, value: true }); document.dispatchEvent(new Event('visibilitychange')); });
    await expect(host.locator('.play-mask')).toContainText('Waiting for both players to return');
    const points = await host.locator('.scores').textContent();
    await host.waitForTimeout(800);
    await expect(host.locator('.scores')).toHaveText(points);
    await guest.evaluate(() => { delete document.hidden; document.dispatchEvent(new Event('visibilitychange')); });
    await expect(host.locator('.play-mask')).toBeHidden();
    await expect(guest.locator('.play-mask')).toBeHidden();
  } finally { await duo.close(); }
});

test('Quick Tap: early taps lose to green taps, and first to three wins', async ({ browser }) => {
  const duo = await phones(browser), { host, guest } = duo;
  try {
    await pair(host, guest);
    await choose(host, guest, 'Quick Tap');
    const h = host.locator('.tap-pad'), g = guest.locator('.tap-pad');
    for (let round = 1; round <= 3; round++) {
      await expect(guest.locator('[data-game-status]')).toHaveText(`Round ${round}`);
      await expect(g).toHaveAttribute('data-phase', 'wait');
      await g.tap();
      await expect(g).toContainText('Too soon!');
      await host.locator('.tap-pad[data-phase="go"]').tap();
      await expect(h).toContainText('Round won!');
      await expect(g).toContainText('Round lost');
    }
    await expect(host.locator('.result-bar')).toContainText('You win!');
    await expect(guest.locator('.result-bar')).toContainText('Player 1 wins!');
  } finally { await duo.close(); }
});

test('Archers: publish the arrow on both devices and hand off the turn', async ({ browser }) => {
  const duo = await phones(browser), { host, guest } = duo;
  try {
    await pair(host, guest);
    await choose(host, guest, 'Archers');
    const fire = (page) => page.getByRole('button', { name: 'Fire arrow' });
    await expect(fire(guest)).toBeDisabled();
    await expect(fire(host)).toBeEnabled();
    await host.getByRole('slider', { name: 'Angle' }).fill('49');
    await host.getByRole('slider', { name: 'Power' }).fill('68');
    await fire(host).tap();
    await expect(host.locator('.arena-canvas')).toHaveAttribute('data-arrow-active', 'true');
    await expect(guest.locator('.arena-canvas')).toHaveAttribute('data-arrow-active', 'true');
    await expect(fire(guest)).toBeEnabled();
    await fire(guest).tap();
    await expect(host.locator('.arena-canvas')).toHaveAttribute('data-arrow-active', 'true');
  } finally { await duo.close(); }
});