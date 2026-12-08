import { int } from '../ui.js';
import { gem, resultText, turnText } from './common.js';

const lines = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
const mark = (who) => who === 0 ? 'X' : 'O';

export default {
  create({ first }) { return { cells: Array(9).fill(-1), turn: first, line: [], score: [0, 0], result: null }; },
  act(s, player, action) {
    const i = action.i;
    if (action.kind !== 'place' || player !== s.turn || !int(i, 0, 8) || s.cells[i] !== -1 || s.result !== null) return false;
    s.cells[i] = player;
    const win = lines.find((line) => line.every((j) => s.cells[j] === player));
    if (win) { s.line = win; s.result = player; s.score[player] = 1; }
    else if (!s.cells.includes(-1)) s.result = -1;
    else s.turn = 1 - s.turn;
    return true;
  },
  mount(board, controls, api) {
    board.innerHTML = `<div class="board-grid ttt-grid" role="group" aria-label="Tic-Tac-Toe board">${Array.from({ length: 9 }, (_, i) => `<button class="board-cell" data-cell="${i}"></button>`).join('')}</div>`;
    const cells = [...board.querySelectorAll('.board-cell')];
    cells.forEach((cell, i) => cell.addEventListener('click', () => api.send({ kind: 'place', i })));
    controls.innerHTML = `<p class="control-hint">You play <strong>${mark(api.role)}</strong>. Get three in a row.</p>`;
    let last;
    return { update(view) {
      const { state: s, playable } = view;
      api.status(view.winner === null ? turnText(api, s.turn) : resultText(view.winner, api), playable && s.turn === api.role);
      const key = `${s.cells}:${playable}:${s.line}:${s.turn}`;
      if (key === last) return; last = key;
      cells.forEach((cell, i) => {
        const who = s.cells[i], won = s.line.includes(i);
        cell.className = `board-cell${who >= 0 ? ` made p${who}` : ''}${won ? ' line-win' : ''}`;
        if (cell.dataset.piece !== String(who)) { cell.dataset.piece = who; cell.innerHTML = who >= 0 ? gem(mark(who).toLowerCase()) : ''; }
        cell.disabled = !playable || api.role !== s.turn || who !== -1;
        cell.setAttribute('aria-label', `Row ${Math.floor(i / 3) + 1}, column ${i % 3 + 1}: ${who >= 0 ? mark(who) : 'empty'}`);
      });
    } };
  },
};