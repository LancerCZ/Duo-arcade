import { avatar, avatarNames, colors, createFeedback, esc, icon, logo, profile, read, spark, store } from './ui.js';
import { byId, categories, games, illustration, loadGame } from './catalog.js';
import { cleanCode, createLink, validCode } from './link.js';
import { createChat } from './chat.js';
import { createMatches } from './matches.js';
import { recordMatch, renderRecords } from './records.js';

const asset = (path) => new URL(path, import.meta.url).href;
const nav = [['lobby', 'lobby', 'Lobby'], ['scoreboard', 'trophy', 'Scoreboard'], ['history', 'history', 'History']];
const statusLabels = { idle: 'OFFLINE', opening: 'OPENING ROOM', waiting: 'AWAITING PLAYER', joining: 'CONNECTING', connected: 'CONNECTED', reconnecting: 'RECONNECTING', error: 'OFFLINE' };
const closeButton = () => `<button type="button" class="icon-button modal-close" data-close aria-label="Close dialog">${icon('close', 19)}</button>`;
const playerLabel = (value, hint) => `<span class="player-label"><span class="avatar-tile" style="--player:${value.color}">${avatar(value.avatar, 17)}</span><span><span class="name">${esc(value.name)}</span><small>${hint}</small></span></span>`;
const chatButton = () => `${icon('chat', 18)} <span>Chat</span><span class="unread-count" hidden></span>`;

