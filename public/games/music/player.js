import { tracks } from './tracks.js';

const player = document.querySelector('#music');
const get = (selector) => player.querySelector(selector);
const modes = Array.from(player.querySelectorAll('.tabs button'));
const seek = get('#seek');
const counter = get('#counter');
const play = get('#play');
const loop = get('#loop');
const cover = get('#art');
const note = get('#track-note');
const canvas = get('canvas');
const ctx = canvas.getContext('2d');
const audio = new Audio();
audio.preload = 'none';

let index = 0;
let mode = 0;
let frame;
let bars = [];
let position = 0;
const recording = () => tracks[index].recordings[mode];
const clock = (s) => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');

const rows = tracks.map((track, i) => {
  const li = document.createElement('li');
  const btn = document.createElement('button');
  btn.className = 'track';
  btn.innerHTML = `
    <span class="num" aria-hidden="true"><i>${['I', 'II', 'III', 'IV', 'V', 'VI'][i]}</i>
      <span class="bars"><u></u><u></u><u></u><u></u></span>
    </span>
    <span><b>${track.title}</b><small>${track.game}</small></span>
    <time></time>`;
  btn.addEventListener('click', () => select(i, true));
  li.append(btn);
  get('ol').append(li);
  return btn;
});

// The saved waveform lets the whole library render before anyone downloads audio.
function layout() {
  const density = Math.min(window.devicePixelRatio || 1, 2);
  const width = canvas.clientWidth;
  canvas.width = Math.round(width * density);
  canvas.height = Math.round(canvas.clientHeight * density);
  const data = recording().wave;
  const count = Math.max(16, Math.min(data.length, Math.floor(width / 3.7)));
  const span = canvas.width / count;
  bars = Array.from({ length: count }, (_, i) => {
    const batch = data.slice(
      Math.floor((i * data.length) / count),
      Math.floor(((i + 1) * data.length) / count),
    );
    const average = batch.reduce((a, b) => a + b, 0) / batch.length;
    const height = Math.max(3, 0.009 * canvas.height * (0.8 * average + 0.2 * Math.max(...batch)));
    return [i * span, (canvas.height - height) * 0.5, span * 0.64, height];
  });
  draw();
}

function draw() {
  const t = audio.readyState ? audio.currentTime : position;
  const duration = recording().seconds;
  const progress = Math.min(1, t / duration);
  seek.value = t;
  const label = clock(t) + ' / ' + clock(Math.round(duration));
  if (counter.textContent !== label) {
    counter.textContent = label;
    seek.setAttribute('aria-valuetext', label);
  }
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  bars.forEach((dims, i) => {
    ctx.fillStyle = i / bars.length < progress ? '#f4ba68' : '#708890';
    ctx.fillRect(...dims);
  });
  ctx.fillStyle = '#ffe4b4';
  ctx.fillRect(
    Math.floor(progress * (canvas.width - 2)),
    canvas.height * 0.055,
    Math.max(2, window.devicePixelRatio),
    canvas.height * 0.89,
  );
}

function tick() {
  draw();
  if (!audio.paused) frame = requestAnimationFrame(tick);
}

function sync() {
  cancelAnimationFrame(frame);
  const active = !audio.paused;
  play.setAttribute('aria-pressed', String(active));
  play.setAttribute('aria-label', active ? 'Pauza' : 'Pusti');
  player.classList.toggle('sounds', active);
  tick();
}

function describe() {
  note.classList.remove('error');
  note.textContent = mode ? 'Snimak iz igre s muzikom i zvučnim efektima.' : tracks[index].about;
}

function start() {
  describe();
  // Don't even assign the URL until the listener asks to play a track.
  if (!audio.hasAttribute('src') || audio.error) {
    audio.src = new URL(recording().file, import.meta.url);
    if (position) audio.currentTime = position;
  }
  audio.play().catch((e) => {
    if (e.name === 'AbortError') return;
    note.classList.add('error');
    note.textContent = 'Snimak se ne može pustiti. Pokušaj ponovo.';
    sync();
  });
}

function select(next, autoplay) {
  index = next;
  audio.pause();
  position = 0;
  if (audio.hasAttribute('src')) {
    audio.removeAttribute('src');
    audio.load();
  }
  const track = tracks[index];
  rows.forEach((button, i) => button.setAttribute('aria-current', String(i === index)));
  cover.src = track.slug + '.webp';
  cover.alt = track.game + ' · Crna Gora 1876';
  get('h3').textContent = track.title;
  seek.max = recording().seconds;
  describe();
  layout();
  if (autoplay) start();
  sync();
}

function choose(next) {
  mode = next;
  modes.forEach((button, i) => button.setAttribute('aria-pressed', String(i === mode)));
  rows.forEach((button, i) => {
    button.querySelector('time').textContent = clock(Math.round(tracks[i].recordings[mode].seconds));
  });
  get('#total').textContent = clock(
    Math.round(tracks.reduce((sum, track) => sum + track.recordings[mode].seconds, 0)),
  );
  select(index, !audio.paused);
}

modes.forEach((button, i) =>
  button.addEventListener('click', () => {
    if (mode !== i) choose(i);
  }),
);
play.addEventListener('click', () => {
  if (audio.paused) start();
  else audio.pause();
  sync();
});
loop.addEventListener('click', () => {
  audio.loop = !audio.loop;
  loop.setAttribute('aria-pressed', String(audio.loop));
});
get('#prev').addEventListener('click', () => select((index + tracks.length - 1) % tracks.length, true));
get('#next').addEventListener('click', () => select((index + 1) % tracks.length, true));
seek.addEventListener('input', () => {
  position = Number(seek.value);
  if (audio.hasAttribute('src')) audio.currentTime = position;
  draw();
});
audio.addEventListener('pause', sync);
audio.addEventListener('play', sync);
audio.addEventListener('seeked', draw);
audio.addEventListener('loadedmetadata', draw);
audio.addEventListener('ended', () => {
  const next = (index + 1) % tracks.length;
  select(next, next !== 0);
});
window.addEventListener('pagehide', () => audio.pause());
player.hidden = false;
choose(0);
new ResizeObserver(layout).observe(canvas);
if (location.hash === '#music') player.scrollIntoView({ behavior: 'instant' });
