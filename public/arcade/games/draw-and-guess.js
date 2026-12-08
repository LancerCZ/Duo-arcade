import { clamp, icon, int } from '../ui.js';
import { circle, makeCanvas, resultText, shuffle, track } from './common.js';

const words = ['rocket', 'mushroom', 'headphones', 'balloon', 'elephant', 'castle', 'telescope', 'robot', 'turtle', 'umbrella', 'guitar', 'skateboard', 'butterfly', 'lighthouse', 'pineapple', 'snowman', 'volcano', 'pirate', 'cactus', 'donut', 'bicycle', 'fireworks', 'rainbow', 'dragon'];
const inks = [['#262039', 'Black'], ['#7953be', 'Purple'], ['#dd5379', 'Pink'], ['#159d90', 'Teal'], ['#3974ba', 'Blue'], ['#e38d3c', 'Orange']];
const W = 384, H = 288, roundTime = 45000, limit = 8200;
const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
const label = (word) => word.trim().slice(0, 38).replace(/[\x00-\x1f\x7f]/g, '');
const normalize = (word) => label(word).toLowerCase().normalize('NFD').replace(/[^a-z0-9]/g, '');
const pair = (value) => alphabet[(value >> 6) & 63] + alphabet[value & 63];
const number = (str, i) => alphabet.indexOf(str[i]) * 64 + alphabet.indexOf(str[i + 1]);

function end(s, status, clock) {
  s.phase = 'reveal'; s.outcome = status; s.revealUntil = clock + 1800;
}

