import { test, expect } from '@playwright/test';
import { choose, pair, phones } from './duo.mjs';

test('Dots and Boxes: close a box, keep the turn, and finish the grid', async ({ browser }) => {
  const duo = await phones(browser), { host, guest } = duo;
  const drawn = '.dot-edge:is(.p0,.p1)', ready = '.dot-edge:not(:disabled)';
  try {
    await pair(host, guest);
    await choose(host, guest, 'Dots and Boxes');
    const edge = (page, id) => page.locator(`[data-edge="${id}"]`);
    await edge(host, 'h-0').tap(); await edge(guest, 'v-0').tap();
    await edge(host, 'h-3').tap(); await edge(guest, 'h-1').tap();
    await edge(host, 'v-1').tap();
    await expect(guest.locator('[data-box="0"]')).toHaveAttribute('data-owner', '0');
    await expect(host.locator('[data-game-status]')).toHaveText('Your turn');
    await edge(host, 'v-2').tap();
    for (let taken = 6; taken < 24; taken++) {
      await expect(host.locator(drawn)).toHaveCount(taken);
      await expect(guest.locator(drawn)).toHaveCount(taken);
      const player = await host.locator(ready).count() ? host : guest;
      await player.locator(ready).first().tap();
    }
    await expect(host.locator('.dot-box:is(.p0,.p1)')).toHaveCount(9);
    await expect(guest.locator('.dot-box:is(.p0,.p1)')).toHaveCount(9);
    await expect(host.locator('.result-bar')).toBeVisible();
    await expect(guest.locator('.result-bar')).toBeVisible();
  } finally { await duo.close(); }
});

test('Memory Pairs: both see the same reveals, then play to all eight pairs', async ({ browser }) => {
  const duo = await phones(browser), { host, guest } = duo;
  const seen = new Map();
  const tile = (page, i) => page.locator(`[data-pair-tile="${i}"]`);
  const activeTiles = '[data-pair-tile]:not(:disabled)';
  let actor = host, receiver = guest, pairs = 0;
  try {
    await pair(host, guest);
    await choose(host, guest, 'Memory Pairs');
    await expect(guest.locator('[data-glyph="back"]')).toHaveCount(16);
    for (let turns = 0; turns < 24 && pairs < 8; turns++) {
      await expect(actor.locator(activeTiles).first()).toBeEnabled();
      const available = await actor.locator(activeTiles).evaluateAll((tiles) => tiles.map((item) => Number(item.dataset.pairTile)));
      let first = available.find((i) => seen.has(i) && available.some((j) => j !== i && seen.get(i) === seen.get(j)));
      first ??= available.find((i) => !seen.has(i)) ?? available[0];
      await tile(actor, first).tap();
      await expect(tile(receiver, first)).not.toHaveAttribute('data-glyph', 'back');
      const symbol = await tile(receiver, first).getAttribute('data-glyph'); seen.set(first, symbol);
      const second = available.find((i) => i !== first && seen.get(i) === symbol) ?? available.find((i) => i !== first && !seen.has(i)) ?? available.find((i) => i !== first);
      await tile(actor, second).tap();
      await expect(tile(receiver, second)).not.toHaveAttribute('data-glyph', 'back');
      const comparison = await tile(receiver, second).getAttribute('data-glyph'); seen.set(second, comparison);
      if (comparison === symbol) { pairs++; await expect(tile(receiver, second)).toHaveClass(/made/); }
      else { await expect(actor.locator('[data-game-status]')).toContainText('No match'); [actor, receiver] = [receiver, actor]; }
    }
    expect(pairs).toBe(8);
    await expect(host.locator('.memory-grid .made')).toHaveCount(16);
    await expect(guest.locator('.result-bar')).toBeVisible();
  } finally { await duo.close(); }
});

test('Draw and Guess: hide the word, stream ink, and rotate all four rounds', async ({ browser }) => {
  const duo = await phones(browser), { host, guest } = duo;
  try {
    await pair(host, guest);
    await choose(host, guest, 'Draw and Guess');
    for (let round = 0; round < 4; round++) {
      const drawer = round % 2 ? guest : host, guesser = round % 2 ? host : guest;
      await expect(drawer.locator('[data-game-status]')).toContainText(`Round ${round + 1} of 4`);
      await expect(drawer.locator('.play-mask')).toBeHidden();
      const secret = await drawer.locator('[data-secret]').getAttribute('data-secret');
      await expect(guesser.locator('[data-secret]')).toHaveCount(0);
      await expect(guesser.locator('[data-draw-word]')).not.toContainText(secret);
      const court = drawer.locator('.draw-canvas');
      await court.tap({ position: { x: 81 + round * 5, y: 90 } });
      await expect(guesser.locator('.draw-canvas')).toHaveAttribute('data-ink-points', '1');
      if (round === 0) {
        await drawer.getByRole('button', { name: 'Clear', exact: true }).tap();
        await expect(guesser.locator('.draw-canvas')).toHaveAttribute('data-ink-points', '0');
        await guesser.getByRole('textbox', { name: 'Guess the drawing' }).fill('<b>miss</b>');
        await guesser.getByRole('button', { name: 'Guess', exact: true }).tap();
        await expect(drawer.locator('.play-log')).toHaveText('Last guess: <b>miss</b>');
        await expect(drawer.locator('.play-log b')).toHaveCount(0);
        await guesser.waitForTimeout(430);
      }
      await guesser.getByRole('textbox', { name: 'Guess the drawing' }).fill(secret);
      await guesser.getByRole('button', { name: 'Guess', exact: true }).tap();
      await expect(drawer.locator('.play-log')).toHaveText('Correct guess!');
      await expect(guesser.locator('[data-draw-word]')).toHaveText(`The word was ${secret}`);
    }
    await expect(host.locator('.result-bar')).toContainText('Draw!');
    await expect(guest.locator('.result-bar')).toContainText('Draw!');
  } finally { await duo.close(); }
});