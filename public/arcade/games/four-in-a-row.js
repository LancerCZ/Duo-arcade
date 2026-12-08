import { int } from '../ui.js';
import { gem, resultText, turnText } from './common.js';

const columns = 7, rows = 6;
function linked(cells, x, y, who) {
  for (const [dx, dy] of [[1, 0], [0, 1], [1, 1], [1, -1]]) {
    const pieces = [y * columns + x];
    for (const sign of [-1, 1]) for (let i = 1; i < 4; i++) {
      const xx = x + i * sign * dx, yy = y + i * sign * dy;
      if (xx < 0 || xx >= columns || yy < 0 || yy >= rows || cells[yy * columns + xx] !== who) break;
      pieces.push(yy * columns + xx);
    }
    if (pieces.length >= 4) return pieces;
  }
  return [];
}

export default {
  create({ first }) { return { cells: Array(columns * rows).fill(-1), turn: first, line: [], score: [0, 0], result: null }; },
  act(s, player, action) {
    const x = action.x;
    if (action.kind !== 'drop' || player !== s.turn || !int(x, 0, columns - 1) || s.cells[x] !== -1 || s.result !== null) return false;
    for (let y = rows - 1; y >= 0; y--) if (s.cells[y * columns + x] === -1) {
      s.cells[y * columns + x] = player; s.line = linked(s.cells, x, y, player);
      if (s.line.length) { s.result = player; s.score[player] = 1; }
      else if (!s.cells.includes(-1)) s.result = -1;
      else s.turn = 1 - s.turn;
      return true;
    }
    return false;
  },
  mount(board, controls, api) {
    board.innerHTML = `<div class="board-grid four-grid" role="group" aria-label="Four in a Row board">${Array.from({ length: columns * rows }, (_, i) => `<button class="board-cell" data-column="${i % columns}" data-row="${Math.floor(i / columns)}" tabindex="${i < columns ? '0' : '-1'}"></button>`).join('')}</div>`;
    controls.innerHTML = '<p class="control-hint">Tap any space in a column to drop your disc.</p>';
    const cells = [...board.querySelectorAll('.board-cell')];
    cells.forEach((cell, i) => cell.addEventListener('click', () => api.send({ kind: 'drop', x: i % columns })));
    let last;
    return { update(view) {
      const { state: s, playable } = view;
      api.status(view.winner === null ? turnText(api, s.turn) : resultText(view.winner, api), playable && s.turn === api.role);
      const key = `${s.cells}:${playable}:${s.line}:${s.turn}`;
      if (key === last) return; last = key;
      cells.forEach((cell, i) => {
        const who = s.cells[i];
        cell.className = `board-cell${who >= 0 ? ` made p${who}` : ''}${s.line.includes(i) ? ' line-win' : ''}`;
        if (cell.dataset.piece !== String(who)) { cell.dataset.piece = who; cell.innerHTML = who >= 0 ? gem(who === 0 ? 'dot' : 'o') : ''; }
        cell.disabled = !playable || api.role !== s.turn || s.cells[i % columns] !== -1;
        cell.setAttribute('aria-label', `Column ${i % columns + 1}, row ${Math.floor(i / columns) + 1}: ${who === -1 ? 'empty' : who === api.role ? 'your disc' : 'friend disc'}`);
      });
    } };
  },
};