import { clamp } from '../ui.js';
import { resultText } from './common.js';

const startDelay = () => 1800 + Math.random() * 2100;

function finishRound(s, clock) {
  const [a, b] = s.taps.map((n) => n !== null && n >= 0 ? n : Infinity);
  const winner = a === b || Math.abs(a - b) < 20 ? -1 : a < b ? 0 : 1;
  if (winner >= 0) s.score[winner]++;
  s.review = winner; s.phase = 'review'; s.reviewUntil = clock + 1650;
  if (winner >= 0 && s.score[winner] >= 3) s.result = winner;
}

export default {
  timed: true, rate: 85,
  create() { return { round: 1, phase: 'tap', go: startDelay(), taps: [null, null], collect: null, review: null, reviewUntil: 0, score: [0, 0], result: null }; },
  act(s, player, action, { clock, latency }) {
    if (action.kind !== 'tap' || action.round !== s.round || s.phase !== 'tap' || s.taps[player] !== null || !Number.isFinite(action.ms)) return false;
    const rttHalf = player === 1 ? Math.min(latency / 2, 295) : 0;
    const estimate = clock - s.go - rttHalf;
    const delta = Math.abs(estimate - action.ms) < 145 + rttHalf * .23 ? action.ms : estimate;
    s.taps[player] = delta < 0 ? -1 : Math.round(clamp(delta, 0, 2600));
    if (s.taps[player] >= 0) s.collect = Math.min(s.collect ?? Infinity, clock + 470 + Math.min(latency, 320));
    if (s.taps.every((hit) => hit !== null)) finishRound(s, clock);
    return true;
  },
  step(s, dt, { clock }) {
    if (s.phase === 'tap' && (clock >= s.go + 2670 || (s.collect !== null && clock >= s.collect))) { finishRound(s, clock); return 'instant'; }
    if (s.phase === 'review' && clock >= s.reviewUntil && s.result === null) {
      s.round++; s.go = clock + startDelay(); s.phase = 'tap'; s.taps = [null, null]; s.collect = null; s.review = null;
      return 'instant';
    }
  },
  view(s, player) {
    return { ...s, taps: s.phase === 'review' ? s.taps : s.taps.map((n, i) => i === player ? n : null) };
  },
  mount(board, controls, api) {
    board.innerHTML = '<button class="tap-pad" data-phase="wait"><strong>Wait for it...</strong><small>Tap when this turns green</small></button>';
    const pad = board.firstElementChild, display = pad.firstElementChild, detail = pad.lastElementChild;
    controls.innerHTML = '<p class="control-hint">First to 3 rounds. Within 20 ms is a tie.</p>';
    let last, pending = 0;
    function tap() {
      if (!last?.playable || last.state.phase !== 'tap' || pending === last.state.round || last.state.taps[api.role] !== null) return;
      pending = last.state.round;
      api.send({ kind: 'tap', round: last.state.round, ms: Math.round(last.clock - last.state.go) });
    }
    pad.addEventListener('pointerdown', (event) => { if (event.button === 0) tap(); });
    pad.addEventListener('click', (event) => { if (event.detail === 0) tap(); });
    return { update(view) {
      last = view;
      const { state: s, playable } = view;
      const mine = s.taps[api.role], theirs = s.taps[1 - api.role];
      if (!playable && s.phase === 'tap' && mine === null) pending = 0;
      const phase = s.phase === 'review' || mine !== null || pending === s.round ? 'review' : view.clock >= s.go ? 'go' : 'wait';
      const label = s.phase === 'review' ? (s.review === -1 ? 'Tie round' : s.review === api.role ? 'Round won!' : 'Round lost') : phase === 'go' ? 'TAP NOW!' : phase === 'wait' ? 'Wait for it...' : mine === -1 ? 'Too soon!' : 'Tap locked';
      const time = (n) => n === null ? 'No tap' : n < 0 ? 'Early' : `${n} ms`;
      const sub = s.phase === 'review' ? `You: ${time(mine)} / Friend: ${time(theirs)}` : phase === 'review' ? 'Waiting for the round result' : 'Tap when this turns green';
      if (display.textContent !== label) display.textContent = label;
      if (detail.textContent !== sub) detail.textContent = sub;
      if (pad.dataset.phase !== phase) pad.dataset.phase = phase;
      pad.disabled = !playable || phase === 'review';
      api.status(view.winner === null ? `Round ${s.round}` : resultText(view.winner, api), playable && phase === 'go');
    } };
  },
};