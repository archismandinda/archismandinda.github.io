// Reels: one full-screen story per card, swipe up for the next.
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const app = $('.app'), feed = $('.feed'), reels = $$('.reel');
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const EMAIL = 'archismandinda@gmail.com';
const RAIL_ON = new Set(['hero', 'sony', 'subscriptions', 'gifting', 'comments', 'creators', 'takatak', 'musigma', 'tripcash']);

// progress segments, one per reel
const segs = $('.segs');
segs.innerHTML = reels.map(() => '<i></i>').join('');
const bars = $$('i', segs);

// the URL follows the reel on screen; the first reel keeps a clean address
const setUrl = id => history.replaceState(null, '', id === 'hero' ? location.pathname : '#' + id);

let cur = reels[0];
const liked = new Set();
const rail = $('.rail'), likeBtn = $('[data-act="like"]', rail);
function activate(r) {
  if (r === cur && r.classList.contains('on')) return;
  cur = r;
  const i = reels.indexOf(r);
  reels.forEach(x => x.classList.toggle('on', x === r));
  bars.forEach((b, j) => { b.style.setProperty('--f', j <= i ? 1 : 0); b.classList.toggle('now', j === i); });
  app.classList.toggle('no-rail', !RAIL_ON.has(r.id));
  likeBtn.setAttribute('aria-pressed', liked.has(r.id));
  setUrl(r.id);
}
const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) activate(e.target); }), { root: feed, threshold: 0.6 });
reels.forEach(r => io.observe(r));

// open on the reel in the link, if any
const start = location.hash && document.getElementById(location.hash.slice(1));
const first = start && start.classList.contains('reel') ? start : reels[0];
feed.scrollTop = first.offsetTop;
activate(first);
feed.focus({ preventScroll: true });

const goTo = id => document.getElementById(id).scrollIntoView({ behavior: calm ? 'auto' : 'smooth' });
document.addEventListener('click', e => {
  const a = e.target.closest('[data-go]');
  if (!a) return;
  e.preventDefault(); closeAll(); goTo(a.dataset.go);
});
// AD: back to the first reel with a clean address, same as the big site
$('[data-home]').addEventListener('click', e => { e.preventDefault(); closeAll(); goTo('hero'); setUrl('hero'); });

