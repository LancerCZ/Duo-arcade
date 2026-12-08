import { icon, token } from './ui.js';

const maxSide = 960;
const maxBytes = 170 * 1024;
const maxText = 500;
const chunkSize = 8000;
const maxEncoded = Math.ceil(maxBytes / 3) * 4;
const jpegPrefix = 'data:image/jpeg;base64,';
const emojis = [['\u{1F604}', 'Smile'], ['\u{1F602}', 'Laugh'], ['\u{1F44D}', 'Thumbs up'], ['\u{1F525}', 'Fire'], ['\u{2764}\u{FE0F}', 'Heart'], ['\u{1F389}', 'Party'], ['\u{1F440}', 'Eyes'], ['\u{1F62E}', 'Wow']];
const reactions = [2, 3, 4, 5];
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const cleanText = (str) => typeof str === 'string' ? str.replace(/[\x00-\x08\x0b-\x1f\x7f]/g, '').slice(0, maxText).trim() : '';
const encodedPattern = /^[A-Za-z0-9+/]+={0,2}$/;
const idPattern = /^[0-9a-f]{20}$/;

function isSmallJpeg(encoded) {
  if (!encoded || encoded.length > maxEncoded || !encodedPattern.test(encoded)) return false;
  try {
    const jpeg = atob(encoded);
    const byte = (i) => jpeg.charCodeAt(i);
    const word = (i) => byte(i) * 256 + byte(i + 1);
    if (jpeg.length > maxBytes || word(0) !== 0xffd8 || word(jpeg.length - 2) !== 0xffd9) return false;
    for (let i = 2; i + 7 < jpeg.length;) {
      if (byte(i++) !== 255) return false;
      while (byte(i) === 255 && i < jpeg.length) i++;
      const marker = byte(i++), length = word(i);
      if ([0xc0, 0xc1, 0xc2].includes(marker)) return length >= 8 && Math.max(word(i + 3), word(i + 5)) <= maxSide && Math.min(word(i + 3), word(i + 5)) > 0;
      if (length < 2 || i + length > jpeg.length || marker === 0xda) return false;
      i += length;
    }
  } catch { return false; }
  return false;
}

async function previewPhoto(file) {
  if (!file || !/^image\/(jpeg|png|webp|gif|avif|heic|heif|bmp)$/i.test(file.type)) throw new Error('Choose a supported raster image, such as a JPEG or PNG.');
  if (file.size > 16 * 1024 * 1024) throw new Error('Choose a picture smaller than 16 MB.');
  const image = new Image();
  const local = URL.createObjectURL(file);
  try {
    image.src = local;
    await image.decode();
    const canvas = document.createElement('canvas');
    let scale = Math.min(1, maxSide / Math.max(image.naturalWidth, image.naturalHeight));
    for (let round = 0; round < 4; round++, scale *= .73) {
      canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
      canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
      const ctx = canvas.getContext('2d', { alpha: false });
      ctx.fillStyle = '#f7f2fc'; ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
      for (const quality of [.78, .6, .45]) {
        const encoded = canvas.toDataURL('image/jpeg', quality).slice(jpegPrefix.length);
        if (isSmallJpeg(encoded)) return encoded;
      }
    }
    throw new Error('Could not compress this picture.');
  } finally { URL.revokeObjectURL(local); }
}

const emojiButtons = (list, attr) => list.map((index) => `<button type="button" class="emoji-button" ${attr}="${index}" aria-label="${emojis[index][1]}">${emojis[index][0]}</button>`).join('');

