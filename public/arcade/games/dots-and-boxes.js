import { int } from '../ui.js';
import { gem, resultText, turnText } from './common.js';

const N = 4, side = N - 1, edgeCount = N * side;
const blank = (n) => Array(n).fill(-1);
const h = (x, y) => y * side + x;
const v = (x, y) => y * N + x;

export default {
  create({ first }) { return { h: blank(edgeCount), v: blank(edgeCount), boxes: blank(side * side), turn: first, score: [0, 0], result: null }; },
  act(s, player, a) {
    if (a.kind !== 'edge' || player !== s.turn || !['h', 'v'].includes(a.axis) || !int(a.i, 0, edgeCount - 1) || s[a.axis][a.i] !== -1 || s.result !== null) return false;
    s[a.axis][a.i] = player;
    let captures = 0;
    for (let y = 0; y < side; y++) for (let x = 0; x < side; x++) {
      const i = y * side + x;
      if (s.boxes[i] === -1 && [s.h[h(x, y)], s.h[h(x, y + 1)], s.v[v(x, y)], s.v[v(x + 1, y)]].every((edge) => edge !== -1)) { s.boxes[i] = player; captures++; }
    }
    s.score[player] += captures;
    if (!s.boxes.includes(-1)) s.result = s.score[0] === s.score[1] ? -1 : s.score[0] > s.score[1] ? 0 : 1;
    else if (!captures) s.turn = 1 - s.turn;
    return true;
  },
  mount(board, controls, api) {
    const square = (row, col) => `style="grid-row:${row};grid-column:${col}"`;
    const edge = (axis, i, row, col, label) => `<button class="dot-edge ${axis}" ${square(row, col)} data-edge="${axis}-${i}" data-axis="${axis}" data-i="${i}" aria-label="${label}"></button>`;
    let markup = '';
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      markup += `<span class="board-dot" ${square(y * 2 + 1, x * 2 + 1)} aria-hidden="true"></span>`;
      if (x < side) markup += edge('h', h(x, y), y * 2 + 1, x * 2 + 2, `Horizontal edge, row ${y + 1}, column ${x + 1}`);
      if (y < side) markup += edge('v', v(x, y), y * 2 + 2, x * 2 + 1, `Vertical edge, row ${y + 1}, column ${x + 1}`);
      if (x < side && y < side) markup += `<span class="dot-box" ${square(y * 2 + 2, x * 2 + 2)} data-box="${y * side + x}"></span>`;
    }
    board.innerHTML = `<div class="dots-board" role="group" aria-label="Dots and Boxes grid">${markup}</div>`;
    controls.innerHTML = '<p class="control-hint">Tap between two dots. Close a box to go again.</p>';
    const boxes = [...board.querySelectorAll('[data-box]')], edges = [...board.querySelectorAll('[data-edge]')];
    edges.forEach((button) => button.addEventListener('click', () => api.send({ kind: 'edge', axis: button.dataset.axis, i: Number(button.dataset.i) })));
    let last;
    return { update(view) {
      const { state: s, playable } = view;
      const canMove = playable && s.turn === api.role;
      api.status(view.winner === null ? turnText(api, s.turn) : resultText(view.winner, api), canMove);
      const key = `${s.h}:${s.v}:${s.boxes}:${canMove}`;
      if (key === last) return; last = key;
      edges.forEach((button) => {
        const { axis, i } = button.dataset, owner = s[axis][Number(i)];
        button.className = `dot-edge ${axis}${owner >= 0 ? ` p${owner}` : ''}`;
        button.disabled = !canMove || owner >= 0;
      });
      boxes.forEach((box, i) => {
        const owner = s.boxes[i];
        if (box.dataset.owner === String(owner)) return;
        box.dataset.owner = owner;
        box.className = `dot-box${owner >= 0 ? ` p${owner}` : ''}`;
        box.innerHTML = owner === -1 ? '' : gem(owner === 0 ? 'star' : 'diamond');
        if (owner >= 0) { box.setAttribute('role', 'img'); box.setAttribute('aria-label', owner === api.role ? 'Your box' : 'Friend box'); }
      });
    } };
  },
};