// hero word: same words and rhythm as the big site; it has a line of its own, so nothing moves
{
  const words = ['tap', 'swipe', 'gift', 'share', 'binge'], rot = $('.rotator');
  let wi = 0;
  setInterval(() => {
    if (document.hidden || !reels[0].classList.contains('on')) return;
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
const toastEl = $('.toast'), toastT$ = $('.toast-t');
let toastT;
function toast(m) { toastT$.textContent = m; toastEl.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => toastEl.classList.remove('show'), 2200); }

// like (rail or double tap), share, talk
function like(on = !liked.has(cur.id)) {
  on ? liked.add(cur.id) : liked.delete(cur.id);
  likeBtn.setAttribute('aria-pressed', on);
  if (on && navigator.vibrate) try { navigator.vibrate(12); } catch (e) { /* not allowed */ }
}
rail.addEventListener('click', async e => {
  const b = e.target.closest('[data-act]');
  if (!b) return;
  const act = b.dataset.act;
  if (act === 'like') like();
  if (act === 'talk') goTo('contact');
  if (act === 'share') {
    const url = new URL(cur.id === 'hero' ? './' : './#' + cur.id, location.href).href;
    const title = cur.dataset.name ? `${cur.dataset.name} · Archisman Dinda` : 'Archisman Dinda · Product Manager';
    try {
      if (navigator.share) await navigator.share({ title, url });
      else { await navigator.clipboard.writeText(url); toast('Link copied'); }
    } catch (err) { /* share sheet dismissed */ }
  }
});

let lastTap = 0, lastX = 0, lastY = 0;
feed.addEventListener('pointerup', e => {
  if (e.target.closest('button, a, .how-cards') || !RAIL_ON.has(cur.id)) return;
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

// overlays: the prototype and the full story
const proto = $('.proto'), frame = $('iframe', proto), story = $('.story');
let protoId = null;
function lock(on) { feed.classList.toggle('locked', on); app.classList.toggle('no-rail', on || !RAIL_ON.has(cur.id)); }
function closeProto() {
  if (proto.hidden) return;
  if (calm) { proto.hidden = true; lock(false); feed.focus({ preventScroll: true }); return; }
  proto.classList.add('closing');
  setTimeout(() => { proto.hidden = true; proto.classList.remove('closing'); lock(false); feed.focus({ preventScroll: true }); }, 330);
}
function closeStory() { if (!story.hidden) { story.hidden = true; lock(false); } }
function closeAll() { closeProto(); closeStory(); }

function accentOf(reel, el) { el.style.cssText = reel.getAttribute('style'); }

$$('[data-try]').forEach(b => b.addEventListener('click', () => {
  const reel = b.closest('.reel');
  accentOf(reel, proto);
  $('.case-no', proto).textContent = $('.case-no', reel).textContent;
  if (protoId !== reel.id) {
    protoId = reel.id;
    frame.classList.remove('ready');
    frame.src = `index.html?embed=${reel.id}`;
  }
  proto.hidden = false; lock(true);
}));
frame.addEventListener('load', () => {
  frame.classList.add('ready');
  // finishing a flow inside the prototype earns its badge; say so here
  try { frame.contentDocument.addEventListener('earn', () => toast('Flow finished. Badge earned ✦')); } catch (e) { /* cross-origin preview */ }
});
// close: ×, Escape, or pull the bar down
$('[data-close]', proto).addEventListener('click', closeProto);
{
  let y0 = null;
  const bar = $('.proto-bar');
  bar.addEventListener('touchstart', e => { y0 = e.touches[0].clientY; }, { passive: true });
  bar.addEventListener('touchend', e => { if (y0 != null && e.changedTouches[0].clientY - y0 > 50) closeProto(); y0 = null; });
}

// full story: the long copy lives once, in the big site, and is read from there
let site = null;
const getSite = () => site || (site = fetch('index.html').then(r => r.text()).then(t => new DOMParser().parseFromString(t, 'text/html')));
$$('[data-more]').forEach(b => b.addEventListener('click', async () => {
  const reel = b.closest('.reel'), sheet = $('.story-sheet', story);
  accentOf(reel, story);
  $('.case-no', sheet).textContent = $('.case-no', reel).textContent;
  $('h3', sheet).textContent = $('h3', reel).textContent;
  $('dl', sheet).innerHTML = '';
  story.hidden = false; lock(true); sheet.scrollTop = 0;
  try {
    const doc = await getSite();
    const dl = doc.querySelector(`#${reel.id} dl`);
    if (dl && !story.hidden) $('dl', sheet).innerHTML = dl.innerHTML;
  } catch (e) { $('dl', sheet).innerHTML = '<dd>Couldn’t load the full story. Open the full site for it.</dd>'; }
}));
$('[data-close]', story).addEventListener('click', closeStory);
story.addEventListener('click', e => { if (e.target === story) closeStory(); });
addEventListener('keydown', e => { if (e.key === 'Escape') closeAll(); });

// how I work: sideways cards with a pager
{
  const wrap = $('.how-cards'), cards = $$('div', wrap).filter(d => d.parentNode === wrap), dots = $$('.pager i');
  const sync = () => {
    const mid = wrap.scrollLeft + wrap.clientWidth / 2;
    let best = 0;
    cards.forEach((c, i) => { if (Math.abs(c.offsetLeft + c.offsetWidth / 2 - mid) < Math.abs(cards[best].offsetLeft + cards[best].offsetWidth / 2 - mid)) best = i; });
    cards.forEach((c, i) => c.classList.toggle('on', i === best));
    dots.forEach((d, i) => d.classList.toggle('on', i === best));
  };
  wrap.addEventListener('scroll', sync, { passive: true });
  sync();
}

// contact: pick a reason, get a drafted email (same drafts as the big site)
{
  const MSG = {
    hire: { s: 'PM role at [your company]', b: 'Hi Archisman,\n\nI’m hiring for a product manager role at [company] and your portfolio caught my eye. Are you open to a quick call this week?\n\nThanks,\n' },
    coffee: { s: 'Coffee chat?', b: 'Hi Archisman,\n\nI’d love to swap notes on consumer products over a coffee or a call. When works for you?\n\n' },
    tripcash: { s: 'About TripCash', b: 'Hi Archisman,\n\nI tried TripCash and wanted to say: \n\n' },
    hi: { s: 'Hello from your portfolio', b: 'Hi Archisman,\n\n' }
  };
  const send = $('#cp-send'), chips = $$('.cp-chips button');
  $('.cp-chips').addEventListener('click', e => {
    const b = e.target.closest('[data-msg]');
    if (!b) return;
    const on = !b.classList.contains('on');
    chips.forEach(x => { x.classList.toggle('on', on && x === b); x.setAttribute('aria-pressed', on && x === b); });
    if (!on) { send.href = `mailto:${EMAIL}`; send.innerHTML = 'Email me <i>→</i>'; return; }
    const m = MSG[b.dataset.msg];
    send.href = `mailto:${EMAIL}?subject=${encodeURIComponent(m.s)}&body=${encodeURIComponent(m.b)}`;
    send.innerHTML = 'Open the draft <i>→</i>';
    toast('Draft ready. Tap “Open the draft”.');
  });
}