export function createChat(panel, options) {
  const { link, getProfile, notify, toast, onPhoto, onReaction } = options;
  let unread = 0, open = false, draft = '', receiving = null, uploading = null;
  let typing = false, sentTyping = 0, stopAt, hideAt, sendReactionAt = 0, receivedReactionAt = 0;
  let fileGeneration = 0, messageAt = 0, lastPhotoAt = 0;
  panel.innerHTML = `
    <header class="chat-head">${icon('chat', 19)}<div><h2>Room chat</h2><p data-chat-status>Connect a friend to start a private chat.</p></div><button class="icon-button" type="button" data-chat-close aria-label="Close chat">${icon('close', 16)}</button></header>
    <ol class="chat-messages" role="log" aria-label="Chat messages"><li class="chat-empty">Nothing here yet. Say hi!</li></ol>
    <p class="typing" aria-live="polite"></p>
    <div class="chat-draft" hidden><img alt="Picture preview"><span>Picture ready to send</span><button class="btn btn-quiet" data-remove-photo>Remove</button><button class="btn btn-primary" data-send-photo>Send picture</button></div>
    <div class="emoji-tray" hidden>${emojiButtons(emojis.map((_, i) => i), 'data-emoji')}</div>
    <form class="chat-form">
      <button type="button" class="icon-button" data-chat-emoji aria-label="Choose emoji" aria-expanded="false">${icon('smile', 17)}</button>
      <input class="input" aria-label="Chat message" placeholder="Say something..." maxlength="500" enterkeyhint="send" autocomplete="off">
      <button type="button" class="icon-button" data-gallery aria-label="Attach from gallery">${icon('image', 17)}</button>
      <button type="button" class="icon-button" data-camera aria-label="Take a picture">${icon('camera', 17)}</button>
      <button type="submit" class="btn btn-primary" aria-label="Send message">${icon('send', 16)}</button>
      <input type="file" accept="image/*" data-pick-gallery hidden><input type="file" accept="image/*" capture="environment" data-pick-camera hidden>
    </form>
    <div class="chat-extras"><small>QUICK REACTIONS</small>${emojiButtons(reactions, 'data-react')}</div>`;
  const get = (selector) => panel.querySelector(selector);
  const status = get('[data-chat-status]'), field = get('.chat-form .input'), list = get('.chat-messages'), typeLabel = get('.typing');
  const form = get('.chat-form'), tray = get('.emoji-tray'), photoDraft = get('.chat-draft');

  function add(value, mine, isPhoto = false) {
    list.querySelector('.chat-empty')?.remove();
    const item = document.createElement('li');
    item.className = `chat-message${mine ? ' mine' : ''}`;
    const name = document.createElement('small');
    name.textContent = mine ? 'You' : getProfile().name;
    item.append(name);
    if (isPhoto) {
      const button = document.createElement('button');
      button.className = 'chat-picture'; button.type = 'button'; button.setAttribute('aria-label', 'View picture');
      const img = document.createElement('img');
      img.src = jpegPrefix + value; img.alt = 'Picture shared in chat';
      button.append(img); item.append(button);
      button.addEventListener('click', () => onPhoto(img.src));
    } else {
      const bubble = document.createElement('div');
      bubble.className = 'bubble'; bubble.textContent = value;
      item.append(bubble);
    }
    list.append(item);
    while (list.children.length > 70) list.firstElementChild.remove();
    if (open) list.scrollTop = list.scrollHeight;
    else if (!mine) { unread++; notify(open, unread); }
  }
  function sendTyping(value) {
    clearTimeout(stopAt);
    if (value) {
      const now = performance.now();
      if ((!typing || now - sentTyping > 1000) && link.send({ t: 'typing', v: true })) { typing = true; sentTyping = now; }
      stopAt = setTimeout(() => sendTyping(false), 1900);
    } else if (typing) { typing = false; link.send({ t: 'typing', v: false }); }
  }
  function photoPreview(value) {
    draft = value; photoDraft.hidden = !value;
    if (value) photoDraft.querySelector('img').src = jpegPrefix + value;
    else photoDraft.querySelector('img').removeAttribute('src');
  }
  async function choose(input) {
    const file = input.files?.[0]; input.value = '';
    if (!file || !link.connected) return;
    const current = ++fileGeneration;
    try {
      const value = await previewPhoto(file);
      if (current === fileGeneration) { photoPreview(value); photoDraft.querySelector('button:last-child').focus(); }
    } catch (error) { if (current === fileGeneration) toast(error.message || 'Cannot read this picture.'); }
  }
  async function sendPhoto() {
    if (!draft || !link.connected || uploading) return;
    const id = token(), encoded = draft, started = performance.now();
    const total = Math.ceil(encoded.length / chunkSize);
    const sendButton = get('[data-send-photo]');
    let timer;
    try {
      sendButton.disabled = true; sendButton.textContent = 'Sending...';
      const acknowledged = new Promise((resolve) => { uploading = { id, resolve }; timer = setTimeout(() => resolve(false), 10500); });
      if (!link.send({ t: 'photo-start', id, total, len: encoded.length })) throw new Error();
      for (let i = 0; i < total; i++) {
        while (link.buffered > 64000 && performance.now() - started < 7000 && link.connected) await wait(35);
        if (uploading?.id !== id || performance.now() - started > 7000 || !link.send({ t: 'photo-part', id, i, data: encoded.slice(i * chunkSize, (i + 1) * chunkSize) })) throw new Error();
        if (i + 1 < total) await wait(14);
      }
      if (!await acknowledged) throw new Error();
      if (uploading?.id === id) { add(encoded, true, true); photoPreview(''); options.sent(); }
    } catch { if (uploading?.id === id) toast('Picture did not finish sending. Try again when connected.'); }
    finally {
      clearTimeout(timer);
      if (uploading?.id === id) uploading = null;
      sendButton.textContent = 'Send picture'; sendButton.disabled = !link.connected;
    }
  }
  function show(value) {
    open = value; panel.hidden = !value;
    if (open) { unread = 0; requestAnimationFrame(() => { list.scrollTop = list.scrollHeight; }); }
    else sendTyping(false);
    notify(open, unread);
  }
  get('[data-chat-close]').addEventListener('click', () => { show(false); options.closed?.(); });
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const v = cleanText(field.value);
    if (!v || !link.send({ t: 'chat', v })) return;
    add(v, true); field.value = ''; sendTyping(false); options.sent();
  });
  field.addEventListener('input', () => sendTyping(Boolean(field.value.trim())));
  field.addEventListener('blur', () => sendTyping(false));
  for (const kind of ['gallery', 'camera']) {
    const input = get(`[data-pick-${kind}]`);
    get(`[data-${kind}]`).addEventListener('click', () => input.click());
    input.addEventListener('change', () => choose(input));
  }
  get('[data-send-photo]').addEventListener('click', sendPhoto);
  get('[data-remove-photo]').addEventListener('click', () => { fileGeneration++; photoPreview(''); });
  get('[data-chat-emoji]').addEventListener('click', (event) => {
    tray.hidden = !tray.hidden; event.currentTarget.setAttribute('aria-expanded', String(!tray.hidden));
  });
  panel.addEventListener('click', (event) => {
    const emoji = event.target.closest('[data-emoji]');
    if (emoji && link.connected) {
      field.setRangeText(emojis[Number(emoji.dataset.emoji)][0], field.selectionStart, field.selectionEnd, 'end');
      sendTyping(true); field.focus();
    }
    const reaction = event.target.closest('[data-react]');
    if (reaction && performance.now() > sendReactionAt + 400) {
      const i = Number(reaction.dataset.react);
      if (link.send({ t: 'reaction', i })) { sendReactionAt = performance.now(); onReaction(emojis[i][0]); }
    }
  });
  return {
    show, get open() { return open; },
    update() {
      status.textContent = link.connected ? 'Peer to peer. Chat is not saved.' : 'Connect a friend to start a private chat.';
      for (const control of [...panel.querySelectorAll('.chat-form :is(button,input),[data-react],[data-emoji]'), get('[data-send-photo]')]) control.disabled = !link.connected || (Boolean(uploading) && control.hasAttribute('data-send-photo'));
      if (!link.connected) { typeLabel.textContent = ''; receiving = null; uploading?.resolve(false); }
    },
    reset() {
      receiving = null; uploading?.resolve(false); uploading = null; unread = 0;
      fileGeneration++; photoPreview(''); field.value = ''; typeLabel.textContent = '';
      list.innerHTML = '<li class="chat-empty">Nothing here yet. Say hi!</li>';
      notify(open, unread);
    },
    receive(packet) {
      const now = performance.now();
      if (packet.t === 'chat') {
        const value = cleanText(packet.v);
        if (value && (!messageAt || now - messageAt > 85)) { messageAt = now; add(value, false); typeLabel.textContent = ''; }
      } else if (packet.t === 'typing' && typeof packet.v === 'boolean') {
        clearTimeout(hideAt); typeLabel.textContent = packet.v ? `${getProfile().name} is typing...` : '';
        if (packet.v) hideAt = setTimeout(() => { typeLabel.textContent = ''; }, 2800);
      } else if (packet.t === 'reaction' && reactions.includes(packet.i) && (!receivedReactionAt || now - receivedReactionAt > 360)) {
        receivedReactionAt = now; onReaction(emojis[packet.i][0]);
      } else if (packet.t === 'photo-start') {
        if (receiving && receiving.expires >= now) return;
        if ((lastPhotoAt && now - lastPhotoAt < 600) || typeof packet.id !== 'string' || !idPattern.test(packet.id) || !Number.isInteger(packet.len) || packet.len < 4 || packet.len > maxEncoded || packet.total !== Math.ceil(packet.len / chunkSize)) return;
        receiving = { id: packet.id, len: packet.len, total: packet.total, parts: [], expires: now + 10300 }; lastPhotoAt = now;
      } else if (packet.t === 'photo-part' && receiving?.id === packet.id) {
        const { len, total, parts, expires } = receiving;
        if (now > expires || packet.i !== parts.length || typeof packet.data !== 'string' || packet.data.length !== Math.min(chunkSize, len - chunkSize * packet.i) || !encodedPattern.test(packet.data)) { receiving = null; return; }
        parts.push(packet.data);
        if (parts.length === total) {
          const encoded = parts.join(''); receiving = null;
          if (isSmallJpeg(encoded)) {
            const verifier = new Image(); verifier.src = jpegPrefix + encoded;
            const sender = link.room?.partner;
            verifier.decode().then(() => {
              if (link.connected && link.room?.partner === sender) { add(encoded, false, true); link.send({ t: 'photo-ack', id: packet.id }); }
            }).catch(() => {});
          }
        }
      } else if (packet.t === 'photo-ack' && uploading?.id === packet.id) uploading.resolve(true);
    },
  };
}