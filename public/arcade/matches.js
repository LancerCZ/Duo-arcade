import { byId, loadGame } from './catalog.js';
import { clamp, read, store, token } from './ui.js';

const idPattern = /^[0-9a-f]{20}$/;
const hasGame = (id) => typeof id === 'string' && Object.hasOwn(byId, id);
const isOffer = (value) => value && hasGame(value.game) && idPattern.test(value.id) && [0, 1].includes(value.from) && typeof value.rematch === 'boolean';
const validWinner = (winner) => [-1, 0, 1].includes(winner) ? winner : null;
const filteredScore = (score) => [0, 1].map((i) => Number.isFinite(score?.[i]) ? clamp(Math.trunc(score[i]), 0, 999) : 0);

export function createMatches(link, callbacks) {
  let offer = null, match = null, loading = null, queue = [], lastStep = performance.now(), lastSnapshot = 0, lastSave = 0;
  let sequence = 0, lastGuest = 0, lastMovement = 0, roundCount = 0;
  const isHost = () => link.role === 0;
  const now = () => performance.now();
  const event = (type) => callbacks.change?.(type);
  const active = () => match && match.winner == null;
  const context = () => ({ clock: match.clock, latency: link.latency, first: match.first, round: match.round });

  function save(force = false) {
    if (!isHost() || !match?.rules || !link.room || (!force && now() - lastSave < 800)) return;
    const { id, game, round, first, state, clock, winner } = match;
    store('match', { code: link.room.code, id, game, round, first, state, clock, winner }, true);
    lastSave = now();
  }
  function snapshot(priority = false) {
    if (!isHost() || !match?.rules || !link.connected) return;
    if (!priority && link.buffered > 48000) return;
    const stopped = match.reason || match.resume > 0 || match.winner !== null;
    link.send({ t: 'snapshot', id: match.id, game: match.game, clock: match.clock, at: now(), round: match.round,
      paused: match.reason, resume: match.resume, running: !stopped, winner: match.winner, score: filteredScore(match.state.score),
      state: match.rules.view?.(match.state, 1) ?? match.state });
    lastSnapshot = now();
  }
  function pushOffer() { link.send({ t: 'offer', value: offer }); event('offer'); }
  function setOffer(game, from) {
    if (!hasGame(game) || !link.connected || active() || offer || loading) return false;
    offer = { id: token(), game, from, rematch: Boolean(match && match.game === game) };
    pushOffer(); return true;
  }
  async function start(game) {
    const lock = token(); loading = lock;
    try {
      const rules = await loadGame(game);
      if (loading !== lock || !link.room || !isHost()) return;
      const round = roundCount++, first = round % 2;
      const state = rules.create({ clock: 0, first, round });
      match = { game, id: token(), rules, state, round, first, winner: null, clock: 0, reason: link.pauseReason(rules.timed), resume: rules.timed ? 2000 : 0 };
      queue = []; lastStep = now(); lastGuest = 0; lastMovement = 0;
      save(true); snapshot(true); event('start');
    } catch { if (loading === lock) callbacks.toast?.('Could not load this game. Try again.'); }
    finally { if (loading === lock) loading = null; }
  }
  function answer(id, role, yes) {
    if (!offer || id !== offer.id || (yes && role === offer.from)) return false;
    const picked = offer; offer = null; pushOffer();
    if (yes) start(picked.game);
    else {
      const message = role === picked.from ? 'Suggestion cancelled.' : 'Suggestion declined.';
      callbacks.toast?.(message); link.send({ t: 'notice', v: message });
    }
    return true;
  }
  function clear(notify = true) {
    const existed = Boolean(match || loading || offer);
    loading = null; queue = []; match = null; offer = null;
    store('match', null, true);
    if (existed && notify) event('clear');
  }
  function conclude(winner) {
    if (match.winner !== null) return;
    match.winner = winner; match.resume = 0; match.reason = ''; queue = [];
    save(true); snapshot(true); callbacks.finish?.(match.id, match.game, winner); event('state');
  }
  function execute(role, action) {
    if (!active()) return;
    if (match.rules.act(match.state, role, action, context())) {
      const winner = validWinner(match.state.result);
      if (winner !== null) conclude(winner);
      else {
        const instant = !match.rules.timed || !['move', 'mark', 'steer'].includes(action.kind);
        if (instant || now() - lastSnapshot > 66) snapshot(instant);
      }
    }
  }
  function allowed(action) {
    if (!action || typeof action !== 'object' || Array.isArray(action) || typeof action.kind !== 'string' || action.kind.length > 23) return false;
    const keys = Object.keys(action);
    return keys.length <= 8 && keys.every((key) => key.length <= 20 && (typeof action[key] === 'boolean' || Number.isFinite(action[key]) || (typeof action[key] === 'string' && action[key].length <= 100)));
  }
  function hostInput(role, action) {
    if (!active() || !match.rules || match.resume > 0 || match.reason || link.pauseReason(match.rules.timed)) return;
    if (match.rules.buffered) {
      // Delay local inputs by the estimated one-way hop so both sides start on a similar clock.
      const hop = clamp(link.latency / 2, 0, 130), base = hop + 28;
      const time = match.clock + base - (role === 1 ? hop : 0);
      if (queue.length < 110) queue.push({ time, role, action });
    } else execute(role, action);
  }
  function receive(packet) {
    if (isHost()) {
      if (packet.t === 'suggest') setOffer(packet.game, 1);
      if (packet.t === 'answer' && typeof packet.yes === 'boolean') answer(packet.id, 1, packet.yes);
      if (packet.t === 'abandon' && match?.id === packet.id) { clear(); link.send({ t: 'clear' }); }
      if (packet.t === 'input' && active() && match.id === packet.id && Number.isSafeInteger(packet.seq) && packet.seq > lastGuest && allowed(packet.action)) {
        lastGuest = packet.seq; hostInput(1, packet.action);
      }
    } else {
      if (packet.t === 'offer' && (packet.value === null || isOffer(packet.value))) { offer = packet.value; event('offer'); }
      if (packet.t === 'notice' && ['Suggestion cancelled.', 'Suggestion declined.'].includes(packet.v)) callbacks.toast?.(packet.v);
      if (packet.t === 'clear') clear();
      if (packet.t === 'snapshot' && typeof packet.id === 'string' && idPattern.test(packet.id) && hasGame(packet.game) && Number.isFinite(packet.clock) && Number.isFinite(packet.at) && packet.state && typeof packet.state === 'object') {
        const fresh = match?.id !== packet.id;
        const wasFinished = !fresh && match.winner !== null;
        match = { id: packet.id, game: packet.game, state: packet.state, score: filteredScore(packet.score), clock: Math.max(0, packet.clock), wall: link.toLocal(packet.at), running: packet.running === true,
          winner: validWinner(packet.winner), round: packet.round, reason: typeof packet.paused === 'string' ? packet.paused.slice(0, 75) : '', resume: clamp(Number(packet.resume) || 0, 0, 3000) };
        if (fresh) { sequence = 0; lastMovement = 0; event('start'); }
        if (match.winner !== null && !wasFinished) { callbacks.finish?.(match.id, match.game, match.winner); event('state'); }
      }
    }
  }
  function step() {
    const time = now(), elapsed = time - lastStep; lastStep = time;
    if (!isHost() || !match?.rules) return;
    if (!active()) { if (time - lastSnapshot > 2000) snapshot(); return; }
    const { rules } = match;
    const reason = link.pauseReason(rules.timed) || (elapsed > 360 ? 'Checking the connection' : '');
    if (reason) {
      if (match.reason !== reason) {
        match.reason = reason; queue = []; rules.resetControls?.(match.state); save(true); snapshot(true);
      } else if (time - lastSnapshot > 900) snapshot();
      return;
    }
    if (match.reason) { match.reason = ''; match.resume = rules.timed ? 1700 : 0; snapshot(true); }
    if (match.resume > 0) {
      match.resume = Math.max(0, match.resume - Math.min(elapsed, 40));
      if (time - lastSnapshot > 130 || match.resume === 0) snapshot(match.resume === 0);
      return;
    }
    const delta = Math.min(elapsed, 42);
    match.clock += delta;
    if (queue.length) {
      const arrived = queue.filter((entry) => entry.time <= match.clock);
      queue = queue.filter((entry) => entry.time > match.clock);
      for (const input of arrived) execute(input.role, input.action);
    }
    if (active() && rules.step) {
      const changed = rules.step(match.state, delta / 1000, context());
      const winner = validWinner(match.state.result);
      if (winner !== null) conclude(winner);
      else if (changed === 'instant' || time - lastSnapshot > (rules.rate || (rules.timed ? 65 : 1300))) snapshot(changed === 'instant');
    }
    save();
  }
  setInterval(step, 1000 / 60);
  window.addEventListener('pagehide', () => save(true));

  return {
    receive, clear, get offer() { return offer; }, get match() { return match; },
    suggest(game) { return isHost() ? setOffer(game, 0) : hasGame(game) && !offer && !active() && link.send({ t: 'suggest', game }); },
    answer(id, yes) { return isHost() ? answer(id, 0, yes) : link.send({ t: 'answer', id, yes }); },
    abandon() {
      if (!match) return;
      if (isHost()) { link.send({ t: 'clear' }); clear(); }
      else if (link.send({ t: 'abandon', id: match.id })) clear();
    },
    input(action) {
      if (!allowed(action) || !active() || !link.connected || link.pauseReason(false) || match.reason || match.resume > 0) return;
      if (['move', 'mark'].includes(action.kind)) {
        const time = now();
        if (!action.first && time - lastMovement < 25) return;
        lastMovement = time;
      }
      if (isHost()) hostInput(0, action);
      else link.send({ t: 'input', id: match.id, seq: ++sequence, action });
    },
    ready() { lastGuest = 0; queue = []; if (isHost()) { pushOffer(); snapshot(true); } },
    async restore() {
      const room = link.room;
      if (!room || !isHost()) return;
      const saved = read('match', null, true);
      if (saved?.code !== room.code || !hasGame(saved.game) || !idPattern.test(saved.id) || !saved.state || !Number.isFinite(saved.clock) || !Number.isInteger(saved.round)) return;
      const lock = token(); loading = lock;
      try {
        const rules = await loadGame(saved.game);
        if (loading !== lock || link.room !== room) return;
        match = { ...saved, rules, winner: validWinner(saved.winner), resume: 0, reason: link.pauseReason(rules.timed) };
        rules.resetControls?.(match.state);
        roundCount = saved.round + 1; queue = []; lastStep = now(); event('start'); snapshot(true);
      } catch { store('match', null, true); }
      finally { if (loading === lock) loading = null; }
    },
    view() {
      if (!match) return null;
      const reason = match.winner === null ? (link.pauseReason(match.rules?.timed) || match.reason || '') : '';
      const clock = match.clock + (!reason && !isHost() && match.running ? clamp(now() - match.wall, 0, 180) : 0);
      const state = isHost() ? (match.rules.view?.(match.state, 0) ?? match.state) : match.state;
      return { id: match.id, game: match.game, role: link.role, clock, reason, countdown: reason || match.winner !== null ? 0 : Math.ceil(match.resume / 1000),
        playable: match.winner === null && !reason && match.resume <= 0, score: isHost() ? filteredScore(state.score) : match.score, winner: match.winner, state };
    },
  };
}