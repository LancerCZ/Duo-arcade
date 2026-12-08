import { int } from '../ui.js';
import { gem, resultText, shuffle, turnText } from './common.js';

const symbols = ['star', 'bolt', 'heart', 'diamond', 'moon', 'flower', 'sun', 'flag'];

export default {
  rate: 240,
  create({ first }) {
    return { deck: shuffle([...symbols, ...symbols]), owners: Array(16).fill(-1), flipped: [], until: 0, turn: first, score: [0, 0], result: null };
  },
  act(s, role, a, { clock }) {
    const i = a.i;
    if (a.kind !== 'flip' || role !== s.turn || !int(i, 0, 15) || s.owners[i] !== -1 || s.flipped.includes(i) || s.until || s.result !== null) return false;
    s.flipped.push(i);
    if (s.flipped.length === 2) {
      const [a, b] = s.flipped;
      if (s.deck[a] === s.deck[b]) {
        s.owners[a] = s.owners[b] = role; s.flipped = []; s.score[role]++;
        if (!s.owners.includes(-1)) s.result = s.score[0] === s.score[1] ? -1 : s.score[0] > s.score[1] ? 0 : 1;
      } else s.until = clock + 1050;
    }
    return true;
  },
  step(s, dt, { clock }) {
    if (s.until && clock >= s.until) { s.until = 0; s.flipped = []; s.turn = 1 - s.turn; return 'instant'; }
  },
  view(s) {
    return { tiles: s.deck.map((symbol, i) => s.owners[i] !== -1 || s.flipped.includes(i) ? symbol : null), owners: s.owners, flipped: s.flipped, waiting: Boolean(s.until), turn: s.turn, score: s.score };
  },
  mount(board, controls, api) {
    board.innerHTML = `<div class="board-grid memory-grid" role="group" aria-label="Memory Pairs tiles">${Array.from({ length: 16 }, (_, i) => `<button class="board-cell" data-pair-tile="${i}"></button>`).join('')}</div>`;
    controls.innerHTML = '<p class="control-hint">Flip two tiles. Find a pair to take another turn.</p>';
    const tiles = [...board.querySelectorAll('button')];
    tiles.forEach((tile, i) => tile.addEventListener('click', () => api.send({ kind: 'flip', i })));
    let last;
    return { update(view) {
      const { state: s, playable } = view;
      const canFlip = playable && !s.waiting && s.turn === api.role;
      api.status(view.winner !== null ? resultText(view.winner, api) : s.waiting ? 'No match. Remember those tiles!' : `${turnText(api, s.turn)}${s.turn === api.role ? (s.flipped.length ? ' / Find the match' : ' / Flip a tile') : ''}`, canFlip);
      const key = `${s.tiles}:${s.owners}:${canFlip}`;
      if (key === last) return; last = key;
      tiles.forEach((tile, i) => {
        const mark = s.tiles[i], owner = s.owners[i];
        tile.className = `board-cell${owner >= 0 ? ` made p${owner}` : mark ? ' revealed' : ''}`;
        if (tile.dataset.glyph !== (mark || 'back')) { tile.dataset.glyph = mark || 'back'; tile.innerHTML = gem(mark || 'unknown'); }
        tile.disabled = !canFlip || Boolean(mark);
        tile.setAttribute('aria-label', `Tile ${i + 1}: ${mark || 'face down'}${owner >= 0 ? ', matched' : ''}`);
      });
    } };
  },
};