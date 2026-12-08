import { clamp, icon, int } from '../ui.js';
import { circle, grid, keyboardOK, locationIn, makeCanvas, orient, resultText } from './common.js';

const W = 320, H = 400, body = 13, bullet = 4;
const walls = [[80, 108, 160, 16], [80, 276, 160, 16], [50, 171, 16, 66], [254, 163, 16, 66], [150, 188, 20, 24]];
const directions = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
const keyMap = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', w: 'up', a: 'left', s: 'down', d: 'right' };
const spawn = () => [{ x: 154, y: 350, angle: -Math.PI / 2, time: 0 }, { x: 166, y: 50, angle: Math.PI / 2, time: 0 }];
const neutral = () => [{ x: 0, y: 0, until: 0 }, { x: 0, y: 0, until: 0 }];
function solid(x, y, r) {
  return x < r + 4 || x > W - r - 4 || y < r + 4 || y > H - r - 4 || walls.some(([l, t, w, h]) => x > l - r && x < l + w + r && y > t - r && y < t + h + r);
}

export default {
  timed: true, buffered: true, rate: 52,
  create() { return { cars: spawn(), drive: neutral(), bolts: [], score: [0, 0], restart: 0, strike: null, result: null }; },
  resetControls(s) { s.drive = neutral(); },
  act(s, role, action, { clock }) {
    if (clock < s.restart) return false;
    const tank = s.cars[role];
    if (action.kind === 'steer' && int(action.x, -1, 1) && int(action.y, -1, 1)) {
      s.drive[role] = { x: action.x, y: action.y, until: clock + 470 }; return true;
    }
    if (action.kind !== 'fire' || clock < tank.time) return false;
    if (Number.isFinite(action.x) && Number.isFinite(action.y)) tank.angle = Math.atan2(clamp(action.y, 0, 1) * H - tank.y, clamp(action.x, 0, 1) * W - tank.x);
    const dx = Math.cos(tank.angle), dy = Math.sin(tank.angle), x = tank.x + dx * 13, y = tank.y + dy * 13;
    if (solid(x, y, bullet)) return false;
    tank.time = clock + 545;
    s.bolts.push({ x, y, vx: dx * 300, vy: dy * 300, born: clock, bounced: 0, owner: role });
    return true;
  },
  step(s, dt, { clock }) {
    if (clock < s.restart) return;
    if (s.strike) { s.strike = null; s.cars = spawn(); s.drive = neutral(); }
    for (let i = 0; i < 2; i++) {
      const car = s.cars[i], control = s.drive[i], enemy = s.cars[1 - i];
      const safe = (x, y) => !solid(x, y, body) && Math.hypot(x - enemy.x, y - enemy.y) > body * 2;
      if (clock < control.until && (control.x || control.y)) {
        const speed = 142 * dt / Math.hypot(control.x, control.y);
        const x = car.x + control.x * speed, y = car.y + control.y * speed;
        if (safe(x, car.y)) car.x = x;
        if (safe(car.x, y)) car.y = y;
        car.angle = Math.atan2(control.y, control.x);
      }
    }
    for (let i = s.bolts.length - 1; i >= 0; i--) {
      const shot = s.bolts[i], enemy = s.cars[1 - shot.owner];
      if (clock - shot.born > 2900) { s.bolts.splice(i, 1); continue; }
      const cx = shot.x + shot.vx * dt, cy = shot.y + shot.vy * dt;
      const bx = solid(cx, shot.y, bullet), by = solid(shot.x, cy, bullet);
      if (bx || by || solid(cx, cy, bullet)) {
        if (shot.bounced++) { s.bolts.splice(i, 1); continue; }
        if (bx || (!bx && !by)) shot.vx *= -1; else shot.x = cx;
        if (by || (!bx && !by)) shot.vy *= -1; else shot.y = cy;
      } else { shot.x = cx; shot.y = cy; }
      if (Math.hypot(shot.x - enemy.x, shot.y - enemy.y) < body + bullet) {
        s.strike = { x: enemy.x, y: enemy.y, owner: shot.owner }; s.restart = clock + 900; s.bolts = []; s.drive = neutral();
        if (++s.score[shot.owner] === 5) s.result = shot.owner;
        return 'instant';
      }
    }
  },
  mount(board, controls, api) {
    const { canvas, ctx } = makeCanvas(board, W, H, 'Tank duel arena. Tap a spot to aim and fire at it.');
    controls.innerHTML = `<div class="duel-controls"><div class="drive-pad" role="group" aria-label="Drive tank">${Object.keys(directions).map((dir) => `<button class="btn btn-outline" data-drive="${dir}" aria-label="Drive ${dir}" aria-pressed="false">${icon('arrow', 16)}</button>`).join('')}</div><button class="btn btn-primary" data-fire>${icon('bolt', 17)} Fire</button></div><p class="control-hint">Hold the arrows to drive. Tap the arena to aim and fire.</p>`;
    const local = api.role, sign = local ? -1 : 1;
    const buttons = [...controls.querySelectorAll('[data-drive]')], fire = controls.querySelector('[data-fire]');
    const pressed = new Map();
    let last;
    const steer = () => {
      if (!last?.playable) return;
      const dir = [0, 0];
      for (const key of new Set(pressed.values())) {
        const [x, y] = directions[key]; dir[0] += x; dir[1] += y;
      }
      api.send({ kind: 'steer', x: dir[0] * sign, y: dir[1] * sign });
    };
    function press(key, dir) { pressed.set(key, dir); steer(); }
    function lift(key) { if (pressed.delete(key)) steer(); }
    for (const button of buttons) {
      button.addEventListener('pointerdown', (e) => {
        if (e.button !== 0) return;
        e.preventDefault(); button.setPointerCapture(e.pointerId); press(e.pointerId, button.dataset.drive);
      });
      for (const kind of ['pointerup', 'pointercancel', 'lostpointercapture']) button.addEventListener(kind, (e) => lift(e.pointerId));
      button.addEventListener('keydown', (e) => { if ([' ', 'Enter'].includes(e.key)) { e.preventDefault(); if (!e.repeat) press(e.key, button.dataset.drive); } });
      button.addEventListener('keyup', (e) => { if ([' ', 'Enter'].includes(e.key)) { e.preventDefault(); lift(e.key); } });
      button.addEventListener('blur', () => { lift(' '); lift('Enter'); });
    }
    const abort = new AbortController(), options = { signal: abort.signal };
    const repeat = setInterval(() => { if (pressed.size && !board.closest('[hidden]')) steer(); }, 138);
    window.addEventListener('keydown', (e) => {
      if (!keyboardOK(board, e) || !last?.playable) return;
      if (keyMap[e.key] && !e.repeat) { e.preventDefault(); press(e.key, keyMap[e.key]); }
      if (e.code === 'Space' && !e.repeat && !e.target.closest('button,a')) { e.preventDefault(); api.send({ kind: 'fire' }); }
    }, options);
    window.addEventListener('keyup', (e) => { if (keyMap[e.key]) lift(e.key); }, options);
    window.addEventListener('blur', () => { pressed.clear(); steer(); }, options);
    fire.addEventListener('click', () => api.send({ kind: 'fire' }));
    canvas.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      const { x, y } = locationIn(canvas, e);
      api.send({ kind: 'fire', x: orient(x, 1, local), y: orient(y, 1, local) });
    });

    return {
      dispose() { clearInterval(repeat); abort.abort(); },
      update(view) {
        last = view;
        const s = view.state, enabled = view.playable && view.clock >= s.restart;
        if (!enabled) pressed.clear();
        buttons.forEach((button) => {
          button.disabled = !enabled;
          const held = [...pressed.values()].includes(button.dataset.drive);
          if (button.getAttribute('aria-pressed') !== String(held)) button.setAttribute('aria-pressed', String(held));
        });
        fire.disabled = !enabled || view.clock < s.cars[local].time;
        api.status(view.winner !== null ? resultText(view.winner, api) : !enabled && s.strike ? 'Direct hit! Resetting the arena' : 'First to 5 hits', enabled);
        grid(ctx, W, H, '#29313e', '#172128', 18);
        ctx.strokeStyle = '#455366'; ctx.lineWidth = 2; ctx.strokeRect(4, 4, W - 8, H - 8);
        walls.forEach(([x, y, w, h]) => {
          const px = local ? W - x - w : x, py = local ? H - y - h : y;
          ctx.fillStyle = '#3f504d'; ctx.fillRect(px, py, w, h);
          ctx.fillStyle = '#6b7c6e'; ctx.fillRect(px, py, w, 3); ctx.fillRect(px, py, 3, h);
        });
        for (const [i, tank] of s.cars.entries()) {
          const c = api.color(i);
          ctx.save(); ctx.translate(orient(tank.x, W, local), orient(tank.y, H, local)); ctx.rotate(tank.angle + (local ? Math.PI : 0));
          ctx.fillStyle = '#0a121a'; ctx.fillRect(-13, -13, 24, 7); ctx.fillRect(-13, 6, 24, 7);
          ctx.fillStyle = c; ctx.fillRect(-10, -8, 19, 16); ctx.fillRect(0, -2.5, 15, 5);
          ctx.fillStyle = '#182230'; ctx.fillRect(-4, -5, 9, 10);
          ctx.fillStyle = '#ffffff8e'; ctx.fillRect(-8, -7, 13, 2); ctx.fillRect(7, -2, 8, 1.5);
          ctx.restore();
        }
        for (const shot of s.bolts) circle(ctx, orient(shot.x, W, local), orient(shot.y, H, local), bullet, api.color(shot.owner));
        if (s.strike) {
          const age = clamp((s.restart - view.clock) / 900, 0, 1);
          ctx.globalAlpha = age; circle(ctx, orient(s.strike.x, W, local), orient(s.strike.y, H, local), 12 + 35 * (1 - age), null, '#fff1a2'); ctx.globalAlpha = 1;
        }
        canvas.dataset.tank = `${Math.round(orient(s.cars[local].x, W, local))},${Math.round(orient(s.cars[local].y, H, local))}`;
        canvas.dataset.shots = s.bolts.length;
      },
    };
  },
};