import { expect } from '@playwright/test';

export async function phones(browser, contextOptions = {}) {
  const { devices } = await import('@playwright/test');
  const setup = { ...devices['Pixel 7'], baseURL: 'http://127.0.0.1:4175', reducedMotion: 'reduce', ...contextOptions };
  const contexts = [await browser.newContext(setup), await browser.newContext(setup)];
  const pages = await Promise.all(contexts.map((context) => context.newPage()));
  return { host: pages[0], guest: pages[1], contexts, close: () => Promise.all(contexts.map((context) => context.close())) };
}

export async function createRoom(host) {
  await host.goto('/fixture');
  await host.getByRole('button', { name: 'Create room' }).click();
  await expect(host.getByText('WAITING FOR PLAYER TWO')).toBeVisible();
  return host.locator('[data-room-code]').textContent();
}

export async function pair(host, guest) {
  const code = await createRoom(host);
  await guest.goto('/fixture');
  await guest.getByRole('textbox', { name: 'Room code' }).fill(code.toLowerCase());
  await guest.getByRole('button', { name: 'Join', exact: true }).click();
  await Promise.all([host, guest].map((page) => expect(page.getByText('BOTH PLAYERS CONNECTED')).toBeVisible()));
  return code;
}

export async function choose(sender, receiver, game) {
  await sender.getByRole('button', { name: game, exact: true }).click();
  await expect(sender.getByRole('dialog')).toContainText('HOW TO PLAY');
  await sender.getByRole('button', { name: 'Suggest game' }).click();
  await receiver.getByRole('button', { name: 'Accept', exact: true }).click();
  await Promise.all([sender, receiver].map((page) => expect(page.getByRole('heading', { name: game, exact: true, level: 1 })).toBeVisible()));
}

export async function endMatch(page, other) {
  await page.locator('.play-toolbar').getByRole('button', { name: 'Lobby' }).click();
  const end = page.getByRole('button', { name: 'End match' });
  if (await end.isVisible()) await end.click();
  await expect(page.getByRole('heading', { name: 'Game library' })).toBeVisible();
  if (other && await other.locator('#play-view').isVisible()) await other.locator('.play-toolbar').getByRole('button', { name: 'Lobby' }).click();
  if (other) await expect(other.getByRole('heading', { name: 'Game library' })).toBeVisible();
}