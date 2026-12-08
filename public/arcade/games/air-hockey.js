import { clamp } from '../ui.js';
import { circle, grid, keyboardOK, makeCanvas, orient, resultText, track } from './common.js';

const W = 320, H = 400, mid = H / 2, puckRadius = 9, malletRadius = 19, leftPost = 99, rightPost = W - leftPost;
const startingMallets = () => [{ x: W / 2, y: H - 58 }, { x: W / 2, y: 58 }];
const serve = (s, clock, toward) => {
  s.puck = { x: W / 2, y: mid, vx: (Math.random() - .5) * 108, vy: toward === 0 ? 108 : -108 };
  s.serve = clock; s.stuck = null; s.last = clock;
};
const allowedY = (role, y) => role === 0 ? clamp(y, mid + malletRadius + 3, H - malletRadius) : clamp(y, malletRadius, mid - malletRadius - 3);

export default {
  timed: true, buffered: true, rate: 49,
  create({ first }) {
    const s = { mallets: startingMallets(), target: startingMallets(), score: [0, 0], result: null };
    serve(s, 740, first); return s;
  },
  act(s, role, action) {
    if (action.kind !== 'move' || !Number.isFinite(action.x) || !Number.isFinite(action.y)) return false;
    s.target[role] = { x: clamp(action.x * W, malletRadius, W - malletRadius), y: allowedY(role, action.y * H) };
    return true;
  },
  resetControls(s) { s.target = s.mallets.map((point) => ({ ...point })); },
  step(s, dt, { clock }) {
    if (dt <= 0) return;
    const velocity = s.mallets.map((point, i) => {
      const aim = s.target[i], dx = aim.x - point.x, dy = aim.y - point.y;
      const scale = Math.min(1, dt * 650 / Math.max(.001, Math.hypot(dx, dy)));
      point.x += dx * scale; point.y += dy * scale;
      return { x: dx * scale / dt, y: dy * scale / dt };
    });
    s.last = clock;
    if (clock < s.serve) return;
    const p = s.puck, drag = .72 ** dt;
    p.vx *= drag; p.vy *= drag; p.x += p.vx * dt; p.y += p.vy * dt;

    for (const [i, pad] of s.mallets.entries()) {
      const dx = p.x - pad.x, dy = p.y - pad.y, d = Math.hypot(dx, dy);
      if (d >= puckRadius + malletRadius) continue;
      const nx = d > .005 ? dx / d : 0, ny = d > .005 ? dy / d : i === 0 ? -1 : 1;
      p.x = pad.x + nx * (puckRadius + malletRadius + .75);
      p.y = pad.y + ny * (puckRadius + malletRadius + .75);
      const relative = (p.vx - velocity[i].x) * nx + (p.vy - velocity[i].y) * ny;
      const impulse = relative < 0 ? Math.max(92, -1.64 * relative) : 11;
      p.vx += nx * impulse; p.vy += ny * impulse;
      const cap = Math.min(1, 505 / Math.max(1, Math.hypot(p.vx, p.vy)));
      p.vx *= cap; p.vy *= cap;
    }
    if (p.x <= puckRadius || p.x >= W - puckRadius) {
      p.vx = (p.x < W / 2 ? 1 : -1) * Math.abs(p.vx) * .94; p.x = clamp(p.x, puckRadius, W - puckRadius);
    }
    const hasGoal = p.x >= leftPost + puckRadius && p.x <= rightPost - puckRadius;
    if (!hasGoal && (p.y <= puckRadius || p.y >= H - puckRadius)) {
      p.vy = (p.y < mid ? 1 : -1) * Math.abs(p.vy) * .94; p.y = clamp(p.y, puckRadius, H - puckRadius);
    }
    if (hasGoal && (p.y < -puckRadius || p.y > H + puckRadius)) {
      const who = p.y < 0 ? 0 : 1;
      if (++s.score[who] === 5) s.result = who;
      else serve(s, clock + 880, 1 - who);
      return 'instant';
    }
    if (Math.hypot(p.vx, p.vy) < 32) {
      s.stuck ??= clock;
      if (clock - s.stuck > 650) { p.vx += p.x > W / 2 ? -74 : 74; p.vy += p.y > mid ? -59 : 59; s.stuck = null; }
    } else s.stuck = null;
  },
  mount(board, controls, api) {
    const { canvas, ctx } = makeCanvas(board, W, H, 'Air hockey rink. Drag your mallet around your half, or use the arrow keys.');
    controls.innerHTML = '<p class="control-hint">Drag your mallet on the bottom half. First to 5.</p>';
    const local = api.role;
    let last;
    const move = ({ x, y }, first) => api.send({ kind: 'move', x: orient(x, 1, local), y: orient(y, 1, local), first });
    track(canvas, move);
    const keys = new AbortController();
    window.addEventListener('keydown', (event) => {
      if (!last?.playable || !keyboardOK(board, event)) return;
      const delta = { ArrowUp: [0, -.06], ArrowDown: [0, .06], ArrowLeft: [-.077, 0], ArrowRight: [.077, 0] }[event.key];
      if (!delta) return;
      event.preventDefault();
      const point = last.state.target[local]; move({ x: orient(point.x / W, 1, local) + delta[0], y: orient(point.y / H, 1, local) + delta[1] }, true);
    }, { signal: keys.signal });
    return {
      dispose() { keys.abort(); },
      update(view) {
        last = view;
        const s = view.state;
        api.status(view.winner !== null ? resultText(view.winner, api) : view.clock < s.serve ? 'Puck drop coming up' : 'Protect your goal', view.playable);
        grid(ctx, W, H, '#213042', '#101e27', 20);
        ctx.strokeStyle = '#416b73'; ctx.lineWidth = 1.5;
        ctx.strokeRect(13.5, 12.5, W - 27, H - 25);
        ctx.beginPath(); ctx.moveTo(14, mid); ctx.lineTo(W - 14, mid); ctx.stroke();
        circle(ctx, W / 2, mid, 43, null, '#487882'); circle(ctx, W / 2, mid, 4, '#487882');
        for (let i = 0; i < 2; i++) {
          const edge = i === local ? H : 0, c = api.color(i);
          ctx.fillStyle = `${c}42`; ctx.fillRect(leftPost, edge === H ? H - 18 : 0, rightPost - leftPost, 18);
          ctx.strokeStyle = c; ctx.strokeRect(leftPost, edge === H ? H - 18 : 1, rightPost - leftPost, 17);
          const x = orient(s.mallets[i].x, W, local), y = orient(s.mallets[i].y, H, local);
          ctx.shadowColor = c; ctx.shadowBlur = 10; circle(ctx, x, y, malletRadius, c); ctx.shadowBlur = 0;
          circle(ctx, x, y, malletRadius - 5, '#15223380'); circle(ctx, x, y - 1, 7, c); circle(ctx, x + 2, y - 3, 2, '#fff9');
        }
        const lead = view.playable && view.clock > s.serve ? clamp((view.clock - s.last) / 1000, 0, .044) : 0;
        const p = s.puck, px = orient(p.x + p.vx * lead, W, local), py = orient(p.y + p.vy * lead, H, local);
        circle(ctx, px, py + 2, puckRadius + 1, '#426668'); circle(ctx, px, py, puckRadius, '#effcff');
        canvas.dataset.mallet = `${Math.round(orient(s.mallets[local].x, W, local))},${Math.round(orient(s.mallets[local].y, H, local))}`;
        canvas.dataset.puck = `${Math.round(px)},${Math.round(py)}`;
      },
    };
  },
};