export function mountArcade(root, options = {}) {
  for (const [rel, path] of [['stylesheet', './styles.css'], ['icon', './media/icon.svg']]) {
    const href = asset(path);
    if (!Array.from(document.head.querySelectorAll(`link[rel="${rel}"]`)).some((item) => item.href === href)) {
      const item = document.createElement('link'); item.rel = rel; item.href = href;
      if (rel === 'icon') item.type = 'image/svg+xml';
      document.head.append(item);
    }
  }
  root.innerHTML = `
    <a class="skip-link" href="#main">Skip to main content</a>
    <header class="topbar"><div class="shell top-inner">
      <button type="button" class="brand" data-view="lobby" aria-label="Duo Arcade 2 lobby"><span class="logo-tile">${logo}</span><span class="wordmark">DUO ARCADE<b>2</b></span></button>
      <nav class="top-nav" aria-label="Arcade navigation">${nav.map(([id, glyph, label]) => `<button type="button" class="nav-link" data-view="${id}">${icon(glyph, 17)} ${label}</button>`).join('')}</nav>
      <div class="top-actions"><div class="online-label" role="status" data-online><span class="status-dot"></span><span>OFFLINE</span></div>
        <button type="button" class="icon-button" data-action="mute" aria-label="Mute sound and vibration"></button>
        <button type="button" class="icon-button profile-button" data-action="profile" aria-label="Edit player profile"></button>
      </div>
    </div></header>
    <main id="main" tabindex="-1">
      <div id="lobby-view">
        <div class="hero-zone"><div class="shell hero">
          <section class="hero-stage" aria-labelledby="hero-title">
            <div class="hero-visual"><img src="${asset('./media/controllers.webp')}" width="920" height="702" alt="Two pixel-art gamepads in lavender and mint" fetchpriority="high"></div>
            <div class="hero-copy"><div class="eyebrow">${spark} THE TWO-PLAYER GAME ROOM</div><h1 id="hero-title" class="hero-title" aria-label="Duo Arcade 2"><span>DUO</span><span class="arcade-word">ARCADE<b>2</b></span></h1><p><strong>Two phones. One arcade.</strong> Grab a friend and go head-to-head.</p></div>
          </section>
          <section class="room-panel" id="room-panel" aria-labelledby="room-title" tabindex="-1"><div class="room-heading"><span class="room-icon">${icon('link', 20)}</span><div><h2 id="room-title">Multiplayer room</h2><p>Invite a friend or join their room.</p></div></div><div data-room-body></div></section>
        </div></div>
        <section class="shell library" aria-labelledby="library-title"><div id="offer-lobby" aria-live="polite"></div><div id="live-lobby"></div>
          <div class="library-head"><div><div class="section-kicker">${icon('game', 26)}<h2 id="library-title">Game library</h2></div><p>Pick a game and challenge a friend.</p></div>
            <div class="filter-bar" role="group" aria-label="Game categories">${categories.map((category, i) => `<button type="button" class="filter" data-category="${i}" aria-pressed="${i === 0}">${category}${i === 0 ? `<span class="count">${games.length}</span>` : ''}</button>`).join('')}</div>
          </div>
          <div class="game-grid" id="game-grid"></div>
        </section>
      </div>
      <section id="records-view" class="shell subpage" hidden></section>
      <section id="play-view" class="shell play-page" hidden>
        <div class="play-toolbar"><button class="btn btn-quiet" data-action="leave-game">${icon('back', 17)} Lobby</button><div class="button-row"><button class="btn btn-quiet" data-action="how">${icon('help', 17)} How to play</button><button class="btn btn-outline" data-action="chat" aria-expanded="false">${chatButton()}</button></div></div>
        <header class="play-name"><p class="eyebrow" data-play-category></p><h1 data-play-title></h1></header>
        <div class="play-composition"><div class="play-main">
          <div class="play-score" aria-label="Match score" data-score></div>
          <p class="play-status" role="status" data-game-status></p>
          <div class="play-arena"><div class="game-board" data-board></div><div class="play-mask" hidden><strong></strong><span></span></div></div>
          <div class="play-controls" data-controls></div><div data-result></div><div id="offer-play" aria-live="polite"></div>
        </div><div id="chat-game" class="play-chat-anchor"></div></div>
      </section>
      <div class="shell" id="chat-lobby"><section class="chat-panel" id="room-chat" aria-label="Room chat" hidden></section></div>
    </main>
    <footer class="footer"><div class="shell footer-inner"><b>DUO ARCADE 2</b><span class="footer-note">${icon('shield', 14)} Direct connection. No accounts, no uploads.</span></div></footer>
    <button type="button" class="btn chat-toggle" data-action="chat" aria-expanded="false">${chatButton()}</button>
    <div class="reactions" aria-hidden="true"></div><div class="toast-stack" role="status" aria-live="polite"></div>
    <dialog class="modal" aria-labelledby="dialog-title"></dialog>`;

  const $ = (selector) => root.querySelector(selector), $$ = (selector) => [...root.querySelectorAll(selector)];
  const roomBody = $('[data-room-body]'), modal = $('.modal'), playPage = $('#play-view'), board = $('[data-board]'), controls = $('[data-controls]'), gameStatus = $('[data-game-status]');
  const feedback = createFeedback();
  const savedProfile = read('profile', null);
  let own = profile(savedProfile), other = profile({ avatar: 2, color: colors[1] }, 'Player 2');
  let viewName = 'lobby', category = 0, localJoin = cleanCode(new URL(location.href).searchParams.get('room')), formError = '', knownOffer = '', gameMounted, mountId, playScoreKey, resultKey, lastScore, roomKey, dialogProfile;
  let autoProfile = !savedProfile;

  function toast(message) {
    const node = document.createElement('div'); node.className = 'toast'; node.textContent = message;
    const stack = $('.toast-stack'); stack.append(node);
    while (stack.childElementCount > 3) stack.firstElementChild.remove();
    setTimeout(() => node.remove(), 3150);
  }
  function reaction(emoji) {
    const motion = $('.reactions');
    if (motion.childElementCount > 54) return;
    const node = document.createElement('span'); node.textContent = emoji; node.className = 'floater';
    const right = Math.random() > .5;
    node.style.setProperty('--left', right ? '78%' : '12%'); node.style.setProperty('--travel', right ? '-53vw' : '55vw');
    motion.append(node); setTimeout(() => node.remove(), 1900);
  }
  function celebrate() {
    feedback.play('win');
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    for (let i = 0; i < 32; i++) {
      const piece = document.createElement('i'); piece.className = 'confetti';
      piece.style.cssText = `--x:${Math.round((Math.random() - .5) * Math.min(innerWidth, 780))}px;--y:${Math.round((Math.random() - .27) * 490)}px;--spin:${Math.random() * 760 - 380}deg;--c:${colors[i % colors.length]};--delay:${i * 9}ms`;
      $('.reactions').append(piece); setTimeout(() => piece.remove(), 2200);
    }
  }
  function scoreFinished(id, game, winner) {
    const outcome = winner === -1 ? 'draw' : winner === link.role ? 'win' : 'loss';
    const awards = recordMatch(id, game, outcome, other.name);
    if (awards) {
      if (outcome === 'win') celebrate();
      for (const award of awards) toast(`Achievement unlocked: ${award.name}`);
      if (viewName === 'history' || viewName === 'scoreboard') renderRecords($('#records-view'), viewName);
    }
  }

  const link = createLink({
    change: renderConnection,
    ready() { link.send({ t: 'profile', value: own }); matches.ready(); feedback.play('connect'); },
    depart() { resetDuo(); toast('Your friend left the room.'); },
    packet(packet) {
      if (packet.t === 'profile') {
        other = profile(packet.value, link.role === 0 ? 'Player 2' : 'Player 1'); renderConnection();
      } else if (['chat', 'typing', 'reaction', 'photo-start', 'photo-part', 'photo-ack'].includes(packet.t)) chat.receive(packet);
      else matches.receive(packet);
    },
  }, options.peerOptions);
  const matches = createMatches(link, {
    toast, finish: scoreFinished,
    change(type) {
      if (type === 'start') { if (modal.open) modal.close(); showView('play', viewName !== 'play'); loadPlay(); }
      else if (type === 'clear') {
        gameMounted?.dispose?.(); gameMounted = null; mountId = null; board.replaceChildren(); controls.replaceChildren();
        if (viewName === 'play') showView('lobby');
      }
      if (type === 'offer') {
        const offer = matches.offer;
        if (offer?.from === 1 - link.role && knownOffer !== offer.id) {
          knownOffer = offer.id;
          if (!['lobby', 'play'].includes(viewName)) showView(offer.rematch && matches.match ? 'play' : 'lobby');
          toast(`${other.name} ${offer.rematch ? 'wants a rematch' : `suggested ${byId[offer.game].name}`}.`);
          feedback.play('turn');
        }
      }
      renderOffer();
    },
  });
  const chat = createChat($('#room-chat'), {
    link, getProfile: () => other, notify: renderChatButtons, toast, onReaction: reaction,
    onPhoto: openPhoto, sent: () => feedback.play('send'),
    closed() { root.querySelector(`${viewName === 'play' ? '#play-view' : '.chat-toggle'}${viewName === 'play' ? ' [data-action="chat"]' : ''}`)?.focus({ preventScroll: true }); },
  });

  function resetDuo() {
    other = profile({ avatar: 2, color: colors[1] }, link.role === 0 ? 'Player 2' : 'Player 1');
    knownOffer = ''; chat.reset(); matches.clear();
  }
  function renderChatButtons(open, unread) {
    for (const button of $$('[data-action="chat"]')) {
      button.setAttribute('aria-expanded', String(open)); button.setAttribute('aria-controls', 'room-chat');
      const marker = button.querySelector('.unread-count'); marker.hidden = !unread; marker.textContent = unread > 9 ? '9+' : unread;
      button.setAttribute('aria-label', unread ? `Chat, ${unread} unread` : open ? 'Close chat' : 'Chat');
    }
    playPage.classList.toggle('chat-active', open);
  }
  function renderProfile() {
    const button = $('[data-action="profile"]');
    button.innerHTML = avatar(own.avatar, 19); button.style.setProperty('--player', own.color); button.title = `${own.name}: edit player profile`;
  }
  function renderMute() {
    const button = $('[data-action="mute"]');
    button.innerHTML = icon(feedback.muted ? 'muted' : 'volume', 18);
    button.title = `${feedback.muted ? 'Unmute' : 'Mute'} sound and vibration`; button.setAttribute('aria-label', button.title);
    button.setAttribute('aria-pressed', String(feedback.muted));
  }
  function renderConnection() {
    const status = link.status;
    const label = $('[data-online]'); label.dataset.status = status; label.lastElementChild.textContent = statusLabels[status];
    const code = link.room?.code || '';
    const key = JSON.stringify([status, code, link.detail, formError, own, other]);
    if (key !== roomKey) {
      roomKey = key;
      const leave = '<button type="button" class="small-link" data-action="leave-room">Leave room</button>';
      if (status === 'idle') roomBody.innerHTML = `<button class="btn btn-primary btn-full room-create" data-action="create-room">${icon('plus', 17)} Create room ${icon('arrow', 17)}</button><div class="divider-text mono">OR JOIN A FRIEND</div>
        <form class="join-form" id="join-room"><label class="sr-only" for="room-code-input">Room code</label><input class="input" id="room-code-input" name="code" placeholder="ENTER CODE" value="${esc(localJoin)}" required maxlength="6" autocomplete="off" autocapitalize="characters" spellcheck="false" enterkeyhint="go"><button class="btn btn-outline" type="submit">Join ${icon('arrow', 15)}</button></form>${formError ? `<p class="room-error" role="alert">${esc(formError)}</p>` : ''}`;
      else if (['opening', 'joining'].includes(status)) roomBody.innerHTML = `<p class="room-status waiting mono"><span class="status-dot"></span>${status === 'opening' ? 'OPENING YOUR ROOM' : `JOINING ${code}`}</p><p class="room-hint">Connecting through PeerJS. Keep this page open.</p><button class="small-link" data-action="leave-room">Cancel</button>`;
      else if (status === 'error') roomBody.innerHTML = `<p class="room-error" role="alert">${esc(link.detail)}</p><div class="button-row" style="margin-top:11px"><button class="btn btn-outline" data-action="retry">${icon('refresh', 16)} Try again</button><button class="btn btn-quiet" data-action="leave-room">Change room</button></div>`;
      else {
        const connecting = status !== 'connected';
        roomBody.innerHTML = `<p class="room-status ${connecting ? 'waiting' : ''} mono"><span class="status-dot"></span>${status === 'waiting' ? 'WAITING FOR PLAYER TWO' : status === 'reconnecting' ? 'RESTORING CONNECTION' : 'BOTH PLAYERS CONNECTED'}</p>
          ${connecting ? '' : `<div class="room-players">${playerLabel(own, 'You')}${playerLabel(other, 'Friend')}</div>`}
          <div class="room-code-row"><span><small class="mono">ROOM CODE</small><strong class="room-code" data-room-code>${esc(code)}</strong></span><button class="icon-button" data-action="copy-code" aria-label="Copy room code">${icon('copy', 16)}</button></div>
          <div class="room-buttons"><button class="btn btn-outline" data-action="qr">${icon('qr', 15)} QR code</button><button class="btn btn-quiet" data-action="copy-link">${icon('link', 15)} Copy link</button>${navigator.share ? `<button class="btn btn-quiet" data-action="share">${icon('share', 15)} Share</button>` : ''}</div>${leave}`;
      }
    }
    chat?.update(); renderOffer();
  }

  function showView(next, scroll = true) {
    if (next === 'play' && !matches.match) next = 'lobby';
    viewName = next;
    $('#lobby-view').hidden = next !== 'lobby'; $('#records-view').hidden = !['history', 'scoreboard'].includes(next); playPage.hidden = next !== 'play';
    $('.chat-toggle').hidden = next === 'play';
    const chatTarget = $(next === 'play' ? '#chat-game' : '#chat-lobby');
    const panel = $('#room-chat'); if (panel.parentElement !== chatTarget) chatTarget.append(panel);
    for (const button of $$('.nav-link')) {
      if (button.dataset.view === (next === 'play' ? 'lobby' : next)) button.setAttribute('aria-current', 'page');
      else button.removeAttribute('aria-current');
    }
    if (next === 'history' || next === 'scoreboard') renderRecords($('#records-view'), next);
    if (next === 'play' && mountId !== matches.match.id) loadPlay();
    if (scroll) window.scrollTo(0, 0);
    renderOffer();
  }
  function renderLibrary() {
    for (const filter of $$('.filter')) filter.setAttribute('aria-pressed', String(Number(filter.dataset.category) === category));
    const list = category ? games.filter((entry) => entry.category === categories[category]) : games;
    $('#game-grid').innerHTML = list.map((game, i) => `<button type="button" class="game-card" data-game="${game.id}" style="--hue:${game.hue};--shade:${game.shade};--order:${Math.min(i, 7)}" aria-label="${game.name}"><div class="art-panel"><span class="category-tag">${game.category}</span>${illustration(game.id)}</div><div class="game-description"><div><h3>${game.name}</h3><p>${game.description}</p></div><span class="game-arrow">${icon('arrow', 16)}</span></div></button>`).join('');
  }
  function renderOffer() {
    if (!matches) return;
    const offer = matches.offer, friend = esc(other.name);
    const markup = offer ? `<div class="offer-bar"><div><strong>${offer.from === link.role ? `Waiting for ${friend}` : `${friend} ${offer.rematch ? 'wants a rematch' : 'suggested a game'}`}</strong><p>${byId[offer.game].name}${offer.rematch ? ' rematch' : ''}</p></div><div class="button-row">${offer.from === link.role ? '' : `<button class="btn btn-primary" data-reply="yes" data-offer="${offer.id}" ${!link.connected ? 'disabled' : ''}>${icon('check', 16)} Accept</button>`}<button class="btn btn-quiet" data-reply="no" data-offer="${offer.id}" ${!link.connected ? 'disabled' : ''}>${offer.from === link.role ? 'Cancel suggestion' : 'Decline'}</button></div></div>` : '';
    for (const target of [$('#offer-lobby'), $('#offer-play')]) if (target.dataset.content !== markup) { target.dataset.content = markup; target.innerHTML = markup; }
    const live = $('#live-lobby');
    const running = matches.match && matches.match.winner === null ? byId[matches.match.game].name : '';
    if (live.dataset.game !== running) {
      live.dataset.game = running;
      live.innerHTML = running ? `<div class="live-bar"><div><strong>${running} is in progress</strong><p>Your game is still open.</p></div><button class="btn btn-outline" data-view="play">Return to game ${icon('arrow', 16)}</button></div>` : '';
    }
  }

  function openDialog(content, className = '') {
    if (modal.open) modal.close();
    modal.className = `modal ${className}`; modal.innerHTML = content; modal.showModal();
  }
  function box(title, message, actions) {
    openDialog(`<div class="modal-body">${closeButton()}<h2 id="dialog-title">${esc(title)}</h2><p>${esc(message)}</p><div class="dialog-actions">${actions}</div></div>`);
  }
  function gameDialog(id, help = false) {
    if (!Object.hasOwn(byId, id)) return;
    const game = byId[id], active = matches.match?.winner === null;
    const action = help ? `<button class="btn btn-primary btn-full" data-close>Back to game</button>` : active ? `<button class="btn btn-outline btn-full" data-view="play" data-close>Return to game ${icon('arrow', 16)}</button>` : link.connected ? `<button class="btn btn-primary btn-full" data-suggest="${id}" ${matches.offer ? 'disabled' : ''}>Suggest game ${icon('arrow', 17)}</button>` : `<button class="btn btn-primary btn-full" data-action="pair-first">${icon('link', 17)} Connect a friend</button>`;
    openDialog(`<div class="modal-game" style="--hue:${game.hue};--shade:${game.shade}">${closeButton()}<div class="art-panel"><span class="category-tag">${game.category}</span>${illustration(id)}</div><div class="modal-body"><div class="eyebrow">HOW TO PLAY</div><h2 id="dialog-title">${game.name}</h2><p>${game.how}</p>${action}</div></div>`);
  }
  function openProfile() {
    dialogProfile = { ...own };
    openDialog(`<div class="modal-body">${closeButton()}<div class="eyebrow">PLAYER SETUP</div><h2 id="dialog-title">Your profile</h2><form class="profile-form">
      <label class="field-label" for="nickname">Nickname</label><input class="input" id="nickname" autocomplete="off" maxlength="20" value="${esc(own.name)}">
      <span class="field-label" id="pick-avatar">Avatar</span><div class="avatar-row" role="group" aria-labelledby="pick-avatar">${avatarNames.map((name, i) => `<button type="button" class="avatar-option" data-avatar="${i}" aria-label="${name}" aria-pressed="${own.avatar === i}">${avatar(i, 21)}</button>`).join('')}</div>
      <span class="field-label" id="pick-color">Player color</span><div class="color-row" role="group" aria-labelledby="pick-color">${colors.map((color, i) => `<button type="button" class="color-option" data-color="${i}" style="--swatch:${color}" aria-label="${['Lavender', 'Mint', 'Pink', 'Blue', 'Peach', 'Lime'][i]}" aria-pressed="${color === own.color}"><i></i></button>`).join('')}</div>
      <button class="btn btn-primary btn-full save-profile" type="submit">${icon('check', 16)} Save profile</button></form></div>`);
  }
  function getInvite() {
    const url = new URL(location.href); url.search = ''; url.hash = ''; url.searchParams.set('room', link.room.code); return url.href;
  }
  async function copy(value, message) {
    try {
      if (navigator.clipboard) await navigator.clipboard.writeText(value);
      else {
        const area = document.createElement('textarea'); area.value = value; area.style.cssText = 'position:fixed;opacity:0;'; (modal.open ? modal : root).append(area);
        area.select(); const ok = document.execCommand('copy'); area.remove(); if (!ok) throw new Error();
      }
      toast(message);
    } catch { box('Share this invite', value, `<button class="btn btn-outline" data-close>Close</button>`); }
  }
  async function openQR() {
    const code = link.room.code, invite = getInvite();
    openDialog(`<div class="modal-body">${closeButton()}<div class="eyebrow">PLAYER TWO</div><h2 id="dialog-title">Scan to join</h2><p>Point your friend's phone camera at the QR code to open this room.</p><div class="qr-display" role="img" aria-label="QR invite for room ${code}">Building QR code...</div><div class="qr-code-text">${code}</div><button class="btn btn-primary btn-full" data-action="copy-link">${icon('copy', 16)} Copy invite link</button></div>`);
    const display = $('.qr-display');
    try {
      const { default: qrcode } = await import('./vendor/qrcode.mjs');
      const qr = qrcode(0, 'M'); qr.addData(invite); qr.make();
      display.innerHTML = qr.createSvgTag({ cellSize: 5, margin: 20, scalable: true });
    } catch { display.textContent = 'QR unavailable. Share the link or the room code.'; }
  }
  function openPhoto(data) {
    openDialog(`<div class="modal-body">${closeButton()}<h2 id="dialog-title">Shared picture</h2><img alt="Full size shared picture"><a class="btn btn-primary" download="duo-arcade-photo.jpg">${icon('down', 17)} Save picture</a></div>`, 'photo-modal');
    modal.querySelector('img').src = data; modal.querySelector('a').href = data;
  }
  function startRoom(role, code) {
    resetDuo(); formError = '';
    if (autoProfile) own = profile(role === 0 ? undefined : { name: 'Player 2', avatar: 2, color: colors[1] });
    renderProfile(); link.start(role, code);
  }
  function leaveRoom() {
    link.stop(); resetDuo(); localJoin = ''; formError = ''; roomKey = ''; renderConnection();
    const url = new URL(location.href); if (url.searchParams.has('room')) { url.searchParams.delete('room'); history.replaceState(null, '', url.href); }
  }

  async function loadPlay() {
    const match = matches.match;
    if (!match || mountId === match.id) return;
    mountId = match.id; playScoreKey = ''; resultKey = ''; lastScore = null;
    gameMounted?.dispose?.(); gameMounted = null;
    board.textContent = ''; controls.textContent = ''; gameStatus.textContent = 'Loading court...';
    const info = byId[match.game]; $('[data-play-title]').textContent = info.name; $('[data-play-category]').textContent = info.category;
    try {
      const rules = await loadGame(match.game);
      if (mountId !== match.id) return;
      gameMounted = rules.mount(board, controls, {
        role: link.role, send: (action) => matches.input(action), player: (index) => (index === link.role ? own : other),
        color: playerColor,
        status(text, yours = false) { if (gameStatus.textContent !== text) gameStatus.textContent = text; if (gameStatus.dataset.yourTurn !== String(yours)) gameStatus.dataset.yourTurn = String(yours); },
      });
    } catch (error) { console.error(error); gameStatus.textContent = 'Could not open this game. Return to the lobby to try again.'; }
  }
  function playerColor(index) {
    const value = index === link.role ? own.color : other.color;
    return own.color === other.color && index === 1 ? (value !== colors[1] ? colors[1] : colors[0]) : value;
  }
  function drawPlay() {
    if (viewName !== 'play' || !matches.match) return;
    const next = matches.view();
    const mine = link.role, theirs = 1 - mine, points = next.score;
    const key = JSON.stringify([own, other, points, mine]);
    if (key !== playScoreKey) {
      if (lastScore !== null && next.winner === null && points[mine] > lastScore) feedback.play('point');
      lastScore = points[mine]; playScoreKey = key;
      playPage.style.setProperty('--p0', playerColor(0)); playPage.style.setProperty('--p1', playerColor(1));
      $('[data-score]').innerHTML = `${playerLabel(own, 'You')}<div class="scores"><b style="--score-color:${playerColor(mine)}">${points[mine]}</b><span>VS</span><b style="--score-color:${playerColor(theirs)}">${points[theirs]}</b></div>${playerLabel(other, 'Friend')}`;
    }
    const mask = $('.play-mask');
    mask.hidden = !next.reason && !next.countdown;
    if (!mask.hidden) {
      const top = next.reason ? 'Paused' : String(next.countdown), bottom = next.reason || 'Get ready';
      if (mask.firstElementChild.textContent !== top) mask.firstElementChild.textContent = top;
      if (mask.lastElementChild.textContent !== bottom) mask.lastElementChild.textContent = bottom;
    }
    const result = `${next.winner}:${link.connected}:${matches.offer?.id || ''}`;
    if (result !== resultKey) {
      resultKey = result;
      $('[data-result]').innerHTML = next.winner === null ? '' : `<div class="result-bar"><div class="result-copy"><strong>${next.winner === -1 ? 'Draw!' : next.winner === mine ? 'You win!' : `${esc(other.name)} wins!`}</strong><p>Result saved on this device.</p></div><button class="btn btn-primary" data-action="rematch" ${!link.connected || matches.offer ? 'disabled' : ''}>${icon('refresh', 16)} Rematch</button></div>`;
      renderOffer();
    }
    try { gameMounted?.update(next); }
    catch (error) { console.error(error); gameMounted?.dispose?.(); gameMounted = null; gameStatus.textContent = 'This match could not be displayed.'; }
  }
  const animate = () => { drawPlay(); requestAnimationFrame(animate); };

  root.addEventListener('pointerdown', feedback.unlock, { once: true });
  root.addEventListener('keydown', feedback.unlock, { once: true });
  root.addEventListener('click', feedback.unlock, { once: true });
  root.addEventListener('input', (event) => {
    if (event.target.id === 'room-code-input') { localJoin = cleanCode(event.target.value); event.target.value = localJoin; }
  });
  root.addEventListener('submit', (event) => {
    if (event.target.id === 'join-room') {
      event.preventDefault(); feedback.unlock();
      localJoin = cleanCode(new FormData(event.target).get('code'));
      if (validCode(localJoin)) startRoom(1, localJoin);
      else { formError = 'Enter the six characters from your friend\'s room.'; renderConnection(); $('#room-code-input').focus(); }
    } else if (event.target.classList.contains('profile-form')) {
      event.preventDefault();
      own = profile({ ...dialogProfile, name: $('#nickname').value }, `Player ${link.role + 1}`); autoProfile = false;
      store('profile', own); link.send({ t: 'profile', value: own }); modal.close(); renderProfile(); renderConnection(); toast('Profile saved.');
    }
  });
  modal.addEventListener('click', (event) => { if (event.target === modal) { const rect = modal.getBoundingClientRect(); if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) modal.close(); } });
  root.addEventListener('click', (event) => {
    const button = event.target.closest('button'); if (!button || button.disabled) return;
    if (button.hasAttribute('data-close')) { if (modal.open) modal.close(); }
    const { view, action, game, suggest, reply, offer, avatar: pickAvatar, color: pickColor, category: pickCategory } = button.dataset;
    if (view) showView(view);
    if (pickCategory != null) { category = Number(pickCategory); renderLibrary(); }
    if (game) gameDialog(game);
    if (suggest && matches.suggest(suggest)) { modal.close(); feedback.play('tap'); }
    if (reply) matches.answer(offer, reply === 'yes');
    if (pickAvatar != null) { dialogProfile.avatar = Number(pickAvatar); for (const item of $$('[data-avatar]')) item.setAttribute('aria-pressed', String(item === button)); }
    if (pickColor != null) { dialogProfile.color = colors[Number(pickColor)]; for (const item of $$('[data-color]')) item.setAttribute('aria-pressed', String(item === button)); }
    switch (action) {
      case 'profile': openProfile(); break;
      case 'mute': feedback.toggle(); renderMute(); break;
      case 'create-room': feedback.unlock(); startRoom(0); break;
      case 'retry': link.retry(); break;
      case 'leave-room':
        if (link.connected) box('Leave the room?', 'This ends the connection and clears this private chat.', '<button class="btn btn-primary" data-close data-action="confirm-room">Leave room</button><button class="btn btn-quiet" data-close>Stay here</button>');
        else leaveRoom();
        break;
      case 'confirm-room': leaveRoom(); break;
      case 'copy-code': if (link.room) copy(link.room.code, 'Room code copied.'); break;
      case 'copy-link': if (link.room) copy(getInvite(), 'Invite link copied.'); break;
      case 'share': if (link.room) navigator.share({ title: 'Duo Arcade 2', text: 'Join my arcade room', url: getInvite() }).catch((error) => { if (error.name !== 'AbortError') copy(getInvite(), 'Invite link copied.'); }); break;
      case 'qr': if (link.room) openQR(); break;
      case 'pair-first':
        modal.close(); showView('lobby', false);
        (roomBody.querySelector('[data-action="create-room"]') || $('#room-panel')).focus({ preventScroll: true }); $('#room-panel').scrollIntoView({ block: 'center', behavior: 'smooth' });
        break;
      case 'how': if (matches.match) gameDialog(matches.match.game, true); break;
      case 'leave-game':
        if (matches.match?.winner === null && link.connected) box('End this match?', 'This returns both players to the lobby. Unfinished games do not count in the record.', '<button class="btn btn-primary" data-close data-action="confirm-game">End match</button><button class="btn btn-quiet" data-close>Keep playing</button>');
        else showView('lobby');
        break;
      case 'confirm-game': matches.abandon(); showView('lobby'); break;
      case 'rematch': if (matches.match) matches.suggest(matches.match.game); break;
      case 'chat':
        chat.show(!chat.open);
        if (chat.open) requestAnimationFrame(() => $('#room-chat').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth', block: 'nearest' }));
        break;
    }
  });

  renderProfile(); renderMute(); renderLibrary(); renderChatButtons(false, 0); showView('lobby', false); renderConnection(); requestAnimationFrame(animate);
  const savedSession = read('session', null, true);
  if (validCode(localJoin) && savedSession?.code !== localJoin) startRoom(1, localJoin);
  else if (link.restore()) {
    if (autoProfile && link.role === 1) { own = profile({ name: 'Player 2', avatar: 2, color: colors[1] }); renderProfile(); renderConnection(); }
    matches.restore();
  } else if (validCode(localJoin)) startRoom(1, localJoin);
}