export default {
  timed: true, rate: 140,
  create({ first }) {
    return { order: shuffle(words).slice(0, 4), drawer: first, round: 0, phase: 'draw', score: [0, 0], started: 0, ink: '', guess: '', guessAt: -1000, markAt: -1000, outcome: '', revealUntil: 0, result: null };
  },
  act(s, role, a, { clock }) {
    if (s.phase !== 'draw' || s.result !== null || a.round !== s.round) return false;
    if (role === s.drawer) {
      if (a.kind === 'skip') { end(s, 'skipped', clock); return true; }
      if (a.kind === 'wipe') { s.ink = ''; return true; }
      if (a.kind !== 'mark' || s.ink.length >= limit || !Number.isFinite(a.x) || !Number.isFinite(a.y) || !int(a.color, 0, inks.length - 1) || clock - s.markAt < 11) return false;
      const x = Math.round(clamp(a.x, 0, 1) * (W - 1)), y = Math.round(clamp(a.y, 0, 1) * (H - 1));
      s.ink += pair(x) + pair(y) + alphabet[a.color * 2 + (a.first || !s.ink ? 1 : 0)];
      s.markAt = clock;
      return true;
    }
    if (a.kind !== 'guess' || typeof a.word !== 'string' || clock - s.guessAt < 420 || !normalize(a.word)) return false;
    s.guess = label(a.word); s.guessAt = clock;
    if (normalize(s.guess) === s.order[s.round]) {
      s.score[role] += clock - s.started <= 20000 ? 3 : 2;
      s.score[s.drawer]++;
      end(s, 'correct', clock);
    }
    return true;
  },
  step(s, dt, { clock }) {
    if (s.phase === 'draw' && clock - s.started >= roundTime) { end(s, 'time', clock); return 'instant'; }
    if (s.phase === 'reveal' && clock >= s.revealUntil) {
      if (s.round === s.order.length - 1) s.result = s.score[0] === s.score[1] ? -1 : s.score[0] > s.score[1] ? 0 : 1;
      else {
        s.round++; s.drawer = 1 - s.drawer; s.phase = 'draw'; s.started = clock;
        s.ink = ''; s.guess = ''; s.guessAt = -1000; s.markAt = -1000; s.outcome = '';
      }
      return 'instant';
    }
  },
  view(s, player) {
    const word = s.order[s.round];
    return { round: s.round, drawer: s.drawer, phase: s.phase, length: word.length, word: s.phase === 'reveal' || s.drawer === player ? word : null, started: s.started, ink: s.ink, score: s.score, guess: s.guess, outcome: s.outcome };
  },
  mount(board, controls, api) {
    board.innerHTML = '<div class="draw-board"><p class="draw-word" data-draw-word></p></div>';
    const area = board.firstElementChild, word = area.firstElementChild;
    const { canvas, ctx } = makeCanvas(area, W, H, 'Shared drawing paper', 'draw-canvas');
    controls.innerHTML = `<div class="draw-controls" hidden>${inks.map(([color, name], i) => `<button type="button" class="icon-button draw-swatch" data-ink="${i}" aria-label="${name} ink" aria-pressed="${i === 0}"><i style="--draw-color:${color}"></i></button>`).join('')}<button class="btn btn-quiet" data-wipe>Clear</button><button class="btn btn-quiet" data-skip>Skip</button></div>
      <form class="guess-form" hidden><input class="input" maxlength="38" aria-label="Guess the drawing" placeholder="Type your guess" autocomplete="off" enterkeyhint="send"><button class="btn btn-primary" type="submit">${icon('send', 16)} Guess</button></form><p class="play-log"></p>`;
    const drawControls = controls.querySelector('.draw-controls'), guessForm = controls.querySelector('.guess-form'), input = guessForm.querySelector('input'), log = controls.querySelector('.play-log');
    const drawerButtons = [...drawControls.querySelectorAll('button')];
    let last, selected = 0, painted = '', paintedRound = -1, lastPoint = null, inputRound = -1, drawing = false, pointerStarted = false;

    function action(kind, fields = {}) { if (last?.playable) api.send({ kind, round: last.state.round, ...fields }); }
    function paint(ink, round) {
      if (painted === ink && round === paintedRound) return;
      if (round !== paintedRound || !ink.startsWith(painted)) {
        ctx.fillStyle = '#fcf6e9'; ctx.fillRect(0, 0, W, H);
        paintedRound = round; painted = ''; lastPoint = null;
      }
      ctx.lineWidth = 4.5; ctx.lineCap = 'round';
      for (let i = painted.length; i + 4 < ink.length; i += 5) {
        const x = number(ink, i), y = number(ink, i + 2), flags = alphabet.indexOf(ink[i + 4]), color = inks[flags >> 1]?.[0];
        if (!color || x < 0 || y < 0 || x >= W || y >= H) continue;
        if ((flags & 1) || !lastPoint || color !== lastPoint.color) circle(ctx, x, y, 2.25, color);
        else {
          ctx.strokeStyle = color; ctx.beginPath(); ctx.moveTo(lastPoint.x, lastPoint.y); ctx.lineTo(x, y); ctx.stroke();
        }
        lastPoint = { x, y, color };
      }
      painted = ink;
    }
    track(canvas, ({ x, y }, first) => {
      if (first) pointerStarted = drawing;
      if (drawing && pointerStarted) action('mark', { x, y, color: selected, first });
    });
    for (const swatch of controls.querySelectorAll('[data-ink]')) swatch.addEventListener('click', () => {
      selected = Number(swatch.dataset.ink);
      for (const option of controls.querySelectorAll('[data-ink]')) option.setAttribute('aria-pressed', String(option === swatch));
    });
    controls.querySelector('[data-wipe]').addEventListener('click', () => action('wipe'));
    controls.querySelector('[data-skip]').addEventListener('click', () => action('skip'));
    guessForm.addEventListener('submit', (event) => {
      event.preventDefault();
      if (!input.value.trim()) return;
      action('guess', { word: input.value }); input.value = '';
    });

    return { update(view) {
      last = view;
      const { state: s, playable } = view, mine = s.drawer === api.role, activeRound = view.winner === null && s.phase === 'draw';
      if (inputRound !== s.round) { inputRound = s.round; input.value = ''; }
      drawing = playable && mine && activeRound;
      if (!drawing) pointerStarted = false;
      const title = s.phase === 'reveal' ? `The word was ${s.word}` : mine ? `Draw: ${s.word}` : `Guess the ${s.length}-letter word`;
      if (word.textContent !== title) word.textContent = title;
      if (mine && activeRound) word.dataset.secret = s.word; else delete word.dataset.secret;
      canvas.classList.toggle('is-drawer', drawing); canvas.dataset.inkPoints = s.ink.length / 5;
      drawControls.hidden = !mine || !activeRound; guessForm.hidden = mine || !activeRound;
      drawerButtons.forEach((btn) => { btn.disabled = !drawing; });
      const canGuess = playable && !mine && activeRound;
      input.disabled = guessForm.lastElementChild.disabled = !canGuess;
      const time = Math.max(0, Math.ceil((s.started + roundTime - view.clock) / 1000));
      const text = view.winner !== null ? resultText(view.winner, api) : `Round ${s.round + 1} of 4${activeRound ? ` / ${time}s / ${mine ? 'You draw' : 'You guess'}` : ''}`;
      api.status(text, playable && activeRound);
      const note = s.outcome === 'correct' ? 'Correct guess!' : s.outcome === 'time' ? 'Time is up.' : s.outcome === 'skipped' ? 'Word skipped.' : s.guess ? `Last guess: ${s.guess}` : '';
      if (log.textContent !== note) log.textContent = note;
      paint(s.ink, s.round);
    } };
  },
};