const paths = {
  lobby: '<rect x="3" y="3" width="7" height="7" rx="1.3"/><rect x="14" y="3" width="7" height="7" rx="1.3"/><rect x="3" y="14" width="7" height="7" rx="1.3"/><rect x="14" y="14" width="7" height="7" rx="1.3"/>',
  trophy: '<path d="M8 21h8m-4-4v4M7 4h10v7a5 5 0 0 1-10 0zM7 6H3v3a4 4 0 0 0 4 4m10-7h4v3a4 4 0 0 1-4 4"/>',
  history: '<path d="M3 12a9 9 0 1 1 2.6 6.4M3 5v7h7m2-5v5l3 2"/>',
  volume: '<path d="M11 5 6 9H3v6h3l5 4zm4 4a4 4 0 0 1 0 6m2.5-8.5a8 8 0 0 1 0 11"/>',
  muted: '<path d="M11 5 6 9H3v6h3l5 4zm5 4 6 6m0-6-6 6"/>',
  link: '<path d="M10 13.5a3.8 3.8 0 0 0 5.4 0l4-4a3.8 3.8 0 0 0-5.4-5.4l-2.3 2.3M14 10.5a3.8 3.8 0 0 0-5.4 0l-4 4a3.8 3.8 0 0 0 5.4 5.4l2.3-2.3"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  arrow: '<path d="M4.5 12h14m-5.5-5.5 5.5 5.5-5.5 5.5"/>',
  back: '<path d="M19.5 12h-14m5.5-5.5L5.5 12l5.5 5.5"/>',
  diagonal: '<path d="M6 18 18 6m-8 0h8v8"/>',
  chat: '<path d="M20.5 11.5a8 8 0 0 1-8 8 8.2 8.2 0 0 1-3.3-.7L4 20l1.1-4.5a8 8 0 1 1 15.4-4Z"/><path d="M8.5 11.5h.01m3.99 0h.01m3.99 0h.01" stroke-width="2.6"/>',
  close: '<path d="m6 6 12 12M6 18 18 6"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9.4 9a2.7 2.7 0 0 1 5.3.7c0 1.7-2.7 2-2.7 3.7m0 2.9h.01"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
  copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>',
  qr: '<path d="M3 3h6v6H3zM15 3h6v6h-6zM3 15h6v6H3zm12 0h3v3h3m0-3v.01M15 21h.01m6 0h.01"/>',
  send: '<path d="m21 3-7 18-4-7-7-4zm0 0L10 14"/>',
  smile: '<circle cx="12" cy="12" r="9"/><path d="M8 14a4.5 4.5 0 0 0 8 0M9 9h.01M15 9h.01"/>',
  image: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8.5" cy="9" r="1.5"/><path d="m21 16-5.5-5.5L7 20"/>',
  camera: '<path d="M4 7h4l1.5-2h5L16 7h4a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1z"/><circle cx="12" cy="13" r="3"/>',
  down: '<path d="M12 3v12m-4-4 4 4 4-4M4 16v4h16v-4"/>',
  shield: '<path d="M12 3 4.5 6v5c0 4.7 2.9 7.6 7.5 10 4.6-2.4 7.5-5.3 7.5-10V6z"/><path d="m9 12 2 2 4-4"/>',
  bolt: '<path d="m13 2-9 12h7l-1 8 9-12h-7z"/>',
  refresh: '<path d="M20 7v5h-5M4 17v-5h5m10.5-2.8A8 8 0 0 0 6 6m-1.5 8.8A8 8 0 0 0 18 18"/>',
  leave: '<path d="M10 4H5v16h5m-1-8h12m-4-4 4 4-4 4"/>',
  game: '<path d="M7.3 7h9.4a4 4 0 0 1 3.9 3.3l1.1 5.4a2 2 0 0 1-3.3 1.9L15.5 15h-7l-2.9 2.6a2 2 0 0 1-3.3-1.9l1.1-5.4A4 4 0 0 1 7.3 7ZM7.5 9.5v4m-2-2h4m6 0h.01m3-1h.01"/>',
  star: '<path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1 6.2-5.5-2.9-5.5 2.9 1-6.2L3 9.6l6.2-.9z"/>',
  users: '<path d="M15 20v-2a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v2m18 0v-2a4 4 0 0 0-3-3.9"/><circle cx="9" cy="7" r="3"/><path d="M17 4.2a3 3 0 0 1 0 5.6"/>',
  share: '<path d="M12 15V3M8 7l4-4 4 4M5 11v9h14v-9"/>',
  flag: '<path d="M5 21V4c6-3 8 3 14 0v11c-6 3-8-3-14 0"/>',
};

