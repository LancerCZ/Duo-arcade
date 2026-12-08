import { clamp } from '../ui.js';

export const gem = (name) => {
  const paths = {
    x: '<path d="m6 6 12 12M6 18 18 6"/>', o: '<circle cx="12" cy="12" r="7"/>', dot: '<circle cx="12" cy="12" r="2.1" fill="currentColor"/>',
    star: '<path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1 6.2-5.5-2.9-5.5 2.9 1-6.2L3 9.6l6.2-.9z"/>',
    bolt: '<path d="m13 3-9 11h7l-1 7 10-12h-7z"/>', heart: '<path d="M12 20 4 12a4.7 4.7 0 0 1 8-5 4.7 4.7 0 0 1 8 5z"/>',
    diamond: '<path d="m12 3 9 9-9 9-9-9z"/>', moon: '<path d="M17 17A8 8 0 0 1 8 7a8 8 0 1 0 9 10z"/>',
    flower: '<path d="M12 8C7 0 2 9 8 12c-6 3 0 11 4 4 4 7 10-1 4-4 6-3 1-12-4-4Z"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 1v3m0 16v3M1 12h3m16 0h3M4 4l2 2m12 12 2 2m0-16-2 2M6 18l-2 2"/>',
    flag: '<path d="M5 21V4c6-3 8 3 14 0v11c-6 3-8-3-14 0"/>', ring: '<circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2"/>',
    unknown: '<path d="M9 9a3 3 0 1 1 4 3c-.7.4-1 1-1 2m0 3h.01"/>',
  };
  return `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.45" stroke-linecap="round" stroke-linejoin="round">${paths[name] || paths.unknown}</svg>`;
};

export const turnText = (api, role) => role === api.role ? 'Your turn' : `${api.player(role).name}'s turn`;
export const resultText = (winner, api) => winner === -1 ? 'Match drawn' : winner === api.role ? 'Victory!' : `${api.player(winner).name} wins`;
export const otherRole = (role) => 1 - role;
export const orient = (n, max, role) => role === 1 ? max - n : n;
export const moveToward = (from, to, max) => from + clamp(to - from, -max, max);

export function makeCanvas(board, w, h, label, className = '') {
  const canvas = document.createElement('canvas');
  canvas.className = `arena-canvas ${className}`; canvas.width = w; canvas.height = h;
  canvas.tabIndex = 0; canvas.setAttribute('aria-label', label); canvas.textContent = label;
  board.append(canvas);
  return { canvas, ctx: canvas.getContext('2d') };
}

export function locationIn(canvas, event) {
  const box = canvas.getBoundingClientRect();
  return { x: clamp((event.clientX - box.left - canvas.clientLeft) / Math.max(1, canvas.clientWidth), 0, 1), y: clamp((event.clientY - box.top - canvas.clientTop) / Math.max(1, canvas.clientHeight), 0, 1) };
}

export function track(canvas, callback) {
  let active = null;
  canvas.addEventListener('pointerdown', (event) => {
    if (active !== null || event.button !== 0) return;
    event.preventDefault(); active = event.pointerId; canvas.setPointerCapture(active);
    callback(locationIn(canvas, event), true);
  });
  canvas.addEventListener('pointermove', (event) => { if (active === event.pointerId) callback(locationIn(canvas, event), false); });
  for (const event of ['pointercancel', 'lostpointercapture', 'pointerup']) canvas.addEventListener(event, (e) => { if (active === e.pointerId) active = null; });
}

export function keyboardOK(board, event) {
  return !board.closest('[hidden]') && !document.querySelector('dialog[open]') && !event.target?.closest?.('input,textarea,select,[contenteditable="true"]');
}

export function grid(ctx, width, height, color = '#252039', background = '#151121', size = 20) {
  ctx.fillStyle = background; ctx.fillRect(0, 0, width, height);
  ctx.strokeStyle = color; ctx.lineWidth = 1; ctx.beginPath();
  for (let x = size; x < width; x += size) { ctx.moveTo(x + .5, 0); ctx.lineTo(x + .5, height); }
  for (let y = size; y < height; y += size) { ctx.moveTo(0, y + .5); ctx.lineTo(width, y + .5); }
  ctx.stroke();
}

export function circle(ctx, x, y, radius, fill, border) {
  ctx.beginPath(); ctx.arc(x, y, radius, 0, Math.PI * 2);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (border) { ctx.strokeStyle = border; ctx.stroke(); }
}

export function shuffle(list) {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}