import assert from 'node:assert/strict';
import test from 'node:test';
import pong from '../public/arcade/games/pong.js';
import hockey from '../public/arcade/games/air-hockey.js';
import archers from '../public/arcade/games/archers.js';
import tank from '../public/arcade/games/tank-duel.js';
import tap from '../public/arcade/games/quick-tap.js';
import battleship from '../public/arcade/games/battleship.js';
import memory from '../public/arcade/games/memory-pairs.js';
import drawing from '../public/arcade/games/draw-and-guess.js';

function simulate(game, state, until, stop = () => state.result !== null) {
  for (let clock = 16; clock <= until && !stop(); clock += 16) game.step(state, .016, { clock, latency: 0 });
}

test('Pong, hockey and tank win on their fifth point', () => {
  for (const [game, projectile, serveKey] of [[pong, 'ball', 'serveAt'], [hockey, 'puck', 'serve']]) {
    const s = game.create({ first: 0 }); s[serveKey] = 0; s.score[0] = 4;
    Object.assign(s[projectile], { x: 160, y: 12, vx: 0, vy: -190 });
    simulate(game, s, 500);
    assert.deepEqual(s.score, [5, 0]); assert.equal(s.result, 0);
  }
  const s = tank.create(); s.cars[0].x = s.cars[1].x = 25; s.score[0] = 4;
  assert.equal(tank.act(s, 0, { kind: 'fire' }, { clock: 0 }), true);
  simulate(tank, s, 1100);
  assert.deepEqual(s.score, [5, 0]); assert.equal(s.result, 0);
});

test('Archers scores a direct hit and a third hit wins', () => {
  const s = archers.create({ first: 0 }); s.wind = 0; s.score[0] = 2;
  assert.equal(archers.act(s, 1, { kind: 'fire', angle: 35, power: 53 }, { clock: 0 }), false);
  assert.equal(archers.act(s, 0, { kind: 'fire', angle: 35, power: 53 }, { clock: 0 }), true);
  simulate(archers, s, 4400);
  assert.deepEqual(s.score, [3, 0]); assert.equal(s.result, 0);
});

test('Quick Tap normalizes measured reaction and does not favor first packet arrival', () => {
  const s = tap.create(); s.go = 1000;
  tap.act(s, 0, { kind: 'tap', round: 1, ms: 177 }, { clock: 1177, latency: 182 });
  tap.act(s, 1, { kind: 'tap', round: 1, ms: 135 }, { clock: 1226, latency: 182 });
  assert.deepEqual(s.score, [0, 1]); assert.equal(s.review, 1);
});

test('Private views omit the other fleet, facedown glyphs, and secret prompts', () => {
  const fleet = battleship.create({ first: 0 });
  battleship.act(fleet, 0, { kind: 'place', i: 0, vertical: false });
  assert.deepEqual(battleship.view(fleet, 1).fleet, []);
  assert.equal(battleship.view(fleet, 1).fleets, undefined);
  const puzzle = memory.create({ first: 0 });
  assert.ok(memory.view(puzzle, 1).tiles.every((symbol) => symbol === null));
  assert.equal(memory.view(puzzle, 1).deck, undefined);
  const sketch = drawing.create({ first: 1 });
  assert.equal(drawing.view(sketch, 0).word, null);
  assert.equal(drawing.view(sketch, 0).order, undefined);
  assert.equal(drawing.view(sketch, 1).word, sketch.order[0]);
  drawing.step(sketch, .016, { clock: 45000 });
  assert.equal(drawing.view(sketch, 0).word, sketch.order[0]);
});