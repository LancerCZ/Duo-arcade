import { clamp } from '../ui.js';
import { grid, makeCanvas, resultText, turnText } from './common.js';

const W = 480, H = 300, ground = 251, xOf = [39, W - 39], gravity = 270;
const signFor = (role) => role === 0 ? 1 : -1;
const getWind = () => Math.floor(Math.random() * 39) - 19;
function arrowFrom(role, angle, power) {
  const direction = signFor(role), radians = angle * Math.PI / 180, speed = 122 + power * 4;
  return { x: xOf[role] + direction * 15, y: ground - 28, vx: direction * speed * Math.cos(radians), vy: -speed * Math.sin(radians), role };
}

export default {
  timed: true, rate: 54,
  create({ first }) { return { turn: first, wind: getWind(), score: [0, 0], shot: null, trace: [], rest: 0, lastHit: false, result: null }; },
  act(s, role, a, { clock }) {
    if (role !== s.turn || a.kind !== 'fire' || s.shot || s.rest > clock || !Number.isFinite(a.angle) || !Number.isFinite(a.power)) return false;
    s.shot = arrowFrom(role, clamp(a.angle, 12, 78), clamp(a.power, 24, 100)); s.shot.start = clock;
    s.trace = []; s.lastHit = false;
    return true;
  },
  step(s, dt, { clock }) {
    if (s.rest && clock >= s.rest) { s.rest = 0; s.turn = 1 - s.turn; s.wind = getWind(); s.trace = []; return 'instant'; }
    if (!s.shot) return;
    const a = s.shot, former = a.x, enemy = xOf[1 - a.role];
    a.vy += gravity * dt; a.vx += s.wind * dt; a.x += a.vx * dt; a.y += a.vy * dt;
    if (!s.trace.length || clock - s.trace[s.trace.length - 1][2] > 43) { s.trace.push([a.x, a.y, clock]); if (s.trace.length > 32) s.trace.shift(); }
    const crossing = Math.max(a.x, former) >= enemy - 12 && Math.min(a.x, former) <= enemy + 12;
    const hit = crossing && a.y >= ground - 44 && a.y < ground;
    if (hit || a.y > ground - (a.x > 195 && a.x < 285 ? 12 : 0) || a.x < -35 || a.x > W + 35 || clock - a.start > 6700) {
      if (hit && ++s.score[a.role] === 3) s.result = a.role;
      s.shot = null; s.rest = clock + 660; s.lastHit = hit;
      return 'instant';
    }
  },
  mount(board, controls, api) {
    const { ctx, canvas } = makeCanvas(board, W, H, 'Archery range. Set your angle and power using the controls below.', 'archer-canvas');
    controls.innerHTML = `<div class="aim-controls"><label>Angle <output data-angle-label>35&deg;</output><input data-angle type="range" min="12" max="78" value="35" aria-label="Angle"></label><label>Power <output data-power-label>57%</output><input data-power type="range" min="24" max="100" value="57" aria-label="Power"></label><button class="btn btn-primary" data-fire>Fire arrow</button></div>`;
    const angle = controls.querySelector('[data-angle]'), power = controls.querySelector('[data-power]'), fire = controls.querySelector('[data-fire]');
    angle.addEventListener('input', () => { controls.querySelector('[data-angle-label]').textContent = `${angle.value}\u00b0`; });
    power.addEventListener('input', () => { controls.querySelector('[data-power-label]').textContent = `${power.value}%`; });
    fire.addEventListener('click', () => api.send({ kind: 'fire', angle: Number(angle.value), power: Number(power.value) }));
    return { update(view) {
      const { state: s, playable } = view, aiming = playable && s.turn === api.role && !s.shot && !s.rest;
      angle.disabled = power.disabled = fire.disabled = !aiming;
      api.status(view.winner !== null ? resultText(view.winner, api) : s.shot ? 'Arrow in flight' : s.rest ? (s.lastHit ? 'Direct hit!' : 'Missed') : `${turnText(api, s.turn)} / Wind ${s.wind === 0 ? 'calm' : `${Math.abs(s.wind)} ${s.wind > 0 ? 'right' : 'left'}`}`, aiming);
      canvas.dataset.arrowActive = String(Boolean(s.shot));
      grid(ctx, W, H, '#28213d', '#191329', 24);
      ctx.fillStyle = '#252042'; ctx.beginPath(); ctx.moveTo(0, 244); ctx.lineTo(117, 162); ctx.lineTo(195, 226); ctx.lineTo(286, 155); ctx.lineTo(452, 226); ctx.lineTo(480, 211); ctx.lineTo(480, 300); ctx.lineTo(0, 300); ctx.fill();
      ctx.fillStyle = '#34254d'; ctx.fillRect(0, ground, W, H - ground); ctx.fillRect(195, ground - 12, 90, 14);
      ctx.fillStyle = '#574175'; ctx.fillRect(0, ground, W, 3); ctx.fillRect(195, ground - 12, 90, 3);
      for (let i = 0; i < 2; i++) {
        const x = xOf[i], c = api.color(i);
        ctx.fillStyle = c; ctx.fillRect(x - 7, ground - 42, 14, 13); ctx.fillRect(x - 9, ground - 27, 18, 17);
        ctx.fillRect(x - 8, ground - 11, 5, 11); ctx.fillRect(x + 3, ground - 11, 5, 11);
        ctx.fillStyle = '#20132f'; ctx.fillRect(x + signFor(i) * 3 - 1, ground - 38, 3, 3);
        ctx.beginPath(); ctx.strokeStyle = '#fdcf9a'; ctx.lineWidth = 2;
        const a = x + signFor(i) * 13;
        ctx.ellipse(a, ground - 28, 8, 13, 0, i ? Math.PI / 2 : -Math.PI / 2, i ? Math.PI * 1.5 : Math.PI / 2); ctx.stroke();
      }
      if (aiming) {
        const a = arrowFrom(api.role, Number(angle.value), Number(power.value));
        ctx.fillStyle = '#f6d5a561';
        for (let t = .08; t <= .28; t += .055) ctx.fillRect(a.x + a.vx * t, a.y + a.vy * t + .5 * gravity * t * t, 3, 3);
      }
      for (const [x, y] of s.trace) { ctx.fillStyle = '#c58ce079'; ctx.fillRect(x, y, 2, 2); }
      if (s.shot) {
        const a = s.shot, mag = Math.hypot(a.vx, a.vy) || 1;
        ctx.strokeStyle = '#ffe1aa'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(a.x - 18 * a.vx / mag, a.y - 18 * a.vy / mag); ctx.lineTo(a.x, a.y); ctx.stroke();
      }
    } };
  },
};