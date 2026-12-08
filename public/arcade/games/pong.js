import { clamp } from '../ui.js';
import { grid, keyboardOK, makeCanvas, moveToward, orient, resultText, track } from './common.js';

const W = 320, H = 400, paddles = [366, 34], half = 36, ballSize = 6;
function serve(s, time, toward) {
  s.ball = { x: W / 2, y: H / 2, vx: ((Math.random() < .5 ? -1 : 1) * (65 + Math.random() * 50)), vy: toward === 0 ? 176 : -176 };
  s.serveAt = time; s.last = time - 900;
}

export default {
  timed: true, buffered: true, rate: 50,
  create({ first }) {
    const s = { pad: [W / 2, W / 2], target: [W / 2, W / 2], score: [0, 0], result: null };
    serve(s, 620, first); return s;
  },
  act(s, player, action) {
    if (action.kind !== 'move' || !Number.isFinite(action.x)) return false;
    s.target[player] = clamp(action.x * W, half + 3, W - half - 3); return true;
  },
  resetControls(s) { s.target = [...s.pad]; },
  step(s, dt, { clock }) {
    s.pad.forEach((n, i) => { s.pad[i] = moveToward(n, s.target[i], 725 * dt); });
    s.last = clock;
    if (clock < s.serveAt) return;
    const b = s.ball, py = b.y;
    b.x += b.vx * dt; b.y += b.vy * dt;
    if (b.x <= ballSize) { b.x = ballSize; b.vx = Math.abs(b.vx); }
    if (b.x >= W - ballSize) { b.x = W - ballSize; b.vx = -Math.abs(b.vx); }
    const i = b.vy > 0 ? 0 : 1, sign = i === 0 ? 1 : -1, line = paddles[i] - sign * 10;
    if ((py - line) * sign <= 0 && (b.y - line) * sign >= 0 && Math.abs(b.x - s.pad[i]) < half + ballSize) {
      b.y = line; b.vy = -sign * Math.min(392, Math.abs(b.vy) + 16);
      b.vx = clamp((b.x - s.pad[i]) / half, -1, 1) * 255;
      if (Math.abs(b.vx) < 21) b.vx = 21 * (b.vx >= 0 ? 1 : -1);
    }
    if (b.y < -12 || b.y > H + 12) {
      const winner = b.y < 0 ? 0 : 1;
      if (++s.score[winner] === 5) s.result = winner;
      else serve(s, clock + 850, 1 - winner);
      return 'instant';
    }
  },
  mount(board, controls, api) {
    const { canvas, ctx } = makeCanvas(board, W, H, 'Pong court. Drag left or right to move your paddle, or use the arrow keys.');
    controls.innerHTML = '<p class="control-hint">Drag left and right. Your paddle is at the bottom.</p>';
    let last;
    const move = (x, first = false) => api.send({ kind: 'move', x: orient(clamp(x, 0, 1), 1, api.role), first });
    track(canvas, ({ x }, first) => move(x, first));
    const keys = new AbortController();
    window.addEventListener('keydown', (event) => {
      if (!last?.playable || !keyboardOK(board, event) || !['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
      event.preventDefault();
      const visual = orient(last.state.target[api.role] / W, 1, api.role);
      move(visual + (event.key === 'ArrowLeft' ? -.084 : .084), true);
    }, { signal: keys.signal });
    return {
      dispose() { keys.abort(); },
      update(view) {
        last = view;
        const s = view.state, role = api.role, ball = s.ball;
        api.status(view.winner !== null ? resultText(view.winner, api) : view.clock < s.serveAt ? 'Getting the ball ready' : 'First to 5', view.playable);
        grid(ctx, W, H);
        ctx.strokeStyle = '#66498b'; ctx.lineWidth = 1;
        ctx.strokeRect(12.5, 19.5, W - 25, H - 40);
        ctx.setLineDash([6, 6]); ctx.beginPath(); ctx.moveTo(13, H / 2 + .5); ctx.lineTo(W - 13, H / 2 + .5); ctx.stroke(); ctx.setLineDash([]);
        for (let i = 0; i < 2; i++) {
          const x = orient(s.pad[i], W, role), y = orient(paddles[i], H, role), color = api.color(i);
          ctx.shadowColor = color; ctx.shadowBlur = 12; ctx.fillStyle = color;
          ctx.fillRect(x - half, y - 5, half * 2, 10); ctx.shadowBlur = 0;
          ctx.fillStyle = '#ffffff65'; ctx.fillRect(x - half, y - 5, half * 2, 2);
        }
        const lead = view.playable && view.clock >= s.serveAt ? clamp((view.clock - s.last) / 1000, 0, .052) : 0;
        const x = orient(clamp(ball.x + lead * ball.vx, 4, W - 4), W, role), y = orient(ball.y + lead * ball.vy, H, role);
        ctx.shadowColor = '#dabdff'; ctx.shadowBlur = 11; ctx.fillStyle = '#f5eaff'; ctx.fillRect(x - ballSize, y - ballSize, 2 * ballSize, 2 * ballSize); ctx.shadowBlur = 0;
        canvas.dataset.paddleX = Math.round(orient(s.pad[api.role], W, role));
      },
    };
  },
};