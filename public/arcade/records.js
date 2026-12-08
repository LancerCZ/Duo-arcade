import { byId } from './catalog.js';
import { esc, icon, read, store } from './ui.js';

const milestones = [
  { id: 'first', name: 'First Win', detail: 'Win your first match.', glyph: 'trophy', meets: (s) => s.wins > 0 },
  { id: 'hopper', name: 'Game Hopper', detail: 'Finish matches in three different games.', glyph: 'game', meets: (s) => s.games.length >= 3 },
  { id: 'streak', name: 'On a Roll', detail: 'Win three matches in a row.', glyph: 'bolt', meets: (s) => s.best >= 3 },
  { id: 'five', name: 'High Five', detail: 'Finish five matches.', glyph: 'star', meets: (s) => s.wins + s.losses + s.draws >= 5 },
];

const base = { wins: 0, losses: 0, draws: 0, streak: 0, best: 0, games: [], history: [] };
export function recordMatch(id, game, outcome, opponent) {
  const record = read('record', { ...base });
  if (record.history.some((item) => item.id === id)) return null;
  const previouslyEarned = milestones.filter((item) => item.meets(record)).map((item) => item.id);
  if (outcome === 'win') { record.wins++; record.streak++; record.best = Math.max(record.best, record.streak); }
  else { record[outcome === 'draw' ? 'draws' : 'losses']++; record.streak = 0; }
  record.games = [...new Set([...record.games, game])];
  record.history = [{ id, game, outcome, opponent, date: Date.now() }, ...record.history].slice(0, 80);
  store('record', record);
  return milestones.filter((item) => !previouslyEarned.includes(item.id) && item.meets(record));
}

export function runningScore() { return read('record', base); }

export function renderRecords(panel, kind) {
  const data = runningScore();
  const header = (title, description) => `<header class="records-head"><p class="eyebrow">PLAYER RECORDS</p><h1 class="subpage-title">${title}</h1><p class="muted">${description}</p></header>`;
  if (kind === 'scoreboard') {
    panel.innerHTML = `${header('Scoreboard', 'Your arcade record, saved on this device.')}
      <div class="record-overview" aria-label="Running scoreboard">${[[data.wins, 'Wins'], [data.losses, 'Losses'], [data.draws, 'Draws'], [data.best, 'Best streak']].map(([n, label]) => `<div><strong>${n}</strong><small>${label}</small></div>`).join('')}</div>
      <h2 class="section-title">Achievements</h2><ul class="record-list">${milestones.map((item) => {
        const done = item.meets(data);
        return `<li class="${done ? 'earned' : 'locked'}"><span class="row-icon">${icon(item.glyph)}</span><div><strong>${item.name}</strong><small>${item.detail}</small></div><small class="record-result">${done ? 'UNLOCKED' : 'LOCKED'}</small></li>`;
      }).join('')}</ul>`;
  } else {
    const format = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });
    panel.innerHTML = `${header('Match history', 'The last 80 finished matches on this device.')}${data.history.length ? `<ul class="record-list">${data.history.map((item) => {
      const outcome = ['win', 'loss', 'draw'].includes(item.outcome) ? item.outcome : 'draw';
      const date = Number.isFinite(item.date) ? format.format(item.date) : '';
      return `<li><span class="row-icon">${icon('game')}</span><div><strong>${esc(byId[item.game]?.name || 'Game')}</strong><small>vs ${esc(item.opponent)}${date ? ` &middot; ${esc(date)}` : ''}</small></div><span class="record-result ${outcome}">${outcome.toUpperCase()}</span></li>`;
    }).join('')}</ul>` : `<div class="empty-state">${icon('history', 23)}<h3>No matches yet</h3><p>Pair up and finish a game to start your record.</p><button class="btn btn-outline" data-view="lobby">Back to the lobby ${icon('arrow', 16)}</button></div>`}`;
  }
}