export const icon = (name, size = 20) => `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${paths[name] || paths.star}</svg>`;
export const logo = '<svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24"><path fill="currentColor" d="M6 5h12v2h3v3h2v8h-4v-2H5v2H1v-8h2V7h3zm0 3v3H3v2h3v3h2v-3h3v-2H8V8zm9 3v2h2v-2zm3-3v2h2V8z"/></svg>';
export const spark = '<svg aria-hidden="true" width="14" height="14" viewBox="0 0 14 14" fill="currentColor"><path d="M6 0h2v4h2v2h4v2h-4v2H8v4H6v-4H4V8H0V6h4V4h2z"/></svg>';

export const colors = ['#bb9aff', '#65e6c1', '#ff94bf', '#78b8ff', '#ffbd75', '#e5ec87'];
export const avatarNames = ['Space invader', 'Robot', 'Ghost', 'Cat', 'Alien', 'Skull'];
const avatars = [
  'M3 1h1v2h4V1h1v2h1v2h1v5H9V8H3v2H1V5h1V3h1zm0 4v2h2V5zm4 0v2h2V5z',
  'M5 0h2v2h3v2h2v5h-2v2H2V9H0V4h2V2h3zM3 5v2h2V5zm4 0v2h2V5zM4 9v1h4V9z',
  'M4 1h4v1h2v2h1v7H9V9H7v2H5V9H3v2H1V4h1V2h2zm-1 4v2h2V5zm4 0v2h2V5z',
  'M1 1h2v2h6V1h2v8H9v2H3V9H1zm2 4v2h2V5zm4 0v2h2V5zM5 8v1h2V8z',
  'M3 1h6v1h2v2h1v4h-2v2H8v2H4v-2H2V8H0V4h1V2h2zm-1 4v2h3V5zm5 0v2h3V5z',
  'M3 1h6v1h2v2h1v4h-2v2H8v2H4v-2H2V8H0V4h1V2h2zm0 4v2h2V5zm4 0v2h2V5zM5 8v2h2V8z',
];
export const avatar = (index, size = 20) => `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 12 12" fill="currentColor" fill-rule="evenodd" shape-rendering="crispEdges"><path d="${avatars[index] || avatars[0]}"/></svg>`;

export const esc = (str) => String(str ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
export const clamp = (n, min, max) => Math.min(max, Math.max(min, n));
export const int = (n, min, max) => Number.isInteger(n) && n >= min && n <= max;
export const token = () => Array.from(crypto.getRandomValues(new Uint8Array(10)), (b) => b.toString(16).padStart(2, '0')).join('');

export function read(key, fallback, temporary = false) {
  try { return JSON.parse((temporary ? sessionStorage : localStorage).getItem(`duoa2-${key}`)) ?? fallback; }
  catch { return fallback; }
}

export function store(key, value, temporary = false) {
  try {
    const storage = temporary ? sessionStorage : localStorage;
    if (value == null) storage.removeItem(`duoa2-${key}`);
    else storage.setItem(`duoa2-${key}`, JSON.stringify(value));
  } catch { /* Private sessions may block device storage. */ }
}

export function profile(value, fallback = 'Player 1') {
  const name = typeof value?.name === 'string' ? value.name.replace(/[\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]/g, '').trim().slice(0, 20) : '';
  return { name: name || fallback, avatar: int(value?.avatar, 0, avatars.length - 1) ? value.avatar : 0, color: colors.includes(value?.color) ? value.color : colors[0] };
}

export function createFeedback() {
  let audio;
  let muted = read('muted', false) === true;
  function unlock() {
    if (muted) return;
    try {
      audio ||= new (window.AudioContext || window.webkitAudioContext)();
      if (audio.state !== 'running') audio.resume().catch(() => {});
    } catch { /* Sound is optional on unsupported browsers. */ }
  }
  function play(kind) {
    if (muted) return;
    const notes = { tap: [380], send: [440, 620], connect: [450, 600, 785], turn: [330, 510], win: [523, 659, 784, 1047], point: [540, 680] }[kind];
    if (!notes) return;
    if (navigator.vibrate && ['win', 'point', 'connect'].includes(kind)) navigator.vibrate(kind === 'win' ? [45, 45, 40, 70, 90] : 26);
    if (audio?.state !== 'running') return;
    notes.forEach((freq, i) => {
      const start = audio.currentTime + i * .082;
      const osc = audio.createOscillator();
      const gain = audio.createGain();
      osc.type = kind === 'tap' ? 'triangle' : 'square';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(.0001, start);
      gain.gain.exponentialRampToValueAtTime(.052, start + .016);
      gain.gain.exponentialRampToValueAtTime(.0001, start + .14);
      osc.connect(gain).connect(audio.destination);
      osc.start(start); osc.stop(start + .15);
    });
  }
  return { unlock, play, get muted() { return muted; }, toggle() { muted = !muted; store('muted', muted); if (!muted) { unlock(); play('tap'); } return muted; } };
}