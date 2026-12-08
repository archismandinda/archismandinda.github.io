// Reels pilot: one full-screen story per card, swipe up for the next.
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const app = $('.app'), feed = $('.feed'), reels = $$('.reel');
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

// progress segments, one per reel
const segs = $('.segs');
segs.innerHTML = reels.map(() => '<i></i>').join('');
const bars = $$('i', segs);

// which reel is on screen
let cur = reels[0];
const liked = new Set();
const rail = $('.rail'), likeBtn = $('[data-act="like"]', rail);
function activate(r) {
  cur = r;
  const i = reels.indexOf(r);
  reels.forEach(x => x.classList.toggle('on', x === r));
  bars.forEach((b, j) => b.style.setProperty('--f', j <= i ? 1 : 0));
  app.classList.toggle('end', r.id === 'contact');
  likeBtn.setAttribute('aria-pressed', liked.has(r.id));
  if (r.id !== 'contact') history.replaceState(null, '', '#' + r.id);
}
const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) activate(e.target); }), { root: feed, threshold: 0.6 });
reels.forEach(r => io.observe(r));

// open on the reel in the link, if any
const start = location.hash && document.getElementById(location.hash.slice(1));
if (start && start.classList.contains('reel')) feed.scrollTop = start.offsetTop;
activate(start && start.classList.contains('reel') ? start : reels[0]);
feed.focus({ preventScroll: true });

const goTo = id => document.getElementById(id).scrollIntoView({ behavior: calm ? 'auto' : 'smooth' });
$$('[data-go]').forEach(a => a.addEventListener('click', e => { e.preventDefault(); closeDemo(); goTo(a.dataset.go); }));

// hero word, same rhythm as the big site
{
  const words = ['tap', 'swipe', 'gift', 'share', 'binge'], rot = $('.rot');
  let wi = 0;
  setInterval(() => {
    wi = (wi + 1) % words.length;
    rot.classList.add('out');
    setTimeout(() => {
      rot.textContent = words[wi];
      rot.classList.replace('out', 'pre');
      rot.offsetWidth;
      rot.classList.remove('pre');
    }, 320);
  }, 2400);
}

// toast
const toastEl = $('.toast');
let toastT;
function toast(m) { toastEl.textContent = m; toastEl.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => toastEl.classList.remove('show'), 1800); }

