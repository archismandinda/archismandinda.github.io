// Reels: one full-screen story per card, swipe up for the next.
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const app = $('.app'), feed = $('.feed'), reels = $$('.reel');
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const EMAIL = 'archismandinda@gmail.com';

// arriving via "Switch to reels" makes reels the default again on this device
if (/[?&]view=reels\b/.test(location.search)) try { localStorage.removeItem('viewPref'); } catch (e) { /* storage blocked */ }

// progress segments, one per reel
const segs = $('.segs');
segs.innerHTML = reels.map(() => '<i></i>').join('');
const bars = $$('i', segs);

// on a phone, reels is the home page, so the address stays at the site root rather than /reels.html
// (reloading the root sends a phone straight back here, unless they chose the full site)
const PHONE_HOME = (() => { try { return localStorage.getItem('viewPref') !== 'full' && matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 600; } catch (e) { return false; } })();
const BASE = PHONE_HOME ? location.pathname.replace(/reels\.html$/, '') : location.pathname;
// the URL follows the reel on screen; the first reel keeps a clean address
const setUrl = id => history.replaceState(null, '', id === 'hero' ? BASE : BASE + '#' + id);

let cur = reels[0];
const liked = new Set();
const rail = $('.rail'), likeBtn = $('[data-act="like"]', rail);
function activate(r) {
  if (r === cur && r.classList.contains('on')) return;
  cur = r;
  const i = reels.indexOf(r);
  reels.forEach(x => x.classList.toggle('on', x === r));
  bars.forEach((b, j) => { b.style.setProperty('--f', j <= i ? 1 : 0); b.classList.toggle('now', j === i); });
  likeBtn.setAttribute('aria-pressed', liked.has(r.id));
  setUrl(r.id);
  const tm = document.getElementById('talk-menu'); // swiping on closes the Talk choices
  if (tm && !tm.hidden) { tm.hidden = true; $('[data-act="talk"]').setAttribute('aria-expanded', false); }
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
// Full site: open the full HTML at the section on screen, and remember the choice
$$('[data-full]').forEach(a => a.addEventListener('click', () => { a.href = './?view=full' + (cur.id === 'hero' ? '' : '#' + cur.id); }));

// hero word: same words and rhythm as the big site; it has a line of its own, so nothing moves
{
  const words = ['tap', 'swipe', 'gift', 'share', 'binge'], rot = $('.rotator');
  let wi = 0;
  setInterval(() => {
    if (calm || document.hidden || !reels[0].classList.contains('on')) return;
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

// like (rail or double tap); résumé and contact are plain links
function like(on = !liked.has(cur.id)) {
  on ? liked.add(cur.id) : liked.delete(cur.id);
  likeBtn.setAttribute('aria-pressed', on);
  if (on && navigator.vibrate) try { navigator.vibrate(12); } catch (e) { /* not allowed */ }
  if (on) heartRain();
}
// a like sets off a heart fountain from the button that drifts up the screen, like a live stream
function heartRain() {
  const tile = $('.tile', likeBtn);
  tile.classList.remove('burst'); void tile.offsetWidth; tile.classList.add('burst');
  if (calm) return;
  const a = app.getBoundingClientRect(), t = tile.getBoundingClientRect();
  const x = t.left + t.width / 2 - a.left, y = t.top + t.height / 2 - a.top;
  const colours = ['#ff2e93', '#ff4d7d', '#8b5cff', '#ffbf1f', '#ff6bd5', '#fff'];
  for (let i = 0; i < 18; i++) {
    const h = document.createElement('span'), size = 14 + Math.random() * 22;
    h.className = 'heart-rain';
    h.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><use href="#i-heart"/></svg>';
    h.style.cssText = `left:${x}px;top:${y}px;--s:${size}px;--c:${colours[i % colours.length]};--dx:${Math.round(-40 - Math.random() * 240)}px;--dy:${Math.round(-260 - Math.random() * 380)}px;--r:${Math.round(Math.random() * 60 - 30)}deg;--t:${(1.4 + Math.random() * 1.2).toFixed(2)}s;--d:${(i * .045).toFixed(2)}s`;
    app.appendChild(h);
    setTimeout(() => h.remove(), 3200);
  }
}
likeBtn.addEventListener('click', () => like());

// Talk: one button that splits into WhatsApp or a call
const talkBtn = $('[data-act="talk"]', rail), talkMenu = $('#talk-menu');
function talk(on) {
  if (on === !talkMenu.hidden) return;
  talkMenu.hidden = !on;
  talkBtn.setAttribute('aria-expanded', on);
}
talkBtn.addEventListener('click', () => talk(talkMenu.hidden));
talkMenu.addEventListener('click', e => { if (e.target.closest('a')) setTimeout(() => talk(false), 0); });
document.addEventListener('pointerdown', e => { if (!talkMenu.hidden && !e.target.closest('.talk')) talk(false); });
addEventListener('keydown', e => { if (e.key === 'Escape' && !talkMenu.hidden) { talk(false); talkBtn.focus(); } });

// Share: each card shares its own link (opens on that card on a phone, that section on the full site)
// and a line written for whoever receives it
const SHARE = {
  hero: 'Archisman Dinda, Product Manager. 8 shipped products, as a feed you swipe and play.',
  work: '8 products, 8 playable prototypes. Don’t read them, use them. From Archisman Dinda’s portfolio.',
  sony: 'Content platforms for a 40M+ MAU streaming app at Sony Pictures. Play the prototype: take an episode from Draft to Live.',
  subscriptions: 'Try to cancel a subscription and watch it try to keep you. A playable prototype from Archisman Dinda’s work at Sony Pictures.',
  gifting: 'A $1M gifting economy at Moj. Play it: send gifts until the goal bar fills. From Archisman Dinda’s portfolio.',
  comments: 'How Moj’s comments went from a flat list to a conversation. Like, reply and follow in the prototype. By Archisman Dinda.',
  creators: 'Turning browsers into creators at Moj: hear a sound, make your own video with it. A playable prototype by Archisman Dinda.',
  takatak: 'MX TakaTak went from zero to 5M daily users in a year. Join #MirrorMove in the prototype before it ends. By Archisman Dinda.',
  musigma: 'The true cost of every product: run the query behind it in this prototype. From Archisman Dinda’s work at Mu Sigma.',
  tripcash: 'TripCash, an offline travel money app Archisman Dinda built and shipped. Convert with no signal, then settle a trip.',
  how: 'How Archisman Dinda works as a product manager.',
  path: 'Archisman Dinda’s path: Mu Sigma → MX TakaTak → Moj → Sony Pictures → TripCash.',
  contact: 'Hiring a consumer PM? Archisman Dinda is open to senior product roles.'
};
$('[data-act="share"]', rail).addEventListener('click', async () => {
  const id = cur.id, url = 'https://archismandinda.github.io/' + (id === 'hero' || id === 'contact' ? '' : '#' + id);
  const text = SHARE[id] || SHARE.hero, title = 'Archisman Dinda' + (cur.dataset.name ? ' · ' + cur.dataset.name : '');
  if (navigator.share) {
    try { await navigator.share({ title, text, url }); } catch (e) { /* closed the share sheet */ }
    return;
  }
  const line = text + ' ' + url;
  let ok = false;
  try { await navigator.clipboard.writeText(line); ok = true; } catch (e) {
    // older or locked-down browsers: copy through a hidden text box
    const t = document.createElement('textarea');
    t.value = line; t.setAttribute('readonly', ''); t.style.cssText = 'position:fixed;opacity:0';
    document.body.appendChild(t); t.select();
    try { ok = document.execCommand('copy'); } catch (e2) { /* still blocked */ }
    t.remove();
  }
  toast(ok ? 'Link copied. Paste it anywhere.' : 'Couldn’t copy here. Long-press the address bar to share.');
});

let lastTap = 0, lastX = 0, lastY = 0;
feed.addEventListener('pointerup', e => {
  if (e.target.closest('button, a, .p-line')) return;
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

// pull to refresh: on the first reel, drag down past the line and let go to reload
{
  const ptr = $('.ptr');
  let y0 = null, p = 0;
  feed.addEventListener('touchstart', e => { y0 = feed.scrollTop <= 0 && !feed.classList.contains('locked') ? e.touches[0].clientY : null; p = 0; }, { passive: true });
  feed.addEventListener('touchmove', e => {
    if (y0 == null) return;
    const dy = e.touches[0].clientY - y0;
    p = dy > 0 ? Math.min(dy / 140, 1.15) : 0;
    ptr.style.setProperty('--p', p);
    ptr.classList.toggle('pulling', p > 0);
    ptr.classList.toggle('ready', p >= 1);
  }, { passive: true });
  feed.addEventListener('touchend', () => {
    if (y0 == null) return;
    y0 = null;
    ptr.classList.remove('pulling');
    if (p >= 1) { ptr.style.setProperty('--p', 1); ptr.classList.add('go'); setTimeout(() => location.reload(), 350); }
    else { ptr.classList.remove('ready'); ptr.style.setProperty('--p', 0); }
  });
}

// overlays: the prototype and the full story
const proto = $('.proto'), frame = $('iframe', proto), story = $('.story');
let protoId = null;
function lock(on) { feed.classList.toggle('locked', on); app.classList.toggle('no-rail', on); }
// while a pop-up is open everything else is inert, so Tab stays inside it; closing returns focus to the button that opened it
let opener = null;
function modal(d, on) {
  [...app.children].forEach(el => { if (el !== d && !el.matches('.toast')) el.inert = on; });
  if (on) { opener = document.activeElement; $('[data-close]', d).focus({ preventScroll: true }); return; }
  const o = opener; opener = null;
  (o && o !== document.body && o.isConnected ? o : feed).focus({ preventScroll: true });
}
function closeProto() {
  if (proto.hidden) return;
  if (calm) { proto.hidden = true; lock(false); modal(proto, false); return; }
  proto.classList.add('closing');
  setTimeout(() => { proto.hidden = true; proto.classList.remove('closing'); lock(false); modal(proto, false); }, 330);
}
function closeStory() { if (!story.hidden) { story.hidden = true; lock(false); modal(story, false); } }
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
  proto.hidden = false; lock(true); modal(proto, true);
}));
frame.addEventListener('load', () => {
  frame.classList.add('ready');
  // finishing a flow inside the prototype earns its badge; say so here
  try {
    frame.contentDocument.addEventListener('earn', () => toast('Flow finished. Badge earned ✦'));
    // a tap inside the prototype moves the keyboard there, so listen for Escape there too
    frame.contentWindow.addEventListener('keydown', e => { if (e.key === 'Escape') closeProto(); });
  } catch (e) { /* cross-origin preview */ }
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
  story.hidden = false; lock(true); modal(story, true); sheet.scrollTop = 0;
  try {
    const doc = await getSite();
    const dl = doc.querySelector(`#${reel.id} dl`);
    if (dl && !story.hidden) $('dl', sheet).innerHTML = dl.innerHTML;
  } catch (e) { $('dl', sheet).innerHTML = '<dd>Couldn’t load the full story. Open the full site for it.</dd>'; }
}));
$('[data-close]', story).addEventListener('click', closeStory);
story.addEventListener('click', e => { if (e.target === story) closeStory(); });
addEventListener('keydown', e => { if (e.key === 'Escape') closeAll(); });

// contact: pick a reason, get a drafted email
{
  // each draft is short, in the visitor's voice, with [brackets] where they fill in their bit
  const eggs = () => { try { return (JSON.parse(localStorage.getItem('ad-eggs')) || []).length; } catch (e) { return 0; } };
  const MSG = {
    hire: () => ({ s: 'PM role at [Company]: open to a chat?', b: 'Hi Archisman,\n\nI’m hiring a [role] for [team] at [Company], and your work on [Sony / Moj / TakaTak / TripCash] stood out.\n\nOpen to a 20-min call this week? Here’s the role: [link]\n\n[Your name]' }),
    talk: () => ({ s: 'Swapping notes on consumer products', b: 'Hi Archisman,\n\nI’m working on [what you’re building] and would love to trade notes on [growth / creators / subscriptions / something else].\n\nCoffee or a 20-min call sometime?\n\n[Your name]' }),
    demos: () => ({ s: 'Played your [prototype] prototype', b: 'Hi Archisman,\n\nI played the [prototype] prototype on your portfolio.\n\nWhat stuck with me: [one thing]\nWhat I’d change: [one thing]\n\n[Your name]' }),
    secrets: () => {
      const n = eggs();
      if (n >= 5) return { s: 'Found all 5 secrets on your portfolio', b: 'Hi Archisman,\n\nFound all 5 secrets. Favourite one: [which]. Do I win something?\n\n[Your name]' };
      return { s: `Found ${n}/5 secrets. Hint, please?`, b: `Hi Archisman,\n\nI’ve found ${n} of your 5 secrets${n ? ' so far' : ' (zero, so far)'}. A hint for the next one?\n\n[Your name]` };
    }
  };
  const send = $('#cp-send'), ph = $('.ph', send), chips = $$('.cp-chips button'), PH = ph.textContent;
  $('.cp-chips').addEventListener('click', e => {
    const b = e.target.closest('[data-msg]');
    if (!b) return;
    const on = !b.classList.contains('on');
    chips.forEach(x => { x.classList.toggle('on', on && x === b); x.setAttribute('aria-pressed', on && x === b); });
    send.classList.toggle('filled', on);
    if (!on) { send.href = `mailto:${EMAIL}`; ph.textContent = PH; return; }
    const m = MSG[b.dataset.msg]();
    send.href = `mailto:${EMAIL}?subject=${encodeURIComponent(m.s)}&body=${encodeURIComponent(m.b)}`;
    ph.textContent = m.s;
  });
}

// easter eggs: three of the full site's five secrets, on the same counter (ad-eggs), so finds carry over both ways
{
  const EGGS = { tab: 'Your tab misses you', cancel: 'Clean exit', combo: 'Top gifter', prd: 'PM mode', offline: 'Offline mode' };
  let found;
  try { found = new Set(JSON.parse(localStorage.getItem('ad-eggs')) || []); } catch (e) { found = new Set(); }
  const eggN = $('#egg-n');
  const render = () => { eggN.textContent = found.size; };
  render();
  const foundEgg = id => {
    if (found.has(id)) return;
    found.add(id);
    try { localStorage.setItem('ad-eggs', JSON.stringify([...found])); } catch (e) { /* storage blocked */ }
    render();
    setTimeout(() => toast(found.size === 5 ? 'All 5 secrets found. You’re thorough.' : `Secret found: ${EGGS[id]} · ${found.size}/5`), 2300);
  };

  // 1. leave the tab and come back
  const title = document.title;
  let leftAt = 0;
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { leftAt = Date.now(); document.title = '(1) New gift from Archisman'; return; }
    document.title = title;
    if (Date.now() - leftAt < 2000) return;
    setTimeout(() => { toast('Welcome back. Retention: 100%.'); foundEgg('tab'); }, 700);
  });

  // 2. tap the end-card headline fast: gifts fly, 10 in a row is a combo
  const line = $('.p-line'), badge = document.createElement('span');
  badge.className = 'combo'; badge.setAttribute('aria-hidden', 'true');
  app.appendChild(badge);
  let combo = 0, comboT;
  line.addEventListener('click', e => {
    combo++;
    clearTimeout(comboT);
    comboT = setTimeout(() => { combo = 0; badge.classList.remove('show'); }, 1300);
    badge.textContent = `x${combo} COMBO`;
    badge.classList.add('show');
    if (!calm) {
      const g = document.createElement('span'), r = app.getBoundingClientRect();
      const k = combo < 20 ? 'flower' : combo < 50 ? (combo % 2 ? 'rocket' : 'gem') : 'crown';
      g.className = 'gift g-' + k;
      g.innerHTML = `<svg class="ic" aria-hidden="true"><use href="#i-${k}"/></svg>`;
      g.style.left = e.clientX - r.left + 'px'; g.style.top = e.clientY - r.top + 'px';
      g.style.setProperty('--dx', Math.round(Math.random() * 80 - 40) + 'px');
      app.appendChild(g); setTimeout(() => g.remove(), 1100);
    }
    if (combo === 10) foundEgg('combo');
  });

  // 3. lose the connection: reels keep working, like TripCash
  addEventListener('offline', () => { toast('You’re offline. Reels still work, like TripCash.'); foundEgg('offline'); });
}

