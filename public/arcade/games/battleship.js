import { icon, int } from '../ui.js';
import { gem, resultText, turnText } from './common.js';

const size = 7, area = size * size, lengths = [3, 2, 2];
const empty = () => Array(area).fill(-1);

function placement(fleet, i, vertical) {
  const length = lengths[fleet.length], x = i % size, y = Math.floor(i / size);
  if (!length || !int(i, 0, area - 1) || (vertical ? y : x) + length > size) return null;
  const squares = Array.from({ length }, (_, j) => i + j * (vertical ? size : 1));
  if (squares.some((square) => fleet.some((ship) => ship.includes(square)))) return null;
  return squares;
}

function randomFleet() {
  const fleet = [];
  while (fleet.length < lengths.length) {
    const possibilities = [];
    for (let i = 0; i < area; i++) {
      const across = placement(fleet, i, false), down = placement(fleet, i, true);
      if (across) possibilities.push(across); if (down) possibilities.push(down);
    }
    fleet.push(possibilities[Math.floor(Math.random() * possibilities.length)]);
  }
  return fleet;
}

export default {
  create({ first }) { return { fleets: [[], []], shots: [empty(), empty()], ready: [false, false], phase: 'setup', turn: first, last: null, score: [0, 0], result: null }; },
  act(s, player, a) {
    if (s.phase === 'setup') {
      if (a.kind === 'edit' && s.ready[player]) { s.ready[player] = false; return true; }
      if (s.ready[player]) return false;
      if (a.kind === 'auto') { s.fleets[player] = randomFleet(); return true; }
      if (a.kind === 'clear') { s.fleets[player] = []; return true; }
      if (a.kind === 'place' && typeof a.vertical === 'boolean') {
        const ship = placement(s.fleets[player], a.i, a.vertical);
        if (!ship) return false;
        s.fleets[player].push(ship); return true;
      }
      if (a.kind === 'ready' && s.fleets[player].length === lengths.length) {
        s.ready[player] = true;
        if (s.ready.every(Boolean)) s.phase = 'battle';
        return true;
      }
      return false;
    }
    const i = a.i, shots = s.shots[player];
    if (a.kind !== 'target' || player !== s.turn || !int(i, 0, area - 1) || shots[i] !== -1 || s.result !== null) return false;
    const hit = s.fleets[1 - player].find((ship) => ship.includes(i));
    shots[i] = hit ? 1 : 0;
    const sunk = Boolean(hit?.every((square) => shots[square] > 0));
    if (sunk) { hit.forEach((square) => { shots[square] = 2; }); s.score[player]++; }
    s.last = { player, hit: Boolean(hit), sunk };
    if (s.score[player] === lengths.length) s.result = player;
    else s.turn = 1 - player;
    return true;
  },
  view(s, player) {
    return { phase: s.phase, turn: s.turn, ready: s.ready, fleet: s.fleets[player], incoming: s.shots[1 - player], outgoing: s.shots[player], score: s.score, last: s.last };
  },
  mount(board, controls, api) {
    const makeOcean = (which, title) => `<section class="${which}-ocean"><h3>${title}</h3><div class="ocean-grid" role="group" aria-label="${title}">${Array.from({ length: area }, (_, i) => `<button class="board-cell" data-water="${which}" data-square="${i}"></button>`).join('')}</div></section>`;
    board.innerHTML = `<div class="ocean-layout" data-phase="setup">${makeOcean('home', 'Your fleet')}${makeOcean('target', 'Enemy ocean')}</div>`;
    controls.innerHTML = `<div class="fleet-controls"><button class="btn btn-outline" data-rotate aria-pressed="false">${icon('refresh', 15)} Horizontal</button><button class="btn btn-quiet" data-fleet="auto">Random fleet</button><button class="btn btn-quiet" data-fleet="clear">Clear</button><button class="btn btn-primary" data-fleet="ready">Ready</button><button class="btn btn-quiet" data-fleet="edit" hidden>Edit fleet</button></div><p class="control-hint" data-fleet-hint></p>`;
    const layout = board.firstElementChild, home = [...board.querySelectorAll('[data-water="home"]')], away = [...board.querySelectorAll('[data-water="target"]')];
    const setup = controls.querySelector('.fleet-controls'), turn = controls.querySelector('[data-rotate]'), hint = controls.querySelector('[data-fleet-hint]');
    const fleetButtons = [...controls.querySelectorAll('[data-fleet]')];
    const role = api.role;
    let vertical = false, last;
    turn.addEventListener('click', () => {
      vertical = !vertical; turn.setAttribute('aria-pressed', String(vertical));
      turn.innerHTML = `${icon('refresh', 15)} ${vertical ? 'Vertical' : 'Horizontal'}`;
    });
    fleetButtons.forEach((button) => button.addEventListener('click', () => api.send({ kind: button.dataset.fleet })));
    home.forEach((button, i) => button.addEventListener('click', () => api.send({ kind: 'place', i, vertical })));
    away.forEach((button, i) => button.addEventListener('click', () => api.send({ kind: 'target', i })));

    function renderCell(button, i, shot, ship, off, title) {
      const kind = shot === 2 ? 'sunk' : shot === 1 ? 'hit' : shot === 0 ? 'miss' : ship ? 'ship' : '';
      button.className = `board-cell ${kind}${kind === 'sunk' ? ' hit' : ''}`;
      if (kind !== button.dataset.kind) {
        button.dataset.kind = kind;
        button.innerHTML = shot === 2 ? gem('ring') : shot === 1 ? gem('x') : shot === 0 ? gem('dot') : ship ? gem('o') : '';
      }
      button.disabled = off;
      button.setAttribute('aria-label', `${title} ${String.fromCharCode(65 + i % size)}${Math.floor(i / size) + 1}, ${kind || 'unknown'}`);
    }
    return { update(view) {
      const { state: s, playable } = view, building = s.phase === 'setup', full = s.fleet.length === lengths.length, waiting = s.ready[role];
      let message;
      if (view.winner !== null) message = resultText(view.winner, api);
      else if (building) message = waiting ? 'Waiting for your friend to place their fleet' : full ? 'Fleet placed. Tap Ready when set.' : `Place ship ${s.fleet.length + 1} of 3 (${lengths[s.fleet.length]} tiles)`;
      else message = turnText(api, s.turn);
      api.status(message, playable && (building ? !waiting : s.turn === role));
      const key = `${s.phase}:${s.turn}:${s.fleet}:${s.ready}:${s.incoming}:${s.outgoing}:${playable}:${vertical}`;
      if (last === key) return; last = key;
      layout.dataset.phase = s.phase; setup.hidden = !building;
      turn.hidden = waiting; turn.disabled = !playable || full;
      fleetButtons.forEach((button) => {
        const tag = button.dataset.fleet;
        button.hidden = tag === 'edit' ? !waiting : waiting;
        button.disabled = !playable || (tag === 'ready' && !full) || (tag === 'clear' && !s.fleet.length);
      });
      hint.textContent = building ? 'Place each ship without overlapping. Rotate to change direction.' : s.last ? `${s.last.player === role ? 'You' : 'Your friend'}: ${s.last.sunk ? 'ship sunk!' : s.last.hit ? 'hit!' : 'miss.'}` : 'Pick an unmarked square in the enemy ocean.';
      home.forEach((button, i) => renderCell(button, i, s.incoming[i], s.fleet.some((ship) => ship.includes(i)), !building || !playable || waiting || !placement(s.fleet, i, vertical), 'Your fleet'));
      away.forEach((button, i) => renderCell(button, i, s.outgoing[i], false, building || !playable || s.turn !== role || s.outgoing[i] !== -1, 'Enemy ocean'));
    } };
  },
};