// like (rail button or double tap)
function like(on = !liked.has(cur.id)) {
  on ? liked.add(cur.id) : liked.delete(cur.id);
  likeBtn.setAttribute('aria-pressed', on);
  if (on && navigator.vibrate) navigator.vibrate(12);
}
rail.addEventListener('click', async e => {
  const b = e.target.closest('[data-act]');
  if (!b) return;
  const act = b.dataset.act;
  if (act === 'like') like();
  if (act === 'talk') goTo('contact');
  if (act === 'share') {
    // share the matching section of the full site
    const url = new URL('./#' + (cur.id === 'hero' ? '' : cur.id), location.href).href.replace(/#$/, '');
    const title = cur.dataset.name ? `${cur.dataset.name} · Archisman Dinda` : 'Archisman Dinda · Product Manager';
    try {
      if (navigator.share) await navigator.share({ title, url });
      else { await navigator.clipboard.writeText(url); toast('Link copied'); }
    } catch (err) { /* share sheet dismissed */ }
  }
});

let lastTap = 0, lastX = 0, lastY = 0;
feed.addEventListener('pointerup', e => {
  if (e.target.closest('button, a, .detail, .demo')) return;
  const t = performance.now();
  if (t - lastTap < 320 && Math.hypot(e.clientX - lastX, e.clientY - lastY) < 40) {
    like(true);
    const r = app.getBoundingClientRect();
    const h = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    h.setAttribute('class', 'heart'); h.setAttribute('viewBox', '0 0 24 24'); h.innerHTML = '<use href="#i-heart"/>';
    h.style.left = e.clientX - r.left + 'px'; h.style.top = e.clientY - r.top + 'px';
    app.appendChild(h); setTimeout(() => h.remove(), 950);
    lastTap = 0;
  } else { lastTap = t; lastX = e.clientX; lastY = e.clientY; }
});

// more / less
$$('[data-more]').forEach(b => b.addEventListener('click', () => {
  const d = $('.detail', b.closest('.reel'));
  d.hidden = !d.hidden;
  b.textContent = d.hidden ? 'More' : 'Less';
}));

// tap-to-try sheets
let openDemo = null;
function closeDemo() {
  if (!openDemo) return;
  openDemo.hidden = true; openDemo = null;
  feed.classList.remove('locked'); app.classList.remove('demo-open');
}
$$('.demo').forEach(d => {
  const x = document.createElement('button');
  x.className = 'x'; x.setAttribute('aria-label', 'Close'); x.textContent = '×';
  x.addEventListener('click', closeDemo);
  d.prepend(x);
  // swipe the sheet down to close
  let y0 = null;
  d.addEventListener('touchstart', e => { y0 = e.touches[0].clientY; }, { passive: true });
  d.addEventListener('touchend', e => { if (y0 != null && e.changedTouches[0].clientY - y0 > 60) closeDemo(); y0 = null; });
});
$$('[data-try]').forEach(b => b.addEventListener('click', () => {
  closeDemo();
  openDemo = $('.demo', b.closest('.reel'));
  openDemo.hidden = false;
  feed.classList.add('locked'); app.classList.add('demo-open');
}));
addEventListener('keydown', e => { if (e.key === 'Escape') closeDemo(); });
feed.addEventListener('scroll', () => { if (openDemo && !openDemo.closest('.reel').classList.contains('on')) closeDemo(); }, { passive: true });

// Sony: publish a title end to end
{
  const d = $('.demo.pub'), steps = $$('.steps li', d), go = $('.go', d), note = $('.demo-note', d);
  const wait = ms => new Promise(r => setTimeout(r, ms));
  go.addEventListener('click', async () => {
    if (go.textContent === 'Reset') { steps.forEach(s => s.classList.remove('done')); note.textContent = ''; go.textContent = 'Publish'; return; }
    go.disabled = true;
    const say = ['Metadata, video, images, subtitles: all complete', 'Quality check passed', 'Rights and DRM applied', 'Live on every app'];
    for (let i = 0; i < steps.length; i++) {
      steps[i].classList.add('done');
      note.textContent = say[i - 1] || 'Draft saved';
      await wait(calm ? 0 : 520);
    }
    note.textContent = 'Live. Publishing a title now takes 5–10 min, down from 20–30.';
    go.disabled = false; go.textContent = 'Reset';
  });
}

// Moj: send gifts, tap fast for a combo
{
  const d = $('.demo.gift'), stage = $('.gift-stage', d), comboEl = $('.combo', d);
  let combo = 0, comboT;
  $$('[data-g]', d).forEach(b => b.addEventListener('click', () => {
    const s = document.createElement('span');
    s.textContent = b.dataset.g;
    if (b.dataset.g === '🦁') s.className = 'lion';
    s.style.left = 20 + Math.random() * 60 + '%';
    s.style.setProperty('--dx', (Math.random() * 60 - 30).toFixed(0) + 'px');
    stage.appendChild(s); setTimeout(() => s.remove(), 2300);
    combo++; clearTimeout(comboT);
    comboT = setTimeout(() => { combo = 0; comboEl.textContent = ''; }, 1400);
    if (combo > 1) { comboEl.textContent = `x${combo} combo`; comboEl.classList.remove('bump'); comboEl.offsetWidth; comboEl.classList.add('bump'); }
    if (combo === 10) toast('x10. Moj gifting reached $1M in gross volume');
    if (navigator.vibrate) navigator.vibrate(8);
  }));
}