// keyboard users see where focus is; touch and mouse users don't get a ring round the screen
addEventListener('keydown', e => { if (/^(Tab|Arrow|Page|Home|End| )/.test(e.key)) document.documentElement.classList.add('kbd'); });
addEventListener('pointerdown', () => document.documentElement.classList.remove('kbd'));

// first visit: a "swipe up" hint on the first reel until the visitor moves the feed once
{
  const hint = $('.swipe-hint');
  let seen = false;
  try { seen = !!localStorage.getItem('ad-swiped'); } catch (e) { /* storage blocked: show it this visit */ }
  if (hint && !seen && first === reels[0]) {
    if (!matchMedia('(pointer: coarse)').matches) $('b', hint).textContent = 'Scroll for more';
    hint.hidden = false;
    const done = () => {
      if (feed.scrollTop < 40) return;
      feed.removeEventListener('scroll', done);
      hint.classList.add('gone');
      try { localStorage.setItem('ad-swiped', '1'); } catch (e) { /* fine */ }
    };
    feed.addEventListener('scroll', done, { passive: true });
  }
}

// play cards: count the demos played on this device, and nudge once if someone lingers on a story without tapping
{
  const KEY = 'ad-played', cards = $$('.play'), total = cards.length;
  let played;
  try { played = new Set(JSON.parse(localStorage.getItem(KEY) || '[]')); } catch (e) { played = new Set(); }
  cards.forEach(b => { const k = $('.play-t small', b).firstChild; b.dataset.k = k.textContent; });
  const paint = () => cards.forEach(b => {
    const done = played.has(b.closest('.reel').id), k = $('.play-t small', b);
    b.classList.toggle('done', done);
    $(`.jump a[data-go="${b.closest('.reel').id}"]`)?.classList.toggle('done', done);
    k.firstChild.textContent = done ? 'Played · again?' : b.dataset.k;
    $('.played-n', b).textContent = done ? ` · ${played.size}/${total}` : '';
  });
  paint();
  cards.forEach(b => b.addEventListener('click', () => {
    played.add(b.closest('.reel').id);
    try { localStorage.setItem(KEY, JSON.stringify([...played])); } catch (e) { /* storage blocked */ }
    setTimeout(paint, 400);
  }));
  const nudged = new Set();
  let timer = null;
  const watch = new IntersectionObserver(es => es.forEach(e => {
    if (!e.isIntersecting) return;
    clearTimeout(timer);
    const b = $('.play', e.target), id = e.target.id;
    if (!b || calm || played.has(id) || nudged.has(id)) return;
    timer = setTimeout(() => {
      if (cur !== e.target || !proto.hidden || !story.hidden) return;
      nudged.add(id);
      b.classList.add('nudge');
      const h = document.createElement('span');
      h.className = 'tap-hand';
      h.innerHTML = '<svg class="ic" aria-hidden="true"><use href="#i-hand"/></svg>';
      b.append(h);
      setTimeout(() => { b.classList.remove('nudge'); h.remove(); }, 1900);
    }, 2200);
  }), { root: feed, threshold: 0.6 });
  reels.forEach(r => watch.observe(r));
}
