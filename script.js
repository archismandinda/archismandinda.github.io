const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const fmt = n => Math.round(n).toLocaleString('en-IN');
const wait = ms => new Promise(r => setTimeout(r, ms));
const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
// Line icons from the sprite at the top of index.html
const icon = name => `<svg class="ic" aria-hidden="true"><use href="#i-${name}"/></svg>`;
// While a full-screen pop-up is open, everything else is inert, so Tab stays inside it (toasts stay live)
const trap = (d, on) => [...document.body.children].forEach(el => { if (el !== d && !el.matches('script, svg, [role="status"], .toast, .egg-toast')) el.inert = on; });
// Embed mode (index.html?embed=gifting): the phone reels show one prototype full screen in a frame
const EMBED = document.documentElement.classList.contains('embed');

/* ---------- page-level effects ---------- */

// Hero word rotator
const words = ['tap', 'swipe', 'gift', 'share', 'binge'];
const rot = $('.rotator');
let wi = 0;
// the box width glides to the next word's width (in em, so it scales), so the full stop slides instead of jumping
const measure = Object.assign(document.createElement('span'), { className: 'rot-measure', ariaHidden: 'true' });
rot.after(measure);
const emOf = w => {
  measure.textContent = w;
  const em = measure.getBoundingClientRect().width / parseFloat(getComputedStyle(rot).fontSize);
  measure.textContent = '';
  return em;
};
rot.style.width = emOf(words[0]) + 'em';
setInterval(() => {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return; // visitors who asked for less motion keep one word
  wi = (wi + 1) % words.length;
  rot.classList.add('out');
  rot.style.width = emOf(words[wi]) + 'em';
  setTimeout(() => {
    rot.textContent = words[wi];
    rot.classList.replace('out', 'pre');
    rot.offsetWidth; // commit the start position before rising in
    rot.classList.remove('pre');
  }, 320);
}, 2400);

// Seamless marquee bands
$$('.band-track').forEach(t => { [...t.children].forEach(c => { const d = c.cloneNode(true); d.setAttribute('aria-hidden', 'true'); t.append(d); }); });

// Scroll progress (CSS scroll timeline where supported, JS otherwise)
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
if (!CSS.supports('animation-timeline: scroll()')) {
  const bar = $('.progress');
  addEventListener('scroll', () => {
    bar.style.transform = `scaleX(${scrollY / (document.documentElement.scrollHeight - innerHeight)})`;
  }, { passive: true });
}

// Gliding scroll (mouse and trackpad): each wheel step eases to where it's going instead of jumping.
// In-page links glide too. Phones, reduced motion and anything that scrolls on its own keep native scrolling.
const glideTo = (() => {
  const native = dest => {
    const behavior = calm ? 'auto' : 'smooth';
    typeof dest === 'number' ? scrollTo({ top: dest, behavior }) : dest.scrollIntoView({ behavior });
  };
  if (calm || EMBED || !matchMedia('(hover: hover) and (pointer: fine)').matches) return native;
  const maxY = () => document.documentElement.scrollHeight - innerHeight;
  const clamp = v => Math.max(0, Math.min(maxY(), v));
  let y = scrollY, target = scrollY, raf = 0, last = 0, tween = null;
  const stop = () => { cancelAnimationFrame(raf); raf = 0; tween = null; clearTimeout(settleT); settling = fromWheel = false; };
  const tick = t => {
    const dt = Math.min(t - (last || t - 16.7), 50); last = t;
    if (tween) {
      const p = Math.min((t - tween.t0) / tween.ms, 1);
      // re-aim at the section each frame, so layout shifts on the way don't make it miss
      const to = tween.el ? clamp(tween.el.getBoundingClientRect().top + scrollY) : tween.to;
      y = tween.from + (to - tween.from) * (p < .5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2);
      if (p === 1) tween = null;
      target = y;
    } else {
      y += (target - y) * (1 - Math.pow(1 - 0.075, dt / 16.7));
      if (Math.abs(target - y) < 0.4) y = target;
    }
    scrollTo({ top: y, behavior: 'instant' });
    raf = (tween || y !== target) ? requestAnimationFrame(tick) : 0;
    if (!raf) { if (fromWheel && !settling) settleT = setTimeout(settle, 140); settling = fromWheel = false; }
  };
  // Soft section stop: once a wheel scroll comes to rest, if a section's start is within 80px of the top,
  // ease the last bit into place. Stopping anywhere else stays exactly where you stopped.
  const starts = $$('.intro, .case, .how, .timeline, #contact');
  let settleT = 0, settling = false, fromWheel = false;
  const settle = () => {
    if (raf) return;
    const near = starts.map(s => s.getBoundingClientRect().top).find(d => Math.abs(d) <= 80 && Math.abs(d) > 1);
    if (near === undefined) return;
    y = scrollY; target = clamp(scrollY + near); settling = true; run();
  };
  const run = () => { if (!raf) { last = 0; raf = requestAnimationFrame(tick); } };
  // does something under the pointer still have room to scroll this way? then it keeps the wheel
  const inner = (el, dy) => {
    for (; el && el !== document.body && el !== document.documentElement; el = el.parentElement) {
      const o = getComputedStyle(el).overflowY;
      if ((o === 'auto' || o === 'scroll') && el.scrollHeight > el.clientHeight + 1) {
        if (dy > 0 ? el.scrollTop + el.clientHeight < el.scrollHeight - 1 : el.scrollTop > 0) return true;
      }
      if (getComputedStyle(el).position === 'fixed' && el.offsetHeight > innerHeight / 2) return true; // full-screen overlays: leave as they are
    }
    return false;
  };
  addEventListener('wheel', e => {
    if (e.ctrlKey || e.defaultPrevented || Math.abs(e.deltaX) > Math.abs(e.deltaY) || inner(e.target, e.deltaY)) return;
    e.preventDefault();
    if (!raf) y = target = scrollY;
    tween = null; clearTimeout(settleT); settling = false; fromWheel = true;
    const d = e.deltaY * (e.deltaMode === 1 ? 40 : e.deltaMode === 2 ? innerHeight : 1);
    target = clamp(target + d);
    run();
  }, { passive: false });
  // keys, the scrollbar or other scripts take over: stop gliding and pick up from wherever they leave it
  addEventListener('keydown', stop);
  addEventListener('pointerdown', e => { if (e.clientX >= document.documentElement.clientWidth) stop(); });
  addEventListener('scroll', () => { if (!raf) y = target = scrollY; }, { passive: true });
  // glideTo(px) or glideTo(element)
  return dest => {
    stop();
    const el = typeof dest === 'number' ? null : dest;
    const from = scrollY, to = clamp(el ? el.getBoundingClientRect().top + scrollY : dest), dist = Math.abs(to - from);
    if (dist < 2) return;
    tween = { from, to, el, t0: performance.now(), ms: Math.min(700 + Math.sqrt(dist) * 6, 1500) };
    y = from; run();
  };
})();

// Logo: full name at the top, folds into "AD" once you scroll down
{
  const top = $('.top'), parts = $$('.lg-x', top);
  const size = () => parts.forEach(p => p.style.setProperty('--w', p.scrollWidth + 'px'));
  size(); addEventListener('resize', size);
  document.fonts?.ready.then(size);
  const fold = () => top.classList.toggle('mini', scrollY > 80);
  fold(); addEventListener('scroll', fold, { passive: true });
}

// In-page links (nav, rail, buttons, report) glide to their section
document.addEventListener('click', e => {
  const a = e.target.closest('a[href^="#"]');
  if (!a || e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
  const id = a.getAttribute('href').slice(1);
  const el = id ? document.getElementById(id) : null;
  // the logo ("#"): back to the top and a clean homepage URL
  if (!id) { e.preventDefault(); history.pushState(null, '', location.pathname + location.search); glideTo(0); return; }
  if (!el) return;
  e.preventDefault();
  history.pushState(null, '', '#' + id);
  glideTo(el);
});

// Reveal + count-up
function countUp(el) {
  const to = +el.dataset.to, suffix = el.dataset.suffix || '', t0 = performance.now();
  const step = t => {
    const p = Math.min((t - t0) / 1300, 1);
    el.textContent = fmt(to * (1 - Math.pow(1 - p, 3))) + suffix;
    if (p < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}
const io = new IntersectionObserver(es => es.forEach(e => {
  if (!e.isIntersecting) return;
  e.target.classList.add('in');
  $$('.count', e.target).forEach(countUp);
  io.unobserve(e.target);
}), { threshold: 0.12 });
$$('.reveal').forEach(el => io.observe(el));

// Pause looping animations in sections that are off screen
const offIo = new IntersectionObserver(es => es.forEach(e => e.target.classList.toggle('off', !e.isIntersecting)), { rootMargin: '100px' });
$$('.hero, .bands, .case, .how, .contact').forEach(el => offIo.observe(el));

// Custom cursor, magnetic buttons, sticker parallax, phone tilt (desktop only)
if (fine) {
  const cur = $('.cursor');
  // the ring trails the pointer with a soft ease
  let cx = 0, cy = 0, tx = 0, ty = 0, craf = 0, seen = false;
  const follow = () => {
    cx += (tx - cx) * .22; cy += (ty - cy) * .22;
    cur.style.transform = `translate(${cx}px, ${cy}px)`;
    craf = Math.abs(tx - cx) + Math.abs(ty - cy) > .3 ? requestAnimationFrame(follow) : 0;
  };
  addEventListener('mousemove', e => {
    tx = e.clientX; ty = e.clientY;
    if (!seen) { seen = true; cx = tx; cy = ty; }
    if (!craf) craf = requestAnimationFrame(follow);
    cur.style.opacity = 1;
    const t = e.target;
    cur.classList.toggle('small', !!t.closest('.phone, .console'));
    cur.classList.toggle('big', !t.closest('.phone, .console') && !!t.closest('a, button'));
  });

  $$('.magnetic').forEach(b => {
    b.addEventListener('mousemove', e => {
      const r = b.getBoundingClientRect();
      b.style.transform = `translate(${(e.clientX - r.left - r.width / 2) * .25}px, ${(e.clientY - r.top - r.height / 2) * .35}px)`;
    });
    b.addEventListener('mouseleave', () => { b.style.transform = ''; });
  });

  const hero = $('.hero');
  hero.addEventListener('mousemove', e => {
    const x = e.clientX / innerWidth - .5, y = e.clientY / innerHeight - .5;
    $$('.sticker', hero).forEach(s => {
      const d = parseFloat(s.style.getPropertyValue('--d'));
      s.style.setProperty('--px', `${x * d * -40}px`);
      s.style.setProperty('--py', `${y * d * -40}px`);
    });
  });

  if (matchMedia('(min-width: 901px)').matches) {
    $$('.phone-wrap, .console-wrap').forEach(w => {
      const ph = $('.phone, .console', w);
      w.addEventListener('mousemove', e => {
        const r = w.getBoundingClientRect();
        ph.style.setProperty('--ry', `${((e.clientX - r.left) / r.width - .5) * 14}deg`);
        ph.style.setProperty('--rx', `${-((e.clientY - r.top) / r.height - .5) * 10}deg`);
      });
      w.addEventListener('mouseleave', () => { ph.style.removeProperty('--ry'); ph.style.removeProperty('--rx'); });
    });
  }
}

/* ---------- shared prototype helpers ---------- */

// A prototype reached its payoff moment: the badge tray listens for this
const earn = id => document.dispatchEvent(new CustomEvent('earn', { detail: id }));

function burst(container, emojis, x, y, n = 16) {
  for (let i = 0; i < n; i++) {
    const p = document.createElement('span');
    p.className = 'particle';
    // an icon name draws a line icon in the case's colours; a single glyph (✦ ● ▲ ■) is drawn as text
    const it = emojis[i % emojis.length];
    if (it.length > 2) { p.innerHTML = icon(it); p.style.color = ['var(--accent)', 'var(--accent2)', '#fff'][i % 3]; } else p.textContent = it;
    p.style.left = x + 'px'; p.style.top = y + 'px';
    const a = Math.random() * Math.PI * 2, d = 60 + Math.random() * 100;
    p.style.setProperty('--dx', Math.cos(a) * d + 'px');
    p.style.setProperty('--dy', Math.sin(a) * d - 50 + 'px');
    p.style.setProperty('--r', (Math.random() * 360 - 180) + 'deg');
    container.appendChild(p);
    setTimeout(() => p.remove(), 1100);
  }
}

// Generic follow pills
document.addEventListener('click', e => {
  const f = e.target.closest('[data-follow]');
  if (f) {
    const on = f.classList.toggle('on');
    f.textContent = on ? '✓ Following' : '+ Follow';
  }
  const c = e.target.closest('[data-close]');
  if (c) c.closest('.overlay').hidden = true;
});

// Animate a progress bar to 100% over ms
function fill(el, ms) {
  el.style.transition = 'none'; el.style.width = '0';
  void el.offsetWidth;
  el.style.transition = `width ${ms}ms linear`; el.style.width = '100%';
  return wait(ms);
}

// Only run ambient loops while a prototype is on screen
function whileVisible(el, fn, every) {
  let id = null;
  new IntersectionObserver(([e]) => {
    if (e.isIntersecting && !id) id = setInterval(fn, every);
    if (!e.isIntersecting && id) { clearInterval(id); id = null; }
  }).observe(el);
}

/* ---------- 01 Sony: content platforms console ---------- */
{
  const pl = $('#pl'), list = $('#pl-sections'), actions = $('#pl-actions'), toast = $('#pl-toast');
  const SECTIONS = [
    { k: 'meta', n: 'Metadata', d: 'Title, synopsis, cast, genre' },
    { k: 'video', n: 'Video', d: 'Source picked · preview before transcode' },
    { k: 'images', n: 'Images', d: 'Checked by type, resolution, aspect ratio' },
    { k: 'subs', n: 'Subtitles', d: 'English, Hindi' },
    { k: 'rights', n: 'Rights & geo', d: 'Window Jan–Dec · India, UAE, UK' },
    { k: 'drm', n: 'DRM', d: 'Protection profile applied' }
  ];
  let st, done, imgFixed, version, toastT, clock;

  const t = () => { clock += 1 + Math.floor(Math.random() * 3); return `${10 + Math.floor(clock / 60)}:${String(clock % 60).padStart(2, '0')}`; };
  function say(m) { toast.textContent = m; toast.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => toast.classList.remove('show'), 1800); }
  function log(m) {
    const li = document.createElement('li');
    li.innerHTML = `<b>${t()}</b>${m}`;
    $('#pl-history').prepend(li);
    $('#pl-hcount').textContent = $$('#pl-history li').length;
  }
  function setState(s) {
    st = s;
    const map = {
      draft: ['Draft', 'warn', 0], complete: ['Draft complete', 'go', 1], qc: ['In QC', 'go', 2],
      ready: ['Ready to publish', 'go', 3], scheduled: ['Scheduled 6:00 PM', 'go', 3],
      live: [`Live · v${version}`, 'live', 4], editing: [`Live v${version - 1} + Draft v${version}`, 'warn', 0]
    }[s];
    const pill = $('#pl-state');
    pill.textContent = map[0]; pill.className = 'pill ' + map[1];
    $$('#pl-steps li').forEach((li, i) => { li.className = i < map[2] ? 'done' : i === map[2] ? (s === 'live' ? 'done' : 'now') : ''; });
    $('#pl-banner').hidden = s !== 'editing';
    renderActions();
  }
  function renderSections() {
    list.innerHTML = SECTIONS.map(x => {
      const ok = done.has(x.k);
      return `<li data-k="${x.k}" class="${ok ? 'ok' : ''}"><span class="st">${ok ? icon('check') : '○'}</span>
        <div class="nm"><b>${x.n}</b><small>${x.d}</small></div>
        <button ${ok || !['draft', 'editing'].includes(st) ? 'disabled' : ''}>${ok ? 'Complete' : 'Mark complete'}</button></li>`;
    }).join('');
  }
  function renderActions() {
    const left = SECTIONS.length - done.size;
    const a = {
      draft: `<p class="note">${left} of ${SECTIONS.length} sections left. Every section must pass its checks.</p>`,
      complete: `<button class="cta-big" data-a="qc">Send for QC</button>`,
      qc: `<p class="note">${icon('clock')} QC team reviewing on the pre-production app…</p>`,
      ready: `<button class="cta-big" data-a="publish">Publish now</button><button class="ghost-btn" data-a="schedule">Schedule 6:00 PM</button>`,
      scheduled: `<button class="cta-big" data-a="publish">Publish now instead</button>`,
      live: `<button class="ghost-btn" data-a="edit">${icon('pencil')} Fix something on the live title</button>`,
      editing: left ? `<p class="note">Re-check the changed section. Viewers still see v${version - 1}.</p>` : `<button class="cta-big" data-a="push">Push fix to live</button>`
    }[st];
    actions.innerHTML = a;
  }
  async function downstream() {
    const d = $('#pl-down'); d.hidden = false;
    $$('.pipe span', d).forEach(x => x.classList.remove('ok'));
    for (const x of $$('.pipe span', d)) { await wait(350); x.classList.add('ok'); }
  }

  list.addEventListener('click', async e => {
    const b = e.target.closest('button');
    if (!b || b.disabled) return;
    const li = b.closest('li'), k = li.dataset.k, sec = SECTIONS.find(x => x.k === k);
    if (b.classList.contains('fix')) {
      imgFixed = true;
      li.classList.remove('bad');
      $('.nm small', li).textContent = 'Hero cropped to 16:9 · 1920×1080';
      $('.st', li).textContent = '○';
      b.className = ''; b.textContent = 'Mark complete';
      log('Images: hero auto-cropped to 16:9');
      return;
    }
    b.disabled = true; b.textContent = 'Checking…';
    await wait(450);
    if (k === 'images' && !imgFixed) {
      li.classList.add('bad');
      $('.st', li).innerHTML = icon('stop');
      $('.nm small', li).innerHTML = '<span class="err">Hero image is 4:3 · needs 16:9</span>';
      b.disabled = false; b.className = 'fix'; b.textContent = 'Auto-crop';
      say('Validation failed: Images');
      return;
    }
    done.add(k);
    log(`${sec.n} marked complete`);
    if (done.size === SECTIONS.length) {
      if (st === 'editing') { renderSections(); renderActions(); return; }
      setState('complete'); say('All sections pass. Ready for QC');
    }
    renderSections(); renderActions();
  });

  actions.addEventListener('click', async e => {
    const a = e.target.closest('[data-a]')?.dataset.a;
    if (!a) return;
    if (a === 'qc') {
      setState('qc'); log('Sent for QC');
      await wait(1400);
      if (st !== 'qc') return; // reset while QC was running
      log('QC approved on pre-production'); setState('ready'); say('QC approved');
    }
    if (a === 'schedule') { setState('scheduled'); log('Scheduled for 6:00 PM'); say('Scheduled for 6:00 PM'); }
    if (a === 'publish') {
      setState('live'); log(`Published v${version}`); say('Published. Pushing downstream…');
      burst(pl, ['rocket', 'sparkles', 'video'], 300, 300, 18);
      earn('pl');
      downstream();
    }
    if (a === 'edit') {
      version++;
      done.delete('subs');
      SECTIONS.find(x => x.k === 'subs').d = 'Hindi subtitle timing fixed · needs re-check';
      setState('editing'); renderSections();
      log(`Draft v${version} created from live`); say('Draft created. Live title untouched');
    }
    if (a === 'push') {
      setState('live'); log(`Fix pushed · v${version} live, title never went offline`);
      say('Fix is live. Zero downtime'); downstream();
    }
  });

  function reset() {
    version = 1; done = new Set(); imgFixed = false; clock = 0;
    SECTIONS.find(x => x.k === 'subs').d = 'English, Hindi';
    $('#pl-history').innerHTML = ''; $('#pl-down').hidden = true;
    log('Episode created under Season 1 · 12 fields inherited');
    st = 'draft'; renderSections(); setState('draft');
  }
  $('#pl-reset').addEventListener('click', () => { reset(); ftReset(); say('Demo reset'); });

  $('.con-tabs', pl).addEventListener('click', e => {
    const b = e.target.closest('[data-ctab]');
    if (!b) return;
    $$('.con-tabs button', pl).forEach(x => x.classList.toggle('on', x === b));
    $$('.con-view', pl).forEach(v => { v.hidden = v.dataset.cview !== b.dataset.ctab; });
  });

  // Feature: rows, audiences, schedule, live preview
  const ROWS = [
    { id: 'cw', n: 'Continue watching', h: 200, aud: ['all', 'cricket', 'kids'] },
    { id: 'new', n: 'New: Monsoon Diaries', h: 320, aud: ['all', 'cricket'], wide: true },
    { id: 'cricket', n: 'Live cricket', h: 140, aud: ['cricket', 'all'], wide: true },
    { id: 'top', n: 'Top 10 in India', h: 30, aud: ['all', 'cricket'] },
    { id: 'kids', n: 'Cartoons for kids', h: 50, aud: ['kids'] }
  ];
  const audName = { all: 'Everyone', cricket: 'Cricket fans', kids: 'Kids profile' };
  let order, aud, when, featured;

  function ftRender() {
    $('#ft-rows').innerHTML = order.map((r, i) => {
      const vis = r.aud.includes(aud);
      return `<li class="${vis ? '' : 'off'}" data-id="${r.id}"><span class="sw" style="--h:${r.h}"></span>
        <div class="nm"><b>${r.n}</b><small>${vis ? 'Shown to ' + audName[aud] : 'Hidden for ' + audName[aud]}</small></div>
        <button data-mv="-1" ${i === 0 ? 'disabled' : ''} aria-label="Move up">▲</button><button data-mv="1" ${i === order.length - 1 ? 'disabled' : ''} aria-label="Move down">▼</button></li>`;
    }).join('');
    $('#ft-for').textContent = audName[aud];
    $('#ft-preview').innerHTML = order.filter(r => r.aud.includes(aud)).map(r =>
      `<div class="mp-row ${r.wide ? 'wide' : ''}"><p>${r.n}</p><div>${`<i style="--h:${r.h}"></i>`.repeat(r.wide ? 2 : 3)}</div></div>`).join('');
  }
  function ftState(s) {
    featured = s;
    const p = $('#ft-state');
    p.textContent = s === 'live' ? 'Featured' : s === 'sched' ? 'Scheduled 6 PM' : 'Draft';
    p.className = 'pill ' + (s === 'live' ? 'live' : s === 'sched' ? 'go' : 'warn');
  }
  function changed() { if (featured) ftState(null); ftRender(); }
  function ftReset() { order = ROWS.slice(); aud = 'all'; when = 'now'; ftState(null);
    $$('#ft-aud button').forEach(b => b.classList.toggle('on', b.dataset.aud === 'all'));
    $$('.when button', pl).forEach(b => b.classList.toggle('on', b.dataset.when === 'now'));
    $('#ft-go').textContent = 'Feature now'; ftRender(); }

  $('#ft-rows').addEventListener('click', e => {
    const b = e.target.closest('[data-mv]');
    if (!b) return;
    const i = order.findIndex(r => r.id === b.closest('li').dataset.id), j = i + +b.dataset.mv;
    [order[i], order[j]] = [order[j], order[i]];
    changed();
  });
  $('#ft-aud').addEventListener('click', e => {
    const b = e.target.closest('[data-aud]');
    if (!b) return;
    aud = b.dataset.aud;
    $$('#ft-aud button').forEach(x => x.classList.toggle('on', x === b));
    ftRender();
  });
  $('.when', pl).addEventListener('click', e => {
    const b = e.target.closest('[data-when]');
    if (!b) return;
    when = b.dataset.when;
    $$('.when button', pl).forEach(x => x.classList.toggle('on', x === b));
    $('#ft-go').textContent = when === 'now' ? 'Feature now' : 'Schedule';
  });
  $('#ft-go').addEventListener('click', () => {
    if (when === 'now') {
      ftState('live');
      const mp = $('.mini-phone', pl); mp.classList.remove('flash'); void mp.offsetWidth; mp.classList.add('flash');
      setTimeout(() => mp.classList.remove('flash'), 900);
      say(`Featured on Home for ${audName[aud]}`);
      burst(pl, ['sparkles', 'award', 'video'], 470, 260, 14);
    } else { ftState('sched'); say('Scheduled. Goes live at 6:00 PM'); }
  });

  reset();
  ftReset();
}

/* ---------- 02 MX TakaTak: challenge ---------- */
{
  const ch = $('#ch'), join = $('#ch-join'), rec = $('#ch-rec'), done = $('#ch-done');
  let entries = 48210, busy = false;
  join.addEventListener('click', async () => {
    if (busy || join.classList.contains('done')) return;
    busy = true;
    rec.hidden = false;
    const cd = $('#ch-cd'), hint = $('#ch-hint');
    $('#ch-bar').style.width = '0';
    for (const n of ['3', '2', '1']) {
      cd.textContent = n; cd.style.animation = 'none'; void cd.offsetWidth; cd.style.animation = '';
      hint.textContent = 'Get ready…';
      await wait(550);
    }
    cd.textContent = '●';
    hint.textContent = 'Recording your Mirror Move…';
    await fill($('#ch-bar'), 1600);
    rec.hidden = true;
    entries++;
    $('#ch-count').textContent = fmt(entries);
    $('#ch-entry').textContent = '#' + fmt(entries);
    done.hidden = false;
    burst(ch, ['sparkles', 'flame', 'trophy', 'award'], 148, 230, 22);
    earn('ch');
    join.classList.add('done');
    join.textContent = `✓ Entered · #${fmt(entries)}`;
    busy = false;
  });
  $('#ch-back').addEventListener('click', () => { done.hidden = true; });
}

/* ---------- 02 Moj: live gifting ---------- */
{
  const gift = $('#gift'), stage = $('#gift-stage'), chat = $('#chat');
  const GOAL = 5000;
  let coins = 900, total = 1240, you = 0, hit = false, last = '', lastT = 0, combo = 0;
  const others = [{ n: '@sam.k', v: 2400 }, { n: '@pri_', v: 1650 }, { n: '@jay.r', v: 980 }];

  function renderGifters() {
    const all = [...others, ...(you ? [{ n: 'You', v: you, me: true }] : [])].sort((a, b) => b.v - a.v).slice(0, 3);
    $('#gifters').innerHTML = all.map((g, i) =>
      `<li class="${g.me ? 'you' : ''}"><b><i class="medal m${i}">${icon('award')}</i> ${g.n}</b><span>${fmt(g.v)} <i class="medal m0">${icon('coin')}</i></span></li>`).join('');
  }
  function say(html) {
    const li = document.createElement('li');
    li.innerHTML = html;
    chat.appendChild(li);
    while (chat.children.length > 6) chat.firstChild.remove();
  }
  function setGoal() {
    $('#goal-bar').style.width = Math.min(total / GOAL, 1) * 100 + '%';
    if (!hit && total >= GOAL) {
      hit = true;
      $('.goal', gift).classList.add('hit');
      earn('gift');
      $('.goal p', gift).innerHTML = `${icon('mic')} <b>Goal reached!</b> New song coming up`;
      say('<span class="g">Goal reached! Thank you all 🙏</span>');
      burst(gift, ['mic', 'sparkles', 'coin', 'music'], 148, 140, 24);
    }
  }
  function bumpWallet() {
    $('#coins').textContent = fmt(coins);
    const w = $('.wallet', gift); w.classList.remove('bump'); void w.offsetWidth; w.classList.add('bump');
  }
  function openCoins(title) {
    $('#coin-sheet .ov-h').textContent = title;
    $('#coin-sheet').hidden = false;
  }

  $$('.gift-tray button', gift).forEach(b => b.addEventListener('click', () => {
    const cost = +b.dataset.cost;
    if (coins < cost) return openCoins('Out of coins');
    coins -= cost; total += cost; you += cost;
    bumpWallet();

    const g = document.createElement('span');
    g.className = 'fly g-' + b.dataset.gift; g.innerHTML = icon(b.dataset.gift);
    g.style.left = (25 + Math.random() * 45) + '%';
    g.style.setProperty('--dx', (Math.random() * 80 - 40) + 'px');
    stage.appendChild(g);
    setTimeout(() => g.remove(), 1700);

    const now = Date.now();
    combo = (b.dataset.gift === last && now - lastT < 1300) ? combo + 1 : 1;
    last = b.dataset.gift; lastT = now;
    if (combo > 1) {
      const c = $('#combo');
      c.innerHTML = `<span class="g-${b.dataset.gift}">${icon(b.dataset.gift)}</span> x${combo} COMBO!`;
      c.classList.remove('show'); void c.offsetWidth; c.classList.add('show');
    }
    say(`<b>you</b> sent <span class="g">${b.dataset.name} <i class="g-${b.dataset.gift}">${icon(b.dataset.gift)}</i>${combo > 1 ? ' x' + combo : ''}</span>`);
    renderGifters();
    setGoal();
  }));
  $('#recharge').addEventListener('click', () => openCoins('Get coins'));
  $('[data-topup]', gift).addEventListener('click', e => {
    coins += +e.target.dataset.topup;
    bumpWallet();
    $('#coin-sheet').hidden = true;
  });

  const pool = [
    ['priya', 'this voice 😭🔥'], ['rahul', `sent <span class="g">Rose <i class="g-flower">${icon('flower')}</i></span>`], ['ana', 'play Tum Hi Ho next!'],
    ['vik', '❤️❤️❤️'], ['sam.k', `sent <span class="g">Diamond <i class="g-gem">${icon('gem')}</i></span>`], ['neha', 'from Pune 👋'], ['jay.r', 'goosebumps fr']
  ];
  let pi = 0;
  whileVisible(gift, () => {
    const [u, m] = pool[pi++ % pool.length];
    say(`<b>${u}</b>${m}`);
    const v = $('#viewers');
    v.textContent = fmt(+v.textContent.replace(/,/g, '') + Math.round(Math.random() * 40 - 12));
  }, 1700);
  whileVisible(gift, () => {
    const h = document.createElement('span');
    h.className = 'heart';
    h.innerHTML = icon('heart'); h.style.color = ['#ff4d7d', '#ffbf1f', '#ff7a3d', '#ff6bd5'][Math.floor(Math.random() * 4)];
    h.style.setProperty('--dx', (Math.random() * -60) + 'px');
    stage.appendChild(h);
    setTimeout(() => h.remove(), 2600);
  }, 650);

  renderGifters();
  setGoal();
  say('<b>priya</b>this voice 😭🔥');
  say(`<b>sam.k</b>sent <span class="g">Rocket <i class="g-rocket">${icon('rocket')}</i></span>`);
}

/* ---------- 03 Moj: comments ---------- */
{
  const cm = $('#cm'), list = $('#cm-list'), input = $('#cm-text'), toast = $('#cm-toast');
  const following = new Set(['ananya', 'kabir.sings']);
  const hue = { ananya: 20, dev_k: 200, 'kabir.sings': 35, trollz99: 0, 'meera.r': 290, 'arjun.flips': 120, you: 160 };
  let replyTo = null, toastT;

  const data = [
    { user: 'ananya', text: 'The transition at 0:12 😮', likes: 214, pinned: true },
    { user: 'dev_k', text: 'Tutorial please!!', likes: 88, replies: [{ user: 'kabir.sings', creator: true, text: 'Dropping one Friday 🙌', likes: 40 }] },
    { user: 'trollz99', text: 'u r so bad at this lol', likes: 2 },
    { user: 'meera.r', text: 'Saving this for later 📌', likes: 31 },
    { user: 'arjun.flips', text: 'Duet? 👀', likes: 57 },
  ];

  function say(msg) {
    toast.textContent = msg; toast.classList.add('show');
    clearTimeout(toastT); toastT = setTimeout(() => toast.classList.remove('show'), 1600);
  }
  function plus(u) {
    if (u === 'you') return '';
    const on = following.has(u);
    return `<button class="plus ${on ? 'on' : ''}" data-u="${u}" aria-label="${on ? 'Unfollow' : 'Follow'} ${u}">${on ? '✓' : '+'}</button>`;
  }
  function item(c, nested) {
    const li = document.createElement('li');
    li.dataset.user = c.user;
    const mine = c.user === 'you';
    li.innerHTML = `
      <div class="av-wrap"><span class="avatar ${nested ? '' : ''}" style="--h:${hue[c.user] ?? 250}">${c.user[0].toUpperCase()}</span>${plus(c.user)}</div>
      <div class="cm-body">
        ${c.pinned ? `<span class="pin-tag">${icon('pin')} Pinned by creator</span>` : ''}
        <button class="cm-user">${c.user}</button>${c.creator ? '<span class="creator-tag">CREATOR</span>' : ''}
        <p></p>
        <div class="cm-actions">
          ${nested ? '' : '<button class="cm-reply">Reply</button>'}
          ${nested || mine ? '' : `<button class="cm-video">${icon('video')} Video reply</button>`}
          <button class="more" aria-label="More">⋯</button>
        </div>
        ${nested ? '' : '<ul class="cm-thread"></ul>'}
      </div>
      <button class="like"><i>♡</i><span>${c.likes}</span></button>`;
    $('p', li).textContent = c.text;
    if (c.pinned) li.classList.add('pinned');
    (c.replies || []).forEach(r => $('.cm-thread', li).appendChild(item(r, true)));
    return li;
  }
  function count() { $('#cm-count').textContent = $$('li[data-user]', list).length; }
  function setFollow(u, on) {
    on ? following.add(u) : following.delete(u);
    $$(`.plus[data-u="${u}"]`, list).forEach(p => {
      p.classList.toggle('on', on); p.textContent = on ? '✓' : '+';
      p.classList.remove('pop'); void p.offsetWidth; p.classList.add('pop');
    });
    const pf = $('#pf-follow');
    if ($('#pf-name').textContent === '@' + u) { pf.classList.toggle('on', on); pf.textContent = on ? '✓ Following' : '+ Follow'; }
    say(on ? `Following @${u}` : `Unfollowed @${u}`);
  }
  function closeMenus() { $$('.menu', list).forEach(m => m.remove()); }
  function gone(li, msg) {
    li.removeAttribute('data-user');
    li.className = '';
    li.innerHTML = `<p class="gone">${msg}</p>`;
  }

  data.forEach(c => list.appendChild(item(c)));
  count();

  list.addEventListener('click', e => {
    const t = e.target, li = t.closest('li[data-user]');
    if (!t.closest('.menu') && !t.closest('.more')) closeMenus();
    if (!li) return;
    const u = li.dataset.user;

    if (t.closest('.plus')) return setFollow(u, !following.has(u));

    const like = t.closest('.like');
    if (like && like.parentElement === li) {
      const on = like.classList.toggle('on'), n = $('span', like);
      n.textContent = +n.textContent + (on ? 1 : -1);
      $('i', like).textContent = on ? '♥︎' : '♡';
      return;
    }
    if (t.closest('.cm-reply')) {
      replyTo = li; input.placeholder = `Reply to @${u}…`; input.focus(); return;
    }
    if (t.closest('.cm-user')) {
      $('#pf-name').textContent = '@' + u;
      $('#pf-av').textContent = u[0].toUpperCase();
      $('#pf-av').style.setProperty('--h', hue[u] ?? 250);
      const pf = $('#pf-follow'), on = following.has(u);
      pf.classList.toggle('on', on); pf.textContent = on ? '✓ Following' : '+ Follow';
      pf.hidden = u === 'you';
      $('#cm-profile').hidden = false;
      return;
    }
    if (t.closest('.cm-video')) {
      $('#vr-user').textContent = '@' + u;
      $('#vr-text').textContent = $('.cm-body > p', li).textContent;
      $('#vr-bar').style.width = '0';
      $('#vr-hint').textContent = 'Tap to record your video reply';
      $('#vr-rec').classList.remove('on');
      $('#cm-cam').hidden = false;
      return;
    }
    if (t.closest('.more')) {
      closeMenus();
      const m = document.createElement('div');
      m.className = 'menu';
      m.innerHTML = u === 'you'
        ? `<button class="danger" data-act="delete">${icon('trash')} Delete</button>`
        : `<button data-act="report">${icon('flag')} Report</button><button class="danger" data-act="block">${icon('ban')} Block @${u}</button>`;
      li.style.position = 'relative';
      m.style.top = (t.closest('.more').offsetTop + 18) + 'px';
      li.appendChild(m);
      return;
    }
    const act = t.closest('[data-act]');
    if (act) {
      const a = act.dataset.act;
      if (a === 'delete') { li.remove(); say('Comment deleted'); }
      if (a === 'report') { gone(li, icon('flag') + ' Reported. Thanks for keeping comments safe.'); say('Report sent'); }
      if (a === 'block') {
        $$(`li[data-user="${u}"]`, list).forEach((x, i) => i === 0 ? gone(x, `${icon('ban')} You blocked @${u}. Their comments are hidden.`) : x.remove());
        following.delete(u); say(`Blocked @${u}`);
      }
      count();
    }
  });

  $('#cm-form').addEventListener('submit', e => {
    e.preventDefault();
    const text = input.value.trim();
    if (!text) return;
    const li = item({ user: 'you', text, likes: 0 }, !!replyTo);
    (replyTo ? $('.cm-thread', replyTo) : list).appendChild(li);
    li.scrollIntoView({ block: 'nearest' });
    replyTo = null; input.placeholder = 'Add a comment…'; input.value = '';
    count();
    earn('cm');
  });

  $('#pf-follow').addEventListener('click', () => {
    const u = $('#pf-name').textContent.slice(1);
    setFollow(u, !following.has(u));
  });

  $('#vr-rec').addEventListener('click', async e => {
    const r = e.currentTarget;
    if (r.classList.contains('on')) return;
    r.classList.add('on');
    $('#vr-hint').textContent = '● Recording…';
    await fill($('#vr-bar'), 2000);
    r.classList.remove('on');
    $('#vr-hint').textContent = 'Posted. The comment is now a video.';
    burst(cm, ['video', 'sparkles', 'message'], 148, 300, 14);
    earn('cm');
  });
}

/* ---------- 04 Moj: sound → creation ---------- */
{
  const au = $('#au'), wave = $('#wave'), disc = $('#au-disc'), play = $('#au-play');
  let uses = 12400, speeds = ['0.5x', '1x', '2x'], si = 1;
  for (let i = 0; i < 26; i++) {
    const b = document.createElement('i');
    b.style.setProperty('--h', (25 + Math.random() * 75) + '%');
    b.style.setProperty('--dl', (Math.random() * -.5) + 's');
    wave.appendChild(b);
  }
  const go = v => $$('.au-view', au).forEach(x => { x.hidden = x.dataset.view !== v; });

  play.addEventListener('click', () => {
    const on = wave.classList.toggle('playing');
    disc.classList.toggle('playing', on);
    play.textContent = on ? '❚❚' : '▶';
  });
  $('#au-save').addEventListener('click', e => {
    const on = e.currentTarget.classList.toggle('on');
    e.currentTarget.textContent = on ? '★' : '☆';
  });
  au.addEventListener('click', e => {
    const g = e.target.closest('[data-go]');
    if (g) {
      go(g.dataset.go);
      if (g.dataset.go === 'done') {
        uses++;
        $('#au-uses').textContent = fmt(uses);
        $('#au-joined').textContent = fmt(uses);
        burst(au, ['sparkles', 'music', 'video'], 148, 260, 22);
        earn('au');
      }
      if (g.dataset.go === 'browse') { $('#au-bar').style.width = '0'; $('#au-hint').textContent = 'Hold the vibe. Tap to record.'; }
    }
    const tool = e.target.closest('[data-tool]');
    if (tool) {
      if (tool.dataset.tool === 'speed') { si = (si + 1) % 3; tool.firstChild.textContent = speeds[si]; }
      else tool.classList.toggle('on');
    }
    const chip = e.target.closest('.len-chips button');
    if (chip) $$('.len-chips button', au).forEach(c => c.classList.toggle('on', c === chip));
  });
  $('#au-rec').addEventListener('click', async e => {
    const r = e.currentTarget;
    if (r.classList.contains('on')) return;
    r.classList.add('on');
    $('#au-hint').textContent = '● Recording with Monsoon Lo-fi…';
    await fill($('#au-bar'), 2400);
    r.classList.remove('on');
    go('post');
  });
}

/* ---------- 05 Sony: cancellation ---------- */
{
  const cx = $('#cx');
  const offers = {
    price: { tag: 'Stay for less', h: 'Keep watching for less', p: 'Switch to the Mobile plan. Live sports and your watchlist, on your phone.', btn: () => 'Switch to Mobile', saved: () => 'Switched to the Mobile plan from 14 Mar.' },
    done: { tag: 'Coming up', h: '3 new seasons land this month', p: 'Pause instead. We’ll hold your profile and watchlist and remind you when they drop.', chips: ['1 month', '2 months', '3 months'], pick: 0, btn: m => `Pause for ${m}`, saved: m => `Paused for ${m}. We’ll remind you before new seasons drop.` },
    time: { tag: 'Take a break', h: 'A break, not a goodbye', p: 'Pause with no charges. Your history and watchlist stay put.', chips: ['1 month', '2 months', '3 months'], pick: 2, btn: m => `Pause for ${m}`, saved: m => `Paused for ${m}. No charges until then.` }
  };
  let reason = 'price', months = '';
  const dotsFor = { 0: 1, 1: 2, 2: 3, 3: 4, 4: 4, 5: 4 };

  function showOffer() {
    const o = offers[reason];
    $('#cx-tag').textContent = o.tag;
    $('#cx-offer-h').textContent = o.h;
    $('#cx-offer-p').textContent = o.p;
    const chips = $('#cx-chips');
    chips.innerHTML = (o.chips || []).map((c, i) => `<button class="${i === o.pick ? 'on' : ''}">${c}</button>`).join('');
    months = o.chips ? o.chips[o.pick] : '';
    $('#cx-offer-btn').textContent = o.btn(months);
  }
  $('#cx-chips').addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    $$('#cx-chips button').forEach(c => c.classList.toggle('on', c === b));
    months = b.textContent;
    $('#cx-offer-btn').textContent = offers[reason].btn(months);
  });
  cx.addEventListener('click', e => {
    const b = e.target.closest('[data-next]');
    if (!b) return;
    if (b.dataset.reason) { reason = b.dataset.reason; showOffer(); }
    const next = b.dataset.next;
    if (next === '4') $('#cx-saved').textContent = b.dataset.saved || offers[reason].saved(months);
    $$('.cx-step', cx).forEach(s => { s.hidden = s.dataset.step !== next; });
    $$('#cx-dots i').forEach((d, i) => d.classList.toggle('on', i < dotsFor[next]));
    if (next === '4') burst(cx, ['sparkles', 'heart', 'check'], 148, 200, 18);
    if (next === '4' || next === '5') earn('cx');
  });
}

/* ---------- 06 TripCash (mirrors the real app's convert + expenses + summary) ---------- */
{
  const tc = $('#tc');
  // Illustrative INR rates
  const cur = {
    EUR: { sym: '€', name: 'Euro', rate: 92.8, start: '50' },
    THB: { sym: '฿', name: 'Thai Baht', rate: 2.55, start: '1200' },
    JPY: { sym: '¥', name: 'Japanese Yen', rate: 0.57, start: '3000' },
    USD: { sym: '$', name: 'US Dollar', rate: 85.6, start: '40' }
  };
  const order = Object.keys(cur);
  let c = 'EUR', amt = '50', side = 'away', street = false, mk = 3;
  const money = n => n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  function calc() {
    const r = cur[c].rate * (street ? 1 + mk / 100 : 1);
    const v = parseFloat(amt) || 0;
    const home = side === 'away' ? v * r : v, away = side === 'away' ? v : v / r;
    $('#tc-away').textContent = side === 'away' ? (amt || '0') : (v ? money(away) : '0');
    $('#tc-home').textContent = side === 'home' ? (amt || '0') : (v ? money(home) : '0');
    $('#tc-flag').textContent = cur[c].sym;
    $('#tc-code').textContent = c;
    $('#tc-sym').textContent = cur[c].sym;
    $('#tc-name').textContent = `${cur[c].sym} · ${cur[c].name}`;
    $('#tc-mk').textContent = mk;
    const sw = $('#tc-street .switch');
    sw.setAttribute('aria-checked', street);
    $('#tc-street').classList.toggle('on', street);
    const extra = away * cur[c].rate * mk / 100;
    $('#tc-note').innerHTML = street
      ? `The desk’s ${mk}% markup adds <b>₹${fmt(extra)}</b>. This is what you’ll actually be handed.`
      : 'Market rate. Turn on street rate to see what the desk really charges.';
  }
  $('#tc-keys').addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    const k = b.dataset.k === 'del' ? 'del' : b.textContent;
    if (k === 'del') amt = amt.slice(0, -1);
    else if (k === '.' && amt.includes('.')) return;
    else if (amt.length >= 7) return;
    else amt = (amt === '0' && k !== '.') ? k : amt + k;
    calc();
  });
  // Tap a row to type in that currency (the real app converts both ways)
  $$('.tc-row', tc).forEach(row => row.addEventListener('click', e => {
    if (e.target.closest('.swap') || row.dataset.side === side) return;
    side = row.dataset.side; amt = '';
    $$('.tc-row', tc).forEach(x => x.classList.toggle('on', x === row));
    calc();
  }));
  $('#tc-swap').addEventListener('click', () => {
    c = order[(order.indexOf(c) + 1) % order.length];
    side = 'away'; amt = cur[c].start;
    $$('.tc-row', tc).forEach(x => x.classList.toggle('on', x.dataset.side === 'away'));
    calc();
  });
  // Lead the way: street rate on → pulse Expenses; Expenses open → pulse Summary
  const lead = el => { $$('.tc-nudge', tc).forEach(x => x.classList.remove('tc-nudge')); el?.classList.add('tc-nudge'); };
  let splitSeen = false;
  $('#tc-street .switch').addEventListener('click', () => { street = !street; calc(); if (street && !splitSeen) lead($('.tc-seg [data-tab="split"]', tc)); });
  $('#tc-mk-minus').addEventListener('click', () => { mk = Math.max(0, mk - 0.5); street = true; calc(); });
  $('#tc-mk-plus').addEventListener('click', () => { mk = Math.min(10, mk + 0.5); street = true; calc(); });
  $('.tc-seg', tc).addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    $$('.tc-seg button', tc).forEach(x => x.classList.toggle('on', x === b));
    $$('.tc-view', tc).forEach(v => { v.hidden = v.dataset.view !== b.dataset.tab; });
    tc.classList.toggle('split', b.dataset.tab === 'split');
    if (b.dataset.tab === 'split') { lead(splitSeen ? null : $('#tc-settle')); splitSeen = true; }
  });

  // Expenses + settle up in the fewest transfers
  const names = { Y: 'You', A: 'Aisha', R: 'Rohan', M: 'Meera' };
  const all = { Y: 1, A: 1, R: 1, M: 1 };
  const exps = [
    { ico: 'food', what: 'Dinner at Alfama', by: 'A', amt: 120, w: all, how: 'Equal' },
    { ico: 'bed', what: 'Apartment, 3 nights', by: 'M', amt: 480, w: { Y: 2, A: 1, R: 1, M: 2 }, how: 'Shares 2:1:1:2' },
    { ico: 'ticket', what: 'Wine tasting', by: 'R', amt: 90, w: { A: 1, R: 1, M: 1 }, how: 'Equal · not You' },
    { ico: 'car', what: 'Tram 28 tickets', by: 'Y', amt: 36, w: all, how: 'Equal' }
  ];
  const extra = [
    { ico: 'food', what: 'Pastéis & coffee', by: 'Y', amt: 18, w: all, how: 'Equal' },
    { ico: 'car', what: 'Taxi to airport', by: 'A', amt: 44, w: all, how: 'Equal' },
    { ico: 'ticket', what: 'Fado show', by: 'M', amt: 100, w: { Y: 1, R: 1, M: 1 }, how: 'Equal · not Aisha' }
  ];
  let xi = 0;
  const inr = n => '₹' + money(n * cur.EUR.rate);

  function row(x) {
    const li = document.createElement('li');
    li.innerHTML = `<span class="ico">${icon(x.ico)}</span><div><b>${x.what}</b><small>${x.by === 'Y' ? 'You' : names[x.by]} paid · ${x.how}</small></div><span class="amtx">${x.amt.toFixed(2)} EUR<small>≈ ${inr(x.amt)}</small></span>`;
    return li;
  }
  function totals() {
    const t = exps.reduce((a, x) => a + x.amt, 0);
    $('#tc-sum').textContent = inr(t);
    $('#tc-cnt').textContent = `${exps.length} expenses · in INR`;
  }
  exps.forEach(x => $('#tc-exp').appendChild(row(x)));
  totals();

  $('#tc-add').addEventListener('click', () => {
    const x = extra[xi++ % extra.length];
    exps.push(x);
    const li = row(x);
    $('#tc-exp').appendChild(li);
    li.scrollIntoView({ block: 'nearest' });
    totals();
  });

  function balances() {
    const bal = { Y: 0, A: 0, R: 0, M: 0 }, paid = { Y: 0, A: 0, R: 0, M: 0 };
    exps.forEach(x => {
      const total = Object.values(x.w).reduce((a, b) => a + b, 0);
      bal[x.by] += x.amt; paid[x.by] += x.amt;
      for (const [p, s] of Object.entries(x.w)) bal[p] -= x.amt * s / total;
    });
    return { bal, paid };
  }
  function settle(bal) {
    const cents = Object.entries(bal).map(([p, v]) => [p, Math.round(v * 100)]);
    const debt = cents.filter(([, v]) => v < 0).map(([p, v]) => ({ p, v: -v })).sort((a, b) => b.v - a.v);
    const cred = cents.filter(([, v]) => v > 0).map(([p, v]) => ({ p, v })).sort((a, b) => b.v - a.v);
    const out = [];
    while (debt.length && cred.length) {
      const d = debt[0], k = cred[0], m = Math.min(d.v, k.v);
      out.push({ from: d.p, to: k.p, v: m / 100 });
      d.v -= m; k.v -= m;
      if (!d.v) debt.shift();
      if (!k.v) cred.shift();
      debt.sort((a, b) => b.v - a.v); cred.sort((a, b) => b.v - a.v);
    }
    return out;
  }
  $('#tc-settle').addEventListener('click', () => {
    lead(null);
    const { bal, paid } = balances(), t = settle(bal);
    $('#tc-n').textContent = t.length;
    $('#tc-transfers').innerHTML = t.map((x, i) =>
      `<li style="animation-delay:${i * .1}s"><b>${names[x.from]} → ${names[x.to]}</b><span>${inr(x.v)}</span><button class="paid">Mark paid</button></li>`).join('');
    $('#tc-bals').innerHTML = Object.keys(names).map(p => {
      const v = bal[p], gets = v > 0.004;
      return `<li><b>${names[p]}</b><small>paid ${inr(paid[p])}</small><span class="${gets ? 'gets' : 'owes'}">${gets ? 'gets' : 'owes'} ${inr(Math.abs(v))}</span></li>`;
    }).join('');
    $('#tc-sheet').hidden = false;
    earn('tc');
  });
  $('#tc-transfers').addEventListener('click', e => {
    const b = e.target.closest('.paid');
    if (!b || b.classList.contains('done')) return;
    b.classList.add('done'); b.textContent = '✓ Paid';
    b.closest('li').classList.add('done');
    if ($$('#tc-transfers .paid:not(.done)').length === 0) {
      burst(tc, ['wallet', 'sparkles', 'check'], 148, 300, 14);
      $('#tc-n').textContent = '0';
    }
  });

  calc();
}

/* ---------- 07 Mu Sigma: grocery distribution-centre data lake ---------- */
// Illustrative tables and numbers, not the client's real schema or data.
{
  const ms = $('#ms');
  const ZONES = { raw: 'Raw · landed as-is', curated: 'Curated · cleaned and joined', mart: 'Marts · ready to answer' };
  const T = {
    wms_task_events: { z: 'raw', d: 'Every task the warehouse system logs: receive, put away, pick, load.', part: 'dt, dc_id',
      cols: [['event_id', 'string', '', 1], ['dc_id', 'string', 'One of the 54 grocery DCs'], ['associate_id', 'string', 'Hashed worker ID'], ['task_type', 'string', 'RECEIVE · PUTAWAY · PICK · LOAD'], ['item_id', 'bigint'], ['units', 'int'], ['start_ts', 'timestamp'], ['end_ts', 'timestamp']],
      rows: [['e81f02', 'DC-01', 'a7c2…', 'PICK', '4471029', '24', '06:12:08', '06:13:51'], ['e81f03', 'DC-01', 'a7c2…', 'PICK', '3307114', '6', '06:13:55', '06:14:40'], ['e81f9a', 'DC-02', '19bd…', 'PUTAWAY', '5120876', '80', '06:14:02', '06:21:37']],
      down: ['dc_activity'] },
    labor_punches: { z: 'raw', d: 'Clock-ins and clock-outs from time and attendance.', part: 'dt, dc_id',
      cols: [['associate_id', 'string', 'Hashed worker ID', 1], ['dc_id', 'string'], ['shift_id', 'string'], ['dept', 'string', 'Dry · Chill · Freezer · Shipping'], ['punch_in', 'timestamp'], ['punch_out', 'timestamp']],
      rows: [['a7c2…', 'DC-01', 'S1', 'Chill', '05:58', '14:31'], ['19bd…', 'DC-02', 'S1', 'Freezer', '06:02', '14:40'], ['c03e…', 'DC-01', 'S2', 'Shipping', '14:00', '22:35']],
      down: ['dc_activity'] },
    inbound_receipts: { z: 'raw', d: 'Supplier deliveries received at the dock, by trailer.', part: 'dt, dc_id',
      cols: [['asn_id', 'string', 'Advance ship notice', 1], ['vendor_id', 'int'], ['dc_id', 'string'], ['trailer_id', 'string'], ['item_id', 'bigint'], ['cases', 'int'], ['received_ts', 'timestamp']],
      rows: [['ASN-77120', '20418', 'DC-01', 'TR-5521', '4471029', '420', '04:40'], ['ASN-77134', '11902', 'DC-02', 'TR-0937', '5120876', '960', '05:15'], ['ASN-77141', '20418', 'DC-01', 'TR-5528', '3307114', '300', '05:52']],
      down: ['dc_activity', 'landed_cost'] },
    outbound_loads: { z: 'raw', d: 'Trailers loaded and dispatched to stores.', part: 'dt, dc_id',
      cols: [['load_id', 'string', '', 1], ['dc_id', 'string'], ['store_id', 'int'], ['trailer_id', 'string'], ['cube_fill_pct', 'decimal'], ['route_miles', 'decimal'], ['depart_ts', 'timestamp']],
      rows: [['LD-30219', 'DC-01', '2287', 'TR-7740', '0.93', '118.4', '09:20'], ['LD-30220', 'DC-01', '1934', 'TR-7752', '0.88', '64.0', '09:45'], ['LD-30307', 'DC-02', '3310', 'TR-1206', '0.97', '201.7', '10:05']],
      down: ['abc_touchpoint_cost'] },
    dc_activity: { z: 'curated', d: 'Worker-level activity: who handled which item, at which touchpoint, for how long.', part: 'month, dc_id',
      cols: [['associate_id', 'string', 'Hashed worker ID'], ['dc_id', 'string'], ['item_id', 'bigint'], ['touchpoint', 'string', 'Receiving · Putaway & storage · Picking · Outbound load'], ['minutes', 'decimal', 'Labour minutes on this item'], ['units', 'int'], ['month', 'string']],
      rows: [['a7c2…', 'DC-01', '4471029', 'Picking', '1.72', '24', '2019-06'], ['19bd…', 'DC-02', '5120876', 'Putaway', '7.58', '80', '2019-06'], ['c03e…', 'DC-01', '4471029', 'Outbound', '0.94', '24', '2019-06']],
      up: ['wms_task_events', 'labor_punches', 'inbound_receipts'], down: ['abc_touchpoint_cost'] },
    item_dim: { z: 'curated', d: 'One row per product: pack, size and storage temperature.', part: 'none',
      cols: [['item_id', 'bigint', '', 1], ['description', 'string'], ['category', 'string'], ['case_pack', 'int', 'Units per case'], ['cube_cu_ft', 'decimal', 'Space one case takes'], ['temp_zone', 'string', 'AMBIENT · CHILLED · FROZEN']],
      rows: [['4471029', 'Whole milk, 1 gal', 'Dairy', '4', '1.10', 'CHILLED'], ['3307114', 'Eggs, 12 ct', 'Dairy', '15', '0.95', 'CHILLED'], ['5120876', 'Frozen pizza', 'Frozen', '12', '1.45', 'FROZEN']],
      down: ['abc_touchpoint_cost', 'landed_cost'] },
    dc_dim: { z: 'curated', d: 'The 54 grocery distribution centres in the network.', part: 'none',
      cols: [['dc_id', 'string', '', 1], ['region', 'string'], ['temp_zones', 'string', 'Which temperatures it can store'], ['dock_doors', 'int'], ['stores_served', 'int']],
      rows: [['DC-02', 'Southeast', 'AMB · CHL · FRZ', '96', '118'], ['DC-01', 'Midwest', 'AMB · CHL', '72', '94'], ['DC-03', 'Southwest', 'AMB · CHL · FRZ', '110', '131']],
      down: ['abc_touchpoint_cost'] },
    cost_pools: { z: 'curated', d: 'Each DC’s monthly costs, grouped into pools and turned into a cost per labour minute.', part: 'month',
      cols: [['dc_id', 'string'], ['month', 'string'], ['pool', 'string', 'LABOUR · EQUIPMENT · FACILITY · ENERGY'], ['amount_usd', 'decimal'], ['paid_minutes', 'bigint'], ['cost_per_min', 'decimal', 'amount_usd ÷ paid_minutes']],
      rows: [['DC-01', '2019-06', 'LABOUR', '2,418,300', '6,912,000', '0.350'], ['DC-01', '2019-06', 'ENERGY', '311,900', '6,912,000', '0.045'], ['DC-02', '2019-06', 'FACILITY', '702,450', '8,064,000', '0.087']],
      down: ['abc_touchpoint_cost'] },
    abc_touchpoint_cost: { z: 'mart', d: 'Activity-based costing: cost per unit at every handling touchpoint.', part: 'month',
      cols: [['item_id', 'bigint'], ['dc_id', 'string'], ['touchpoint', 'string', 'Inbound freight → store delivery'], ['cost_per_unit', 'decimal', 'USD'], ['month', 'string']],
      rows: [['4471029', 'DC-01', 'Receiving', '0.031', '2019-06'], ['4471029', 'DC-01', 'Picking', '0.058', '2019-06'], ['5120876', 'DC-02', 'Putaway & storage', '0.207', '2019-06']],
      up: ['dc_activity', 'item_dim', 'dc_dim', 'cost_pools', 'outbound_loads'], down: ['landed_cost'] },
    landed_cost: { z: 'mart', d: 'True landed cost per unit: purchase price plus every touchpoint to the shelf.', part: 'month',
      cols: [['item_id', 'bigint'], ['dc_id', 'string'], ['purchase_cost', 'decimal', 'What the supplier charges'], ['handling_cost', 'decimal', 'Sum of all touchpoints'], ['landed_cost', 'decimal', 'What it really costs on the shelf'], ['month', 'string']],
      rows: [['4471029', 'DC-01', '2.05', '0.45', '2.50', '2019-06'], ['3307114', 'DC-01', '1.20', '0.34', '1.54', '2019-06'], ['5120876', 'DC-02', '3.10', '0.62', '3.72', '2019-06']],
      up: ['abc_touchpoint_cost', 'inbound_receipts', 'item_dim'] }
  };
  const TP = ['Inbound freight', 'Receiving', 'Putaway & storage', 'Picking', 'Outbound load', 'Store delivery'];
  const SW = ['#ff6a3d', '#ffbf1f', '#2ee6ff', '#8b5cff', '#ff2e93', '#22e3b5'];
  const ITEMS = [
    ['Whole milk, 1 gal', 'CHILLED', 2.05, [0.11, 0.03, 0.09, 0.06, 0.04, 0.12]],
    ['Bananas, 1 lb', 'CHILLED', 0.38, [0.06, 0.02, 0.05, 0.03, 0.02, 0.05]],
    ['Eggs, 12 ct', 'CHILLED', 1.20, [0.07, 0.03, 0.06, 0.07, 0.03, 0.08]],
    ['Sliced bread', 'AMBIENT', 1.15, [0.05, 0.02, 0.03, 0.04, 0.03, 0.06]],
    ['Frozen pizza', 'FROZEN', 3.10, [0.13, 0.03, 0.21, 0.06, 0.05, 0.14]]
  ];
  const usd = v => '$' + v.toFixed(2);
  let cur = 'dc_activity', sub = 'cols';

  $('#ms-tree').innerHTML = Object.keys(ZONES).map(z => `<p>${z} <i>· ${ZONES[z].split(' · ')[1]}</i></p>` +
    Object.keys(T).filter(k => T[k].z === z).map(k => `<button data-tb="${k}">${k}</button>`).join('')).join('');

  function show() {
    const t = T[cur];
    $$('#ms-tree button').forEach(b => b.classList.toggle('on', b.dataset.tb === cur));
    const tree = $('#ms-tree'), onBtn = $('.on', tree); // phones: the tree is a sideways strip
    if (tree.scrollWidth > tree.clientWidth) tree.scrollLeft = onBtn.offsetLeft - tree.offsetLeft - 8;
    $('#ms-crumb').textContent = cur;
    $('#ms-name').textContent = cur;
    $('#ms-desc').textContent = t.d;
    const zone = $('#ms-zone'); zone.textContent = t.z; zone.className = `pill ms-zone-${t.z}`;
    $$('#ms-sub button').forEach(b => b.classList.toggle('on', b.dataset.msub === sub));
    const pane = $('#ms-pane');
    if (sub === 'cols') pane.innerHTML = `<ul class="ms-cols">${t.cols.map(([n, ty, note, pk]) => `<li${pk ? ' class="pk"' : ''}><code>${n}</code><em>${ty}</em>${note ? `<small>${note}</small>` : ''}</li>`).join('')}</ul><p class="ms-part">PARTITIONED BY (${t.part})</p>`;
    if (sub === 'sample') pane.innerHTML = `<table class="ms-table"><thead><tr>${t.cols.map(c => `<th>${c[0]}</th>`).join('')}</tr></thead><tbody>${t.rows.map(r => `<tr>${r.map(v => `<td>${v}</td>`).join('')}</tr>`).join('')}</tbody></table><p class="ms-part">3 rows · illustrative</p>`;
    if (sub === 'lineage') {
      const pills = a => (a || []).map(k => `<span data-go="${k}">${k}</span>`).join('<i>·</i>') || '<i>none, this is where data lands</i>';
      pane.innerHTML = `<div class="ms-lin"><div><b>Built from</b>${pills(t.up)}</div><div><b>This table</b><span class="me">${cur}</span></div><div><b>Feeds</b>${(t.down || []).length ? pills(t.down) : '<i>the business: the final answer</i>'}</div></div>`;
    }
    pane.style.animation = 'none'; void pane.offsetWidth; pane.style.animation = '';
  }

  $('#ms-tree').addEventListener('click', e => { const b = e.target.closest('[data-tb]'); if (b) { cur = b.dataset.tb; show(); } });
  $('#ms-sub').addEventListener('click', e => { const b = e.target.closest('[data-msub]'); if (b) { sub = b.dataset.msub; show(); } });
  $('#ms-pane').addEventListener('click', e => { const g = e.target.closest('[data-go]'); if (g) { cur = g.dataset.go; show(); } });

  function tab(name) {
    $$('[data-mtab]', ms).forEach(b => b.classList.toggle('on', b.dataset.mtab === name));
    $$('[data-mview]', ms).forEach(v => { v.hidden = v.dataset.mview !== name; });
  }
  $('.con-tabs', ms).addEventListener('click', e => { const b = e.target.closest('[data-mtab]'); if (b) tab(b.dataset.mtab); });

  const SQL = `-- allocate each DC's monthly cost pools to products,
-- by the minutes workers spent handling them
SELECT   i.description,
         a.touchpoint,
         SUM(a.minutes * p.cost_per_min)
           / SUM(a.units)          AS cost_per_unit
FROM     dc_activity a
JOIN     item_dim   i ON a.item_id = i.item_id
JOIN    (SELECT dc_id, month,
                 SUM(cost_per_min) AS cost_per_min
          FROM   cost_pools
          GROUP BY dc_id, month) p
           ON a.dc_id = p.dc_id
          AND a.month = p.month
WHERE    a.month BETWEEN '2019-01' AND '2019-12'
GROUP BY i.description, a.touchpoint;`;
  $('#ms-sql').innerHTML = SQL.split('\n').map(l => l.startsWith('--') ? `<span class="c">${l}</span>`
    : l.replace(/'[^']*'/g, m => `<span class="s">${m}</span>`).replace(/\b(SELECT|SUM|AS|FROM|JOIN|ON|AND|WHERE|BETWEEN|GROUP BY)\b/g, '<span class="k">$1</span>')).join('\n');

  const LOG = ['Total jobs = 2', 'Launching Job 1 out of 2', 'Stage-1 map = 0%,  reduce = 0%', 'Stage-1 map = 100%,  reduce = 0%', 'Stage-1 map = 100%,  reduce = 100%', 'Launching Job 2 out of 2', 'Stage-2 map = 100%,  reduce = 100%', '<b>OK</b> · scanned 54 DC partitions'];
  $('#ms-run').addEventListener('click', async () => {
    const run = $('#ms-run'), log = $('#ms-log');
    if (run.disabled) return;
    run.disabled = true; run.textContent = 'Running…';
    log.hidden = false; log.innerHTML = ''; $('#ms-res').hidden = true;
    for (const line of LOG) { log.innerHTML += (log.innerHTML ? '\n' : '') + line; if (!calm) await wait(170); }
    run.textContent = '✓ Done · pick a product'; run.classList.add('done');
    log.innerHTML = '<b>OK</b> · 2 MapReduce jobs · scanned 54 DC partitions';
    $('#ms-sql').classList.add('min');
    results();
    const view = $('[data-mview="query"]', ms);
    view.scrollTo({ top: $('#ms-res').offsetTop - view.offsetTop - 60, behavior: calm ? 'auto' : 'smooth' });
  });

  function results() {
    const res = $('#ms-res');
    res.innerHTML = `<table class="ms-table"><thead><tr><th>Product</th><th>Purchase</th><th>Handling</th><th>Landed / unit</th></tr></thead><tbody>${ITEMS.map(([n, , buy, c], i) => {
      const h = c.reduce((a, b) => a + b, 0);
      return `<tr data-i="${i}"><td>${n}</td><td>${usd(buy)}</td><td>${usd(h)}</td><td>${usd(buy + h)}</td></tr>`;
    }).join('')}</tbody></table><div class="ms-break" id="ms-break"><p class="ms-part" style="margin:0">Tap a product to see where its cost comes from.</p></div>`;
    res.hidden = false;
  }
  $('#ms-res').addEventListener('click', e => {
    const tr = e.target.closest('tr[data-i]'); if (!tr) return;
    $$('#ms-res tr').forEach(r => r.classList.toggle('on', r === tr));
    const [n, zone, buy, c] = ITEMS[+tr.dataset.i], h = c.reduce((a, b) => a + b, 0);
    const top = c.indexOf(Math.max(...c));
    $('#ms-break').innerHTML = `<h5>${n} · ${zone.toLowerCase()}</h5>
      <div class="ms-bar">${c.map((v, i) => `<i style="flex-grow:${v};background:${SW[i]}" title="${TP[i]}"></i>`).join('')}</div>
      <ul class="ms-leg">${c.map((v, i) => `<li style="--sw:${SW[i]}"><span>${TP[i]}</span><b>${usd(v)}</b></li>`).join('')}</ul>
      <p>Getting it to the shelf adds <b>${Math.round(h / buy * 100)}%</b> to the purchase price. Biggest share: <b>${TP[top].toLowerCase()}</b>, ${Math.round(c[top] / h * 100)}% of handling.</p>`;
    const view = $('[data-mview="query"]', ms), bk = $('#ms-break');
    view.scrollTo({ top: bk.offsetTop + bk.offsetHeight - view.offsetTop - view.clientHeight + 16, behavior: calm ? 'auto' : 'smooth' });
    if (!ms.dataset.won) { ms.dataset.won = 1; burst($('#ms-burst'), ['$', '✦', '●'], ms.clientWidth / 2, ms.clientHeight - 140, 14); earn('ms'); }
  });

  $('#ms-reset').addEventListener('click', () => {
    cur = 'dc_activity'; sub = 'cols';
    const run = $('#ms-run'); run.disabled = false; run.textContent = '▶ Run on cluster'; run.classList.remove('done');
    $('#ms-log').hidden = true; $('#ms-res').hidden = true; $('#ms-sql').classList.remove('min');
    tab('explore'); show();
  });

  show();
}

/* ---------- scroll: self-playing demos ---------- */
// When a prototype scrolls into view, a ghost finger taps through its first step,
// then points at the next one and hands over. Any real touch, click or key stops it.
// Each demo plays once, one at a time, and never under reduced motion.
{
  const DEMOS = {
    pl:   { taps: ['#pl-sections li[data-k="meta"] button', '#pl-sections li[data-k="video"] button'], point: '#pl-sections li[data-k="images"] button', gap: 1100 },
    ch:   { taps: ['#ch .board li:nth-child(3) .fbtn'], point: '#ch-join' },
    gift: { taps: ['[data-gift="flower"]', '[data-gift="flower"]', '[data-gift="flower"]'], point: '[data-gift="rocket"]', gap: 420 },
    cm:   { taps: ['#cm-list .like'], point: '#cm-list .plus:not(.on)' },
    au:   { taps: ['#au-play'], point: '[data-go="cam"]' },
    cx:   { taps: ['#cx [data-next="1"]'], point: '#cx [data-reason="price"]' },
    ms:   { taps: ['#ms-tree [data-tb="landed_cost"]', '#ms-sub [data-msub="sample"]'], point: '#ms [data-mtab="query"]', gap: 900 },
    tc:   { taps: ['#tc-keys button:nth-child(11)', '#tc-street .switch'], point: '.tc-seg [data-tab="split"]' }
  };
  let running = null;
  const played = new Set(), visible = new Set();

  function setup(id) {
    const screen = document.getElementById(id);
    const wrap = screen.closest('.phone-wrap, .console-wrap');
    const finger = document.createElement('span');
    finger.className = 'ghost-tap'; finger.setAttribute('aria-hidden', 'true');
    const chip = document.createElement('span');
    chip.className = 'demo-chip'; chip.setAttribute('aria-hidden', 'true');
    wrap.append(finger, chip);
    const d = { id, wrap, finger, chip, ...DEMOS[id], stop: false };

    const takeOver = e => {
      if (!e.isTrusted) return;
      played.add(id);
      if (running === d) { d.stop = true; end(d, true); }
    };
    ['pointerdown', 'keydown', 'focusin'].forEach(t => wrap.addEventListener(t, takeOver));

    new IntersectionObserver(([e]) => {
      if (e.isIntersecting) { visible.add(d); setTimeout(next, 500); }
      else visible.delete(d);
    }, { threshold: 0.6 }).observe(wrap);
  }

  function next() {
    if (running) return;
    const d = [...visible].find(x => !played.has(x.id));
    if (d) play(d);
  }

  function moveTo(d, sel) {
    const t = $(sel, document.getElementById(d.id).closest('.phone, .console'));
    if (!t) return null;
    const w = d.wrap.getBoundingClientRect(), r = t.getBoundingClientRect();
    d.finger.style.transform = `translate(${r.left - w.left + r.width / 2}px, ${r.top - w.top + r.height / 2}px)`;
    return t;
  }

  async function play(d) {
    running = d; played.add(d.id); d.stop = false;
    d.chip.textContent = '▶ Watch, then tap to take over';
    d.wrap.classList.add('demoing');
    await wait(500);
    for (const sel of d.taps) {
      if (d.stop) return;
      const t = moveTo(d, sel);
      await wait(550);
      if (d.stop || !t) break;
      d.finger.classList.remove('tap'); void d.finger.offsetWidth; d.finger.classList.add('tap');
      t.click();
      await wait(d.gap || 750);
    }
    if (d.stop) return;
    if (moveTo(d, d.point)) {
      d.finger.classList.add('point');
      d.chip.innerHTML = `${icon('hand')} Your turn`;
      await wait(2600);
    }
    if (!d.stop) end(d, false);
  }

  function end(d, byUser) {
    d.wrap.classList.remove('demoing');
    d.finger.classList.remove('point', 'tap');
    if (byUser) d.chip.textContent = '';
    running = null;
    setTimeout(next, 400);
  }

  if (!calm && !EMBED) Object.keys(DEMOS).forEach(setup);
}

/* ---------- scroll: case rail, velocity marquee ---------- */
{
  // Side rail: one bar per case study, filling as you read it; click to jump.
  const cases = $$('.case');
  const names = ['Sony platforms', 'Sony subscriptions', 'Moj gifting', 'Moj comments', 'Moj creators', 'TakaTak challenges', 'Mu Sigma data lake', 'TripCash'];
  const rail = document.createElement('nav');
  rail.className = 'rail'; rail.setAttribute('aria-label', 'Case studies');
  rail.innerHTML = cases.map((c, i) => {
    if (!c.id) c.id = 'case-' + (i + 1);
    return `<a href="#${c.id}" style="--accent:${c.style.getPropertyValue('--accent')}"><i></i><span>${String(i + 1).padStart(2, '0')} ${names[i] || ''}</span></a>`;
  }).join('');
  document.body.appendChild(rail);
  const bars = $$('a', rail);

  let tops = [];
  const pageTop = el => { let y = 0; for (; el; el = el.offsetParent) y += el.offsetTop; return y; };
  const measure = () => { tops = cases.map(c => [pageTop(c), c.offsetHeight]); updateRail(); };
  function updateRail() {
    const mid = scrollY + innerHeight / 2;
    let active = -1;
    tops.forEach(([top, h], i) => {
      const p = Math.min(Math.max((mid - top) / h, 0), 1);
      bars[i].style.setProperty('--p', p);
      if (p > 0 && p < 1) active = i;
    });
    bars.forEach((b, i) => b.classList.toggle('on', i === active));
    rail.classList.toggle('show', tops.length && mid > tops[0][0] && mid < tops.at(-1)[0] + tops.at(-1)[1]);
    // back-to-top: appears after the first screen, its ring fills with page progress
    const max = document.documentElement.scrollHeight - innerHeight;
    toTop.classList.toggle('show', scrollY > innerHeight * 0.8);
    toTop.style.setProperty('--p', max > 0 ? scrollY / max : 0);
  }
  const toTop = document.createElement('button');
  toTop.className = 'to-top'; toTop.setAttribute('aria-label', 'Back to top'); toTop.textContent = '↑';
  toTop.addEventListener('click', () => glideTo(0));
  document.body.appendChild(toTop);
  let queued = false;
  addEventListener('scroll', () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => { queued = false; updateRail(); });
  }, { passive: true });
  new ResizeObserver(measure).observe($('main'));
  addEventListener('load', measure);
  measure();

  // Marquee bands: drift on their own, speed up with scroll and follow its direction.
  const bands = $('.bands');
  if (bands && !calm) {
    bands.classList.add('js');
    const tracks = $$('.band-track', bands).map((el, i) => ({ el, x: 0, dir: i ? 1 : -1, secs: i ? 36 : 30 }));
    let on = false, last = 0, lastY = scrollY, v = 0, sign = 1, speed = 1;
    const frame = t => {
      if (!on) return;
      const dt = Math.min(t - (last || t), 50); last = t;
      const dy = scrollY - lastY; lastY = scrollY;
      if (dy) sign = Math.sign(dy);
      v += ((dt ? Math.abs(dy) / dt : 0) - v) * 0.08;
      // ease toward the wanted speed, so speed-ups and direction changes roll through instead of snapping
      speed += (sign * (1 + Math.min(v * 6, 6)) - speed) * 0.05;
      tracks.forEach(k => {
        const half = k.el.scrollWidth / 2;
        k.x += k.dir * (half / k.secs / 1000) * speed * dt;
        if (k.x <= -half) k.x += half;
        if (k.x > 0) k.x -= half;
        k.el.style.transform = `translate3d(${k.x}px, 0, 0)`;
      });
      requestAnimationFrame(frame);
    };
    new IntersectionObserver(([e]) => {
      on = e.isIntersecting;
      if (on) { last = 0; lastY = scrollY; requestAnimationFrame(frame); }
    }).observe(bands);
  }
}

/* ---------- play: badge tray, throwable stickers, contact composer ---------- */
{
  const EMAIL = 'archismandinda@gmail.com';

  // Badge tray: finishing a prototype's flow earns its badge; all 7 unlocks a card.
  const BADGES = [
    { id: 'pl', ico: 'rocket', name: 'Shipped it', hint: 'Publish the episode', href: '#sony' },
    { id: 'cx', ico: 'logout', name: 'Exit tested', hint: 'Finish the cancellation flow', href: '#subscriptions' },
    { id: 'gift', ico: 'gem', name: 'Goal smasher', hint: 'Hit the gifting goal', href: '#gifting' },
    { id: 'cm', ico: 'message', name: 'Conversation starter', hint: 'Post a comment or a video reply', href: '#comments' },
    { id: 'au', ico: 'music', name: 'Creator', hint: 'Post a video with the sound', href: '#creators' },
    { id: 'ch', ico: 'trophy', name: 'Challenger', hint: 'Join the challenge', href: '#takatak' },
    { id: 'ms', ico: 'chart', name: 'True cost', hint: 'Run the query and open a product', href: '#musigma' },
    { id: 'tc', ico: 'wallet', name: 'Settled up', hint: 'Open the trip summary', href: '#tripcash' }
  ];
  const KEY = 'ad-badges';
  let got = new Set();
  try { got = new Set(JSON.parse(localStorage.getItem(KEY)) || []); } catch (e) { /* private mode: badges last for this visit */ }

  const tray = document.createElement('div');
  tray.className = 'tray';
  tray.innerHTML = `<button class="tray-btn" aria-expanded="false" aria-controls="tray-panel"><span class="tray-ico">${icon('award')}</span><b id="tray-n"></b><span class="tray-lbl">explored</span></button>
    <div class="tray-panel" id="tray-panel" hidden>
      <p>Play each prototype to the end to collect its badge.</p>
      <ul>${BADGES.map(b => `<li data-b="${b.id}"><a href="${b.href}"><span class="b-ico">${icon(b.ico)}</span><span class="b-txt"><b>${b.name}</b><small>${b.hint}</small></span><span class="b-ok">${icon('check')}</span></a></li>`).join('')}</ul>
    </div>
    <div class="tray-toast" aria-live="polite"></div>`;
  document.body.appendChild(tray);
  const trayBtn = $('.tray-btn', tray), panel = $('.tray-panel', tray), toast = $('.tray-toast', tray);
  const setOpen = open => { panel.hidden = !open; trayBtn.setAttribute('aria-expanded', open); };
  trayBtn.addEventListener('click', () => setOpen(panel.hidden));
  panel.addEventListener('click', e => { if (e.target.closest('a')) setOpen(false); });
  document.addEventListener('click', e => { if (!tray.contains(e.target)) setOpen(false); });
  addEventListener('keydown', e => { if (e.key === 'Escape') setOpen(false); });

  function render() {
    $('#tray-n').textContent = `${got.size}/${BADGES.length}`;
    $$('li', panel).forEach(li => li.classList.toggle('got', got.has(li.dataset.b)));
    tray.classList.toggle('full', got.size === BADGES.length);
  }
  render();

  let shown = false;
  addEventListener('scroll', () => {
    const s = scrollY > innerHeight * 0.8 || got.size > 0;
    if (s !== shown) { shown = s; tray.classList.toggle('show', s); }
  }, { passive: true });

  let toastT;
  document.addEventListener('earn', e => {
    const b = BADGES.find(x => x.id === e.detail);
    if (!b || got.has(b.id)) return;
    got.add(b.id);
    try { localStorage.setItem(KEY, JSON.stringify([...got])); } catch (err) { /* ignore */ }
    render();
    shown = true; tray.classList.add('show');
    toast.innerHTML = `${icon(b.ico)} <b>${b.name}</b> unlocked · ${got.size}/${BADGES.length}`;
    tray.classList.remove('pop'); void tray.offsetWidth; tray.classList.add('pop', 'toasting');
    clearTimeout(toastT);
    toastT = setTimeout(() => tray.classList.remove('toasting'), 2600);
    if (got.size === BADGES.length) setTimeout(win, 900);
  });

  function win() {
    const layer = document.createElement('div');
    layer.className = 'confetti';
    document.body.appendChild(layer);
    burst(layer, ['✦', '✦', '●', '▲', '■'], innerWidth / 2, innerHeight / 2, 60);
    setTimeout(() => layer.remove(), 1600);
    const card = document.createElement('div');
    card.className = 'win';
    card.setAttribute('role', 'dialog'); card.setAttribute('aria-modal', 'true'); card.setAttribute('aria-labelledby', 'win-h');
    card.innerHTML = `<div class="win-card">
        <p class="win-badges">${BADGES.map(b => `<span>${icon(b.ico)}</span>`).join('')}</p>
        <h3 id="win-h">You played all ${BADGES.length}.</h3>
        <p>Badges, streaks, a reason to finish: the same loops I build into products. Want them in yours?</p>
        <div class="hero-cta"><a class="btn" href="mailto:${EMAIL}?subject=${encodeURIComponent(`I collected all ${BADGES.length} badges`)}">Let’s talk <i>→</i></a><button class="btn ghost" data-win-close>Keep exploring</button></div>
      </div>`;
    document.body.appendChild(card);
    const back = document.activeElement;
    trap(card, true);
    const close = () => { trap(card, false); card.remove(); removeEventListener('keydown', onKey); (back && back !== document.body && back.isConnected ? back : trayBtn).focus(); };
    const onKey = e => { if (e.key === 'Escape') close(); };
    addEventListener('keydown', onKey);
    card.addEventListener('click', e => { if (e.target === card || e.target.closest('[data-win-close]')) close(); });
    $('.btn', card).focus();
  }

  // Throwable hero stickers: grab, fling, bounce off the hero's edges.
  const hero = $('.hero');
  const stickers = $$('.sticker', hero);
  const active = new Set();
  let raf = 0;
  function free(st) {
    if (st._s) return st._s;
    const h = hero.getBoundingClientRect(), r = st.getBoundingClientRect();
    st._s = { x: r.left - h.left, y: r.top - h.top, vx: 0, vy: 0, r: parseFloat(st.style.getPropertyValue('--r')) || 0, w: r.width, h: r.height };
    st.classList.add('free');
    place(st);
    return st._s;
  }
  const place = st => { const s = st._s; st.style.transform = `translate(${s.x}px, ${s.y}px) rotate(${s.r}deg)`; };
  function squash(st, axis, v) {
    const k = Math.min(Math.abs(v) / 3, 1) * 0.28;
    if (k < 0.04 || !st.animate) return;
    const a = axis === 'x' ? `${1 - k} ${1 + k}` : `${1 + k} ${1 - k}`;
    st.animate([{ scale: '1 1' }, { scale: a }, { scale: '1 1' }], { duration: 260, easing: 'cubic-bezier(.3,1.8,.5,1)' });
  }
  function step(t) {
    const W = hero.clientWidth, H = hero.clientHeight;
    for (const st of active) {
      const s = st._s, dt = Math.min(t - (s.t || t), 32); s.t = t;
      s.x += s.vx * dt; s.y += s.vy * dt; s.r += s.vx * dt * 0.6;
      const f = Math.pow(0.996, dt);
      s.vx *= f; s.vy *= f;
      // Walls keep 92% of the speed and squash the sticker on impact
      if (s.x < 0) { s.x = 0; s.vx = Math.abs(s.vx) * 0.92; squash(st, 'x', s.vx); }
      if (s.x > W - s.w) { s.x = W - s.w; s.vx = -Math.abs(s.vx) * 0.92; squash(st, 'x', s.vx); }
      if (s.y < 0) { s.y = 0; s.vy = Math.abs(s.vy) * 0.92; squash(st, 'y', s.vy); }
      if (s.y > H - s.h) { s.y = H - s.h; s.vy = -Math.abs(s.vy) * 0.92; squash(st, 'y', s.vy); }
      place(st);
      if (Math.hypot(s.vx, s.vy) < 0.02) { active.delete(st); s.t = 0; }
    }
    raf = active.size ? requestAnimationFrame(step) : 0;
  }
  stickers.forEach(st => {
    st.addEventListener('pointerdown', e => {
      e.preventDefault();
      const s = free(st), h = hero.getBoundingClientRect();
      active.delete(st);
      st.setPointerCapture(e.pointerId);
      st.classList.add('grab');
      hero.classList.add('played');
      const gx = e.clientX - h.left - s.x, gy = e.clientY - h.top - s.y;
      let lx = e.clientX, ly = e.clientY, lt = performance.now();
      s.vx = s.vy = 0;
      const move = ev => {
        const now = performance.now(), dt = Math.max(now - lt, 1);
        s.vx = s.vx * 0.5 + ((ev.clientX - lx) / dt) * 0.5;
        s.vy = s.vy * 0.5 + ((ev.clientY - ly) / dt) * 0.5;
        lx = ev.clientX; ly = ev.clientY; lt = now;
        const hh = hero.getBoundingClientRect();
        s.x = ev.clientX - hh.left - gx; s.y = ev.clientY - hh.top - gy;
        place(st);
      };
      const up = () => {
        st.removeEventListener('pointermove', move);
        st.classList.remove('grab');
        if (performance.now() - lt > 80) { s.vx = s.vy = 0; }
        const max = 4.5;
        s.vx = Math.max(-max, Math.min(max, s.vx)); s.vy = Math.max(-max, Math.min(max, s.vy));
        if (!calm && Math.hypot(s.vx, s.vy) > 0.05) {
          s.t = 0; active.add(st);
          if (!raf) raf = requestAnimationFrame(step);
        }
      };
      st.addEventListener('pointermove', move);
      st.addEventListener('pointerup', up, { once: true });
      st.addEventListener('pointercancel', up, { once: true });
    });
  });
  // A one-time nudge so people discover the stickers can be thrown
  if (!calm && stickers.length) {
    setTimeout(() => {
      if (hero.classList.contains('played') || scrollY > innerHeight * 0.5) return;
      // The sticker nearest the middle of the screen, so the label never gets clipped at an edge
      const mid = innerWidth / 2, dist = x => { const r = x.getBoundingClientRect(); return r.top < 0 || r.bottom > innerHeight ? 1e9 : Math.abs(r.left + r.width / 2 - mid); };
      const st = stickers.reduce((a, b) => dist(b) < dist(a) ? b : a);
      st.classList.add('nudge');
      setTimeout(() => st.classList.remove('nudge'), 3600);
    }, 3500);
  }

  // Contact composer: pick a reason, get a drafted email (same drafts as Reels).
  // Each is short, in the visitor's voice, with [brackets] where they fill in their bit.
  const eggCount = () => { try { return (JSON.parse(localStorage.getItem('ad-eggs')) || []).length; } catch (e) { return 0; } };
  const MSG = {
    hire: () => ({ s: 'PM role at [Company]: open to a chat?', b: 'Hi Archisman,\n\nI’m hiring a [role] for [team] at [Company], and your work on [Sony / Moj / TakaTak / TripCash] stood out.\n\nOpen to a 20-min call this week? Here’s the role: [link]\n\n[Your name]' }),
    talk: () => ({ s: 'Swapping notes on consumer products', b: 'Hi Archisman,\n\nI’m working on [what you’re building] and would love to trade notes on [growth / creators / subscriptions / something else].\n\nCoffee or a 20-min call sometime?\n\n[Your name]' }),
    demos: () => ({ s: 'Played your [prototype] prototype', b: 'Hi Archisman,\n\nI played the [prototype] prototype on your portfolio.\n\nWhat stuck with me: [one thing]\nWhat I’d change: [one thing]\n\n[Your name]' }),
    secrets: () => {
      const n = eggCount();
      if (n >= 5) return { s: 'Found all 5 secrets on your portfolio', b: 'Hi Archisman,\n\nFound all 5 secrets. Favourite one: [which]. Do I win something?\n\n[Your name]' };
      return { s: `Found ${n}/5 secrets. Hint, please?`, b: `Hi Archisman,\n\nI’ve found ${n} of your 5 secrets${n ? ' so far' : ' (zero, so far)'}. A hint for the next one?\n\n[Your name]` };
    }
  };
  const send = $('#cp-send'), prev = $('#cp-preview');
  $('.cp-chips').addEventListener('click', e => {
    const b = e.target.closest('[data-msg]');
    if (!b) return;
    const on = !b.classList.contains('on');
    $$('.cp-chips button').forEach(x => { x.classList.toggle('on', on && x === b); x.setAttribute('aria-pressed', on && x === b); });
    if (!on) { prev.hidden = true; send.href = `mailto:${EMAIL}`; send.innerHTML = 'Email me <i><svg class="ic" aria-hidden="true"><use href="#i-send"/></svg></i>'; return; }
    showDraft(MSG[b.dataset.msg]());
  });
  function showDraft(m) {
    prev.hidden = false;
    prev.innerHTML = `<small>Subject</small><b></b><small>Message</small><p></p>`;
    $('b', prev).textContent = m.s;
    $('p', prev).textContent = m.b.trim();
    send.href = `mailto:${EMAIL}?subject=${encodeURIComponent(m.s)}&body=${encodeURIComponent(m.b)}`;
    send.innerHTML = 'Open this draft <i><svg class="ic" aria-hidden="true"><use href="#i-send"/></svg></i>';
  }
  // Other features (easter eggs) can hand the composer a ready-made draft
  document.addEventListener('draft', e => {
    $$('.cp-chips button').forEach(x => { x.classList.remove('on'); x.setAttribute('aria-pressed', false); });
    showDraft(e.detail);
    $('.composer').scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'center' });
  });
  const copy = $('#cp-copy');
  copy.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(EMAIL); copy.innerHTML = 'Copied <i><svg class="ic" aria-hidden="true"><use href="#i-check"/></svg></i>'; }
    catch (e) { copy.textContent = EMAIL; }
    setTimeout(() => { copy.innerHTML = 'Copy email <i><svg class="ic" aria-hidden="true"><use href="#i-copy"/></svg></i>'; }, 2200);
  });
}

/* ---------- easter eggs: 5 secrets ---------- */
{
  const EMAIL = 'archismandinda@gmail.com';
  const store = {
    get: (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch (e) { return d; } },
    set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* private mode */ } }
  };

  // Toasts (queued so two never overlap)
  const toastEl = document.createElement('div');
  toastEl.className = 'egg-toast'; toastEl.setAttribute('role', 'status');
  document.body.appendChild(toastEl);
  const queue = [];
  let busy = false;
  // Stays up long enough to read (~4.5s minimum, longer for longer text), pauses on hover, tap to dismiss
  function toast(html, ms) { queue.push([html, ms]); if (!busy) nextToast(); }
  let toastT = 0, left = 0, shownAt = 0;
  const hide = () => { clearTimeout(toastT); toastEl.classList.remove('show'); setTimeout(nextToast, 300); };
  function nextToast() {
    const item = queue.shift();
    if (!item) { busy = false; return; }
    busy = true;
    // A leading emoji in the message picks the line icon shown in the toast's chip
    const TI = { '🥚': 'sparkles', '👋': 'trend', '🔥': 'flame', '💚': 'heart', '📅': 'calendar', '🎉': 'sparkles', '📝': 'file', '📶': 'wifi' };
    const m = item[0].match(/^(\p{Extended_Pictographic})️?\s*([\s\S]*)$/u);
    toastEl.innerHTML = `<span class="egg-toast-ic">${icon(m && TI[m[1]] || 'sparkles')}</span><span>${m ? m[2] : item[0]}</span>`;
    toastEl.classList.add('show');
    left = item[1] || Math.max(4500, toastEl.textContent.length * 85);
    shownAt = Date.now(); toastT = setTimeout(hide, left);
  }
  toastEl.addEventListener('pointerenter', () => { if (!busy) return; clearTimeout(toastT); left -= Date.now() - shownAt; });
  toastEl.addEventListener('pointerleave', () => { if (!busy) return; shownAt = Date.now(); toastT = setTimeout(hide, Math.max(left, 1500)); });
  toastEl.addEventListener('click', () => { if (busy) hide(); });

  // Secrets counter
  const EGGS = { tab: 'Your tab misses you', cancel: 'Clean exit', combo: 'Top gifter', prd: 'PM mode', offline: 'Offline mode' };
  const found = new Set(store.get('ad-eggs', []));
  const eggN = $('#egg-n');
  const renderEggs = () => { eggN.textContent = found.size; $('.secrets').classList.toggle('all', found.size === 5); };
  renderEggs();
  function foundEgg(id) {
    if (found.has(id)) return;
    found.add(id); store.set('ad-eggs', [...found]); renderEggs();
    toast(`🥚 Secret found: <b>${EGGS[id]}</b> · ${found.size}/5`);
    if (found.size === 5) toast('🥚 All 5 secrets found. You’re thorough. I like that in a teammate.', 6500);
  }

  console.log('%cYou opened DevTools. You’re my kind of user. 👋', 'font: 900 16px system-ui; color: #c6ff3d; background: #07060b; padding: 6px 10px; border-radius: 6px');
  console.log('%cType “prd” anywhere on the page (or ↑↑↓↓←→←→BA) to see how this page was designed. 4 more secrets are hiding.', 'font: 600 12px system-ui; color: #ff2e93');

  /* 1. Your tab misses you */
  const fav = $('#fav'), favA = fav.href;
  const favB = favA.replace('%3C/svg%3E', "%3Ccircle cx='52' cy='12' r='12' fill='%23ff2d55'/%3E%3C/svg%3E");
  const title = document.title;
  const today = new Date().toISOString().slice(0, 10);
  const days = store.get('ad-days', []);
  if (!days.includes(today)) { days.push(today); store.set('ad-days', days.slice(-60)); }
  let leftAt = 0;
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      leftAt = Date.now();
      document.title = '(1) New gift from Archisman';
      fav.href = favB;
      return;
    }
    document.title = title; fav.href = favA;
    if (Date.now() - leftAt < 2000) return;
    setTimeout(() => {
      toast(days.length > 1
        ? `🔥 <b>D${days.length} retained user.</b> You’re my best cohort.`
        : '👋 <b>Welcome back.</b> D1 retention: 100%.', 7000);
      foundEgg('tab');
    }, 700);
  });

  /* 2. Cancel this portfolio */
  const OFFERS = {
    seen: { h: 'Take the 1-page version?', p: 'Everything on this page, on one page. A 30-second skim.', btn: '<a class="btn" href="Archisman_Dinda_Resume.pdf" download>Get the 1-page résumé</a>' },
    hiring: { h: 'Pause instead?', p: 'Not hiring right now? No problem. Get a calendar reminder to check back in 30 days.', btn: '<button class="btn" data-ics>Remind me in 30 days</button>' },
    coffee: { h: 'Talk to a human?', p: 'Skip the scrolling. Coffee’s on me.', btn: '<button class="btn" data-coffee>Draft a coffee chat</button>' }
  };
  const cx = document.createElement('div');
  cx.className = 'cxd'; cx.hidden = true;
  cx.setAttribute('role', 'dialog'); cx.setAttribute('aria-modal', 'true'); cx.setAttribute('aria-label', 'Cancel subscription');
  document.body.appendChild(cx);
  let lastFocus = null;
  function cxStep(n, reason) {
    const html = {
      1: `<p class="cxd-k">Step 1 of 3</p><h3>Why are you leaving?</h3><p>One tap. It helps me get better.</p>
          <div class="cxd-opts"><button data-r="seen">${icon('eye')}Seen enough</button><button data-r="hiring">${icon('pause')}Not hiring right now</button><button data-r="coffee">${icon('coffee')}Need a coffee first</button></div>`,
      2: reason && `<p class="cxd-k">Step 2 of 3</p><h3>${OFFERS[reason].h}</h3><p>${OFFERS[reason].p}</p>
          <div class="hero-cta">${OFFERS[reason].btn}</div><button class="link" data-step="3">Continue to cancel</button>`,
      3: `<p class="cxd-k">Step 3 of 3</p><h3>Before you go</h3>
          <ul class="cxd-lose"><li>${$$('.case').length} working prototypes</li><li>${found.size} of 5 secrets found</li><li>0 dark patterns, including this one</li></ul>
          <div class="hero-cta"><button class="btn" data-keep>Keep my subscription</button><button class="btn ghost" data-churn>Yes, cancel</button></div>`
    }[n];
    cx.innerHTML = `<div class="cxd-card"><button class="cxd-x" data-x aria-label="Close">×</button>${html}</div>`;
    $('button:not(.cxd-x), a', cx)?.focus();
  }
  const closeCx = () => { cx.hidden = true; trap(cx, false); lastFocus?.focus(); };
  $('#cancel-open').addEventListener('click', e => { lastFocus = e.currentTarget; cx.hidden = false; trap(cx, true); cxStep(1); });
  cx.addEventListener('click', e => {
    const t = e.target;
    if (t === cx || t.closest('[data-x]')) return closeCx();
    const r = t.closest('[data-r]'); if (r) return cxStep(2, r.dataset.r);
    if (t.closest('[data-step]')) return cxStep(3);
    if (t.closest('[data-keep]')) { closeCx(); return toast('💚 <b>You’re still in.</b> Your plan is unchanged.'); }
    if (t.closest('[data-coffee]')) { closeCx(); return document.dispatchEvent(new CustomEvent('draft', { detail: { s: 'Coffee chat?', b: 'Hi Archisman,\n\nI almost cancelled your portfolio, but coffee sounds better. When works for you?\n\n' } })); }
    if (t.closest('[data-ics]')) { ics(); closeCx(); return toast('📅 <b>Paused.</b> See you in 30 days.'); }
    if (t.closest('[data-churn]')) { cx.hidden = true; trap(cx, false); churn(); }
  });
  function ics() {
    const d = new Date(Date.now() + 30 * 864e5), p = n => String(n).padStart(2, '0');
    const day = `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}`;
    const now = new Date().toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z';
    const url = location.origin + location.pathname;
    const body = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//portfolio//reminder//EN', 'BEGIN:VEVENT',
      `UID:${Date.now()}@portfolio`, `DTSTAMP:${now}`, `DTSTART;VALUE=DATE:${day}`,
      'SUMMARY:Check back in with Archisman Dinda (PM)', `DESCRIPTION:${url}`, `URL:${url}`, 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([body], { type: 'text/calendar' }));
    a.download = 'check-in-with-archisman.ics';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  let churned = [], churnEl = null;
  function churn() {
    const sel = '.hero .kicker, .hero h1 .line, .hero-sub, .hero-cta > *, .sticker, .spin-badge, .band, .intro > *, .case-text > *, .case-text dt, .case-text dd, .phone, .console, .try, .how h2, .how-grid > div, .timeline h2, .timeline li, .mega, .composer > *, .socials, .secrets, .copy, .disclaimer';
    const all = $$(sel).filter(el => { const r = el.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight && r.width; });
    churned = all.filter(el => !all.some(o => o !== el && o.contains(el)));
    churned.forEach(el => {
      el.style.setProperty('--dd', (Math.random() * 0.9).toFixed(2) + 's');
      el.style.setProperty('--dx', (40 + Math.random() * 120).toFixed(0) + 'px');
      el.style.setProperty('--dy', (-30 - Math.random() * 120).toFixed(0) + 'px');
      el.style.setProperty('--dr', (Math.random() * 30 - 15).toFixed(0) + 'deg');
      el.classList.remove('undust'); el.classList.add('dust');
    });
    document.documentElement.classList.add('churned');
    churnEl = document.createElement('div');
    churnEl.className = 'churn';
    churnEl.innerHTML = `<div><p class="churn-h">Churned.</p>
      <p>Cancelled cleanly: one reason, one matched offer, no guilt trip. The same principles behind the cancellation journey I redesigned at Sony (−5% churn, −10% support tickets).</p>
      <button class="btn" data-undo>Undo <i>↺</i></button><small>or press Esc</small></div>`;
    document.body.appendChild(churnEl);
    churnEl.setAttribute('role', 'dialog'); churnEl.setAttribute('aria-modal', 'true'); churnEl.setAttribute('aria-label', 'Churned');
    trap(churnEl, true);
    setTimeout(() => $('[data-undo]', churnEl)?.focus(), 1300);
    churnEl.addEventListener('click', e => { if (e.target.closest('[data-undo]')) undo(); });
    foundEgg('cancel');
  }
  function undo() {
    if (!churnEl) return;
    churned.forEach(el => { el.classList.remove('dust'); el.classList.add('undust'); setTimeout(() => el.classList.remove('undust'), 900); });
    trap(churnEl, false); churnEl.remove(); churnEl = null;
    document.documentElement.classList.remove('churned');
    lastFocus?.focus();
    toast('🎉 <b>Welcome back.</b> Resubscribed. That was the easy part.');
  }

  /* 3. Gift combo on "Let's talk" */
  const mega = $('.mega'), hint = $('.mega-hint');
  const giftLayer = document.createElement('div');
  giftLayer.className = 'gift-layer'; giftLayer.setAttribute('aria-hidden', 'true');
  document.body.appendChild(giftLayer);
  const comboEl = document.createElement('span');
  comboEl.className = 'combo-badge'; comboEl.setAttribute('aria-live', 'polite');
  mega.after(comboEl);
  let combo = 0, comboT, lionDone = false;
  mega.addEventListener('click', e => {
    combo++;
    clearTimeout(comboT);
    comboT = setTimeout(() => { combo = 0; comboEl.classList.remove('show'); }, 1300);
    comboEl.textContent = `x${combo} COMBO`;
    comboEl.classList.add('show');
    comboEl.classList.remove('bump'); void comboEl.offsetWidth; comboEl.classList.add('bump');
    hint?.remove();
    if (!calm) {
      const g = document.createElement('span');
      const k = combo < 20 ? 'flower' : combo < 50 ? (Math.random() < .5 ? 'rocket' : 'gem') : 'crown';
      g.className = 'g-' + k; g.innerHTML = icon(k);
      g.style.left = e.clientX + 'px'; g.style.top = e.clientY + 'px';
      g.style.setProperty('--gx', (Math.random() * 120 - 60).toFixed(0) + 'px');
      g.addEventListener('animationend', () => g.remove());
      giftLayer.appendChild(g);
      while (giftLayer.children.length > 40) giftLayer.firstChild.remove();
    }
    if (combo === 10) foundEgg('combo');
    if (combo === 50 && !lionDone) { lionDone = true; lion(); }
  });
  function lion() {
    const l = document.createElement('div');
    l.className = 'lion'; l.setAttribute('aria-hidden', 'true');
    l.innerHTML = `<span>${icon('crown')}</span><p>TOP GIFTER: YOU</p>`;
    document.body.appendChild(l);
    setTimeout(() => l.remove(), 1800);
    const c = document.createElement('button');
    c.className = 'btn cashout'; c.innerHTML = `Cash out <i>${icon('wallet')}</i>`;
    c.addEventListener('click', () => { c.remove(); document.dispatchEvent(new CustomEvent('draft', { detail: { s: 'Your top gifter here', b: 'Hi Archisman,\n\nTop gifter here (50x combo on your portfolio). Let’s talk about \n\n' } })); });
    setTimeout(() => comboEl.after(c), 1600);
  }

  /* 4. PM Mode: type "prd", ↑↑↓↓←→←→BA, or tap the logo 5 times */
  const sess = { t0: Date.now(), depth: 0, clicks: [], proto: 0, seen: new Set() };
  addEventListener('scroll', () => {
    const d = (scrollY + innerHeight) / document.documentElement.scrollHeight;
    if (d > sess.depth) sess.depth = d;
  }, { passive: true });
  document.addEventListener('pointerdown', e => {
    if (e.target.closest('.hud, .pin, .pin-note')) return;
    sess.clicks.push([e.pageX, e.pageY]);
    if (sess.clicks.length > 400) sess.clicks.shift();
    if (e.target.closest('.phone, .console')) sess.proto++;
  });
  const seenIo = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) sess.seen.add(e.target.id); }), { threshold: 0.35 });
  $$('.case').forEach(c => seenIo.observe(c));

  const NOTES = [
    ['.hero .rot-wrap', 'One sentence, five verbs. Each is a behaviour one of my products was built to drive: tap, swipe, gift, share, binge.'],
    ['.intro h2', 'The page has one job: turn a 6-second skim into a session. So the work is something you use, not something you read.'],
    ['#sony .try', 'Prototypes demo themselves once, then hand over on your first touch. Nobody knows a mockup is tappable until they see a tap.'],
    ['.tray-btn', 'A completion loop: a badge for every finished flow, the same mechanic as creator badges at TakaTak. Collecting all 8 unlocks the ask.'],
    ['.timeline h2', 'Every row goes somewhere. A hover arrow that does nothing is a broken promise, and this one was, until a user pointed it out.'],
    ['.composer .cp-h', 'A blank email is friction. Four chips remove the “what do I even write” moment.'],
    ['#cancel-open', 'An honest cancellation flow, applied to this page: ask why, make a matched offer, then let people leave cleanly.'],
    ['.secrets', 'Hidden features nobody knows about never get found. This line admits the secrets exist and counts what you’ve found, so curiosity becomes a goal.']
  ];
  let pm = null;
  const isFixed = el => { for (; el && el !== document.body; el = el.parentElement) if (getComputedStyle(el).position === 'fixed') return true; return false; };
  function placePins() {
    if (!pm) return;
    pm.pins.forEach(({ el, pin, note }) => {
      // pin at the end of the text itself, not the (often full-width) box
      const rg = document.createRange(); rg.selectNodeContents(el);
      const tr = rg.getBoundingClientRect(), r = tr.width ? tr : el.getBoundingClientRect(), fx = isFixed(el);
      pin.style.position = note.style.position = fx ? 'fixed' : 'absolute';
      const x = Math.min(r.right + (fx ? 0 : scrollX), (fx ? innerWidth : document.documentElement.clientWidth) - 30) - 6;
      const y = r.top + (fx ? 0 : scrollY) - 12;
      pin.style.left = x + 'px'; pin.style.top = y + 'px';
      note.style.left = Math.max(8, Math.min(x - 250, innerWidth - 300)) + 'px';
      // open upward when there isn't room below the pin
      const h = note.hidden ? 0 : note.offsetHeight, below = r.top - 12 + 36 + h > innerHeight - 12;
      note.style.top = (below ? y - h - 10 : y + 36) + 'px';
    });
  }
  function enterPM() {
    if (pm) return;
    document.body.classList.add('pm');
    $('.tray')?.classList.add('show');
    const hud = document.createElement('aside');
    hud.className = 'hud';
    hud.innerHTML = `<p class="hud-h">PM MODE <span>your session</span><button class="hud-x" data-h="min" aria-label="Collapse PM mode">×</button></p>
      <dl><dt>Time on page</dt><dd data-k="time"></dd><dt>Deepest scroll</dt><dd data-k="depth"></dd><dt>Clicks</dt><dd data-k="clicks"></dd><dt>Case studies seen</dt><dd data-k="seen"></dd><dt>Prototype taps</dt><dd data-k="proto"></dd></dl>
      <div class="hud-b"><button data-h="heat">Heatmap</button><button data-h="ab">A/B: variant B</button><button data-h="exit">Exit · Esc</button></div>
      <small>Measured in your browser. Nothing is sent anywhere.</small>`;
    document.body.appendChild(hud);
    const pins = NOTES.map(([sel, text], i) => {
      const el = $(sel); if (!el) return null;
      const pin = document.createElement('button');
      pin.className = 'pin'; pin.textContent = i + 1; pin.setAttribute('aria-label', `Design note ${i + 1}`); pin.setAttribute('aria-expanded', 'false');
      const note = document.createElement('div');
      note.className = 'pin-note'; note.hidden = true; note.textContent = text;
      pin.addEventListener('click', () => { const open = note.hidden; pm.pins.forEach(p => { p.note.hidden = true; p.pin.setAttribute('aria-expanded', 'false'); }); note.hidden = !open; pin.setAttribute('aria-expanded', open); placePins(); });
      document.body.append(pin, note);
      return { el, pin, note };
    }).filter(Boolean);
    pm = { hud, pins, heat: null };
    const tick = () => {
      const s = Math.round((Date.now() - sess.t0) / 1000);
      sess.depth = Math.max(sess.depth, (scrollY + innerHeight) / document.documentElement.scrollHeight);
      const v = { time: `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`, depth: Math.round(Math.min(sess.depth, 1) * 100) + '%', clicks: sess.clicks.length, seen: `${sess.seen.size}/${$$('.case').length}`, proto: sess.proto };
      $$('dd', hud).forEach(d => { d.textContent = v[d.dataset.k]; });
      placePins();
    };
    tick();
    pm.timer = setInterval(tick, 500);
    hud.addEventListener('click', e => {
      // × folds the panel into a small pill (so it stops covering the page on a phone); tapping the pill opens it again
      if (hud.classList.contains('min')) { hud.classList.remove('min'); return; }
      const k = e.target.closest('[data-h]')?.dataset.h;
      if (k === 'min') { hud.classList.add('min'); return; }
      if (k === 'exit') exitPM();
      if (k === 'ab') { const on = document.body.classList.toggle('light'); e.target.textContent = on ? 'Back to variant A' : 'A/B: variant B'; banner(on); }
      if (k === 'heat') heat(e.target);
    });
    addEventListener('resize', placePins);
    toast('📝 <b>PM mode.</b> Tap the numbered pins for the thinking behind this page.', 6000);
    foundEgg('prd');
  }
  function banner(on) {
    $('.vb-banner')?.remove();
    if (!on) return;
    const b = document.createElement('div');
    b.className = 'vb-banner';
    b.textContent = 'Variant B · daylight. Same page, same motion. Which one would you ship?';
    document.body.appendChild(b);
  }
  function heat(btn) {
    if (pm.heat) { pm.heat.remove(); pm.heat = null; btn.textContent = 'Heatmap'; return; }
    const h = document.createElement('div');
    h.className = 'heat'; h.setAttribute('aria-hidden', 'true');
    h.style.height = document.documentElement.scrollHeight + 'px';
    h.innerHTML = sess.clicks.map(([x, y]) => `<i style="left:${x}px;top:${y}px"></i>`).join('');
    document.body.appendChild(h);
    pm.heat = h;
    btn.textContent = sess.clicks.length ? 'Hide heatmap' : 'No clicks yet';
  }
  function exitPM() {
    if (!pm) return;
    clearInterval(pm.timer);
    pm.hud.remove(); pm.heat?.remove();
    pm.pins.forEach(p => { p.pin.remove(); p.note.remove(); });
    document.body.classList.remove('pm', 'light');
    banner(false);
    removeEventListener('resize', placePins);
    pm = null;
  }
  const KONAMI = ['arrowup', 'arrowup', 'arrowdown', 'arrowdown', 'arrowleft', 'arrowright', 'arrowleft', 'arrowright', 'b', 'a'];
  let keys = [];
  addEventListener('keydown', e => {
    if (e.key === 'Escape') { if (churnEl) undo(); else if (!cx.hidden) closeCx(); else exitPM(); return; }
    if (e.target.closest?.('input, textarea, [contenteditable]') || e.metaKey || e.ctrlKey) return;
    keys = [...keys, e.key.toLowerCase()].slice(-10);
    if (keys.slice(-3).join('') === 'prd' || keys.join() === KONAMI.join()) { keys = []; pm ? exitPM() : enterPM(); }
  });
  let logoTaps = 0, logoT;
  $('.logo').addEventListener('click', () => {
    logoTaps++; clearTimeout(logoT);
    logoT = setTimeout(() => { logoTaps = 0; }, 1500);
    if (logoTaps === 5) { logoTaps = 0; enterPM(); }
  });

  /* 5. Offline? TripCash mode */
  const RATES = { EUR: 92.8, THB: 2.55, JPY: 0.57, USD: 85.6 };
  let bp = null;
  function boarding(why) {
    if (bp) return;
    bp = document.createElement('div');
    bp.className = 'bp'; bp.setAttribute('role', 'dialog'); bp.setAttribute('aria-label', 'Offline converter');
    bp.innerHTML = `<button class="bp-x" aria-label="Close">×</button>
      <div class="bp-top"><span>BOARDING PASS</span><span class="bp-off">✈︎ OFFLINE</span></div>
      <div class="bp-route"><b>BLR</b><i>${icon('plane')}</i><b>LIS</b></div>
      <p class="bp-h">${why === 'offline' ? 'You’re offline. So is TripCash, by design.' : 'No signal? TripCash doesn’t need it.'}</p>
      <div class="bp-conv"><input id="bp-amt" inputmode="decimal" value="12" aria-label="Amount"><select id="bp-cur" aria-label="Currency">${Object.keys(RATES).map(c => `<option>${c}</option>`).join('')}</select><span>=</span><b id="bp-inr"></b></div>
      <div class="bp-split"><span>Split this flight snack</span><button data-p="-1" aria-label="Fewer people">−</button><b id="bp-n">2</b><button data-p="1" aria-label="More people">+</button><em id="bp-each"></em></div>
      <div class="bp-foot"><small>Rates baked into this page · illustrative</small><a href="https://tripcash.app" target="_blank" rel="noopener">Try the real app ↗</a></div>`;
    document.body.appendChild(bp);
    let n = 2;
    const calc = () => {
      const v = (parseFloat($('#bp-amt', bp).value) || 0) * RATES[$('#bp-cur', bp).value];
      $('#bp-inr', bp).textContent = '₹' + fmt(v);
      $('#bp-n', bp).textContent = n;
      $('#bp-each', bp).textContent = `₹${fmt(v / n)} each`;
    };
    calc();
    bp.addEventListener('input', calc);
    bp.addEventListener('click', e => {
      const p = e.target.closest('[data-p]');
      if (p) { n = Math.max(1, Math.min(9, n + +p.dataset.p)); calc(); }
      if (e.target.closest('.bp-x')) { bp.remove(); bp = null; }
    });
    foundEgg('offline');
  }
  addEventListener('offline', () => boarding('offline'));
  // Phones often skip the offline event when Airplane mode is toggled from Control Center or
  // Settings, so also check on return and every few seconds while the page is visible.
  let wasOnline = navigator.onLine;
  const checkNet = () => {
    if (document.hidden) return;
    if (wasOnline && !navigator.onLine) boarding('offline');
    wasOnline = navigator.onLine;
  };
  ['focus', 'pageshow'].forEach(t => addEventListener(t, checkNet));
  document.addEventListener('visibilitychange', checkNet);
  setInterval(checkNet, 3000);
  addEventListener('online', () => { if (bp) toast('📶 <b>Back online.</b> The converter never noticed.'); });
  $('#tc-offline').addEventListener('click', () => boarding('tap'));
}

/* ---------- You're the user: a research report on this visit, built in the browser ---------- */
{
  const T0 = performance.now();
  const now = () => (performance.now() - T0) / 1000;
  const mmss = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
  const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const get = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch (e) { return d; } };

  const SECTIONS = [
    ['hero', '.hero', 'The headline'], ['work', '.intro', 'Intro'],
    ['sony', '#sony', 'Sony · Content platforms'], ['subscriptions', '#subscriptions', 'Sony · Subscriptions'], ['gifting', '#gifting', 'Moj · Gifting'],
    ['comments', '#comments', 'Moj · Comments'], ['creators', '#creators', 'Moj · Creation'], ['takatak', '#takatak', 'MX TakaTak'],
    ['musigma', '#musigma', 'Mu Sigma · Data lake'], ['tripcash', '#tripcash', 'TripCash'],['how', '#how', 'How I work'], ['path', '.timeline', 'Path'], ['contact', '#contact', 'Contact']
  ].map(([id, sel, name]) => ({ id, el: $(sel), name, dwell: 0, first: null, backs: 0 })).filter(s => s.el);
  const CASES = ['sony', 'subscriptions', 'gifting', 'comments', 'creators', 'takatak', 'musigma', 'tripcash'];
  const BADGE_ACT = { pl: 'published an episode', ch: 'joined a challenge', gift: 'hit a gifting goal', cm: 'posted a comment', au: 'posted a video with a sound', cx: 'finished the cancel flow', ms: 'found the true cost of a product', tc: 'settled up a trip' };
  const BADGE_CASE = { pl: 'sony', ch: 'takatak', gift: 'gifting', cm: 'comments', au: 'creators', cx: 'subscriptions', ms: 'musigma', tc: 'tripcash' };
  // how each section is named inside a sentence
  const SHORT = { hero: 'the headline', work: 'the intro', sony: 'Sony’s content platforms', subscriptions: 'the cancel flow', gifting: 'Moj gifting', comments: 'Moj comments', creators: 'the creator feed', takatak: 'MX TakaTak', musigma: 'the Mu Sigma data lake', tripcash: 'TripCash',how: 'How I work', path: 'the career path', contact: 'the contact section' };
  const PLATFORM = ['sony', 'musigma'], CONSUMER = ['subscriptions', 'gifting', 'comments', 'creators', 'takatak', 'tripcash'];
  const COMPANY = { Sony: ['sony', 'subscriptions'], Moj: ['gifting', 'comments', 'creators'], 'MX TakaTak': ['takatak'], 'Mu Sigma': ['musigma'], TripCash: ['tripcash'] };
  // a new seed each visit, so the wording changes between visits but holds still while you reopen the report
  const SEED = (Date.now() ^ Math.floor(Math.random() * 1e9)) >>> 0;
  const sec = id => SECTIONS.find(s => s.id === id);
  const at = () => { const m = innerHeight / 2; return SECTIONS.find(s => { const r = s.el.getBoundingClientRect(); return r.top <= m && r.bottom >= m; }); };

  const S = {
    active: 0, lastInput: 0, firstAct: null, longestIdle: { s: 0, at: '' },
    away: 0, awayT: 0, leftAt: 0, exits: 0, lastExit: 0,
    scrollPx: 0, upRun: 0, backs: 0, maxSpeed: 0, maxDepth: 0, jumpAt: -9, jumps: 0,
    clicks: 0, firstProto: null, draftAt: null, recent: [], rage: 0, rageOn: '', dead: {}, proto: {}, ptr: {},
    path: [], protoSec: {}, lastTap: {}, done: {},
    wheelFine: 0, wheelCoarse: 0, keys: 0, tabKey: 0,
    hesitate: { s: 0, label: '' }, copies: [], selects: 0,
    gifts: 0, stickers: 0, chips: [], resume: false, social: [], aha: null, reach: {}
  };
  const mark = () => { const t = now(); S.lastInput = t; if (S.firstAct == null) S.firstAct = t; };

  // Every second the page is on screen: active time, dwell per section, pauses, funnel steps
  setInterval(() => {
    if (document.hidden) return;
    const t = now(), idle = t - S.lastInput, cur = at();
    if (idle < 15) S.active++;
    if (cur && idle < 90) {
      cur.dwell++;
      if (cur.first == null) cur.first = t;
      // the route through the page, one stop per section visit
      const p = S.path[S.path.length - 1];
      if (!p || p.id !== cur.id) S.path.push({ id: cur.id, t, d: 1, link: t - S.jumpAt < 2.5 }); else p.d++;
      // seconds spent actually using a prototype (a tap in the last 12s)
      if (t - (S.lastTap[cur.id] ?? -99) < 12) S.protoSec[cur.id] = (S.protoSec[cur.id] || 0) + 1;
    }
    if (idle > S.longestIdle.s && idle < 600) S.longestIdle = { s: Math.floor(idle), at: cur?.name || '' };
    S.maxDepth = Math.max(S.maxDepth, (scrollY + innerHeight) / document.documentElement.scrollHeight);
    if (cur && CASES.includes(cur.id)) S.reach.work ??= t;
    if (cur?.id === 'contact') S.reach.contact ??= t;
    recT.textContent = mmss(t);
    if (!nudged && S.active >= 45) nudge();
  }, 1000);

  let lastY = scrollY, lastST = performance.now();
  addEventListener('scroll', () => {
    const y = scrollY, dy = y - lastY, tn = performance.now();
    S.scrollPx += Math.abs(dy);
    if (now() - S.jumpAt > 1.5 && Math.abs(dy) < innerHeight * 2) {
      const v = Math.abs(dy) / Math.max(tn - lastST, 16) * 1000 / innerHeight;
      if (v > S.maxSpeed) S.maxSpeed = v;
    }
    if (dy < 0) S.upRun -= dy;
    else if (dy > 0) {
      if (S.upRun > innerHeight * 0.6 && now() - S.jumpAt > 1.5) { S.backs++; const c = at(); if (c) c.backs++; }
      S.upRun = 0;
    }
    lastY = y; lastST = tn; mark();
  }, { passive: true });

  addEventListener('wheel', e => {
    if (e.deltaMode === 0 && (Math.abs(e.deltaY) < 40 || !Number.isInteger(e.deltaY))) S.wheelFine++; else S.wheelCoarse++;
  }, { passive: true });
  addEventListener('pointermove', mark, { passive: true });
  addEventListener('keydown', e => {
    mark();
    if (e.target.closest?.('input, textarea, select')) return;
    if ([' ', 'PageDown', 'PageUp', 'ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key)) S.keys++;
    if (e.key === 'Tab') S.tabKey++;
  });

  const LIVE = 'a, button, input, select, textarea, label, summary, [role="button"], [tabindex], .phone, .console, .sticker, .mega, .rp, .hud, .pin, .pin-note, .tray, .cxd, .bp, .egg-toast, .churn, .win';
  document.addEventListener('pointerdown', e => {
    mark();
    if (e.target.closest('.rp')) return;
    S.clicks++;
    S.ptr[e.pointerType] = (S.ptr[e.pointerType] || 0) + 1;
    const t = now(), c = e.target.closest('.case');
    if (c && e.target.closest('.phone, .console')) { S.proto[c.id] = (S.proto[c.id] || 0) + 1; S.firstProto ??= t; S.lastTap[c.id] = t; }
    if (e.target.closest('.sticker')) S.stickers++;
    S.recent = [...S.recent.filter(r => t - r[0] < 0.8), [t, e.clientX, e.clientY]];
    if (S.recent.length >= 3 && S.recent.every(r => Math.hypot(r[1] - e.clientX, r[2] - e.clientY) < 40) && !e.target.closest('.mega, .sticker, .phone, .console')) {
      S.rage++; S.rageOn = (e.target.innerText || e.target.textContent || '').trim().slice(0, 40); S.recent = [];
    }
    if (!e.target.closest(LIVE)) {
      const el = e.target.closest('.metric, h1, h2, h3, .case-no, dt, dd li, dd, .pts li, .how-grid > div, .timeline li, p, span') || e.target;
      const label = (el.innerText || el.textContent || '').trim().split('\n')[0].replace(/\s+/g, ' ').slice(0, 48);
      if (label) S.dead[label] = (S.dead[label] || 0) + 1;
    }
  }, true);

  document.addEventListener('click', e => {
    const a = e.target.closest('a[href^="#"]');
    if (a) { S.jumpAt = now(); S.jumps++; }
    if (e.target.closest('.mega')) S.gifts++;
    const chip = e.target.closest('[data-msg]'); if (chip) { S.chips.push(chip.dataset.msg); S.draftAt ??= now(); }
    if (e.target.closest('#cp-send')) S.draftAt ??= now();
    if (e.target.closest('a[download]')) S.resume = true;
    const so = e.target.closest('.socials a'); if (so) S.social.push(so.textContent.trim());
    if (e.target.closest('#cp-copy')) S.copies.push('my email address');
  }, true);

  // Hover hesitation on calls to action: hovered, thought about it, didn't click
  if (fine) $$('#cp-send, .hero-cta .btn, .top-links .pill, .case-links .btn').forEach(b => {
    let t0 = 0, clicked = false;
    b.addEventListener('pointerenter', () => { t0 = now(); clicked = false; });
    b.addEventListener('click', () => { clicked = true; });
    b.addEventListener('pointerleave', () => {
      const d = now() - t0;
      if (!clicked && d > 0.7 && d > S.hesitate.s) S.hesitate = { s: d, label: b.textContent.replace(/[↓→↗⧉✓]/g, '').trim() };
    });
  });

  // counts copies only; what was copied is never kept
  document.addEventListener('copy', () => { if (String(getSelection()).trim()) S.copies.push('text'); });
  document.addEventListener('mouseup', () => { if (String(getSelection()).trim().length > 15) S.selects++; });
  document.addEventListener('mouseout', e => {
    if (!e.relatedTarget && e.clientY <= 0 && now() - S.lastExit > 2) { S.exits++; S.lastExit = now(); }
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { S.leftAt = now(); return; }
    if (S.leftAt) { S.away++; S.awayT += now() - S.leftAt; S.leftAt = 0; }
    mark();
  });
  document.addEventListener('earn', e => {
    S.aha ??= { t: now(), act: BADGE_ACT[e.detail] || 'finished a flow' };
    if (BADGE_CASE[e.detail]) S.done[BADGE_CASE[e.detail]] ??= now();
  });

  /* ---- reading the data ---- */
  function setup() {
    const ua = navigator.userAgent;
    const os = /iPhone/.test(ua) ? 'iPhone' : /iPad/.test(ua) ? 'iPad' : /Android/.test(ua) ? 'Android' : /Mac/.test(ua) ? 'Mac' : /Windows/.test(ua) ? 'Windows' : /Linux/.test(ua) ? 'Linux' : 'a computer';
    const br = /Edg\//.test(ua) ? 'Edge' : /OPR\//.test(ua) ? 'Opera' : /Firefox\/|FxiOS/.test(ua) ? 'Firefox' : /Chrome\/|CriOS/.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : 'a browser';
    const touch = (S.ptr.touch || 0) > (S.ptr.mouse || 0) || !fine;
    const input = touch ? 'touch' : S.wheelFine > S.wheelCoarse * 2 ? 'trackpad' : S.wheelCoarse > 0 ? 'mouse wheel' : 'mouse';
    let ref = '';
    try { const h = new URL(document.referrer).hostname.replace(/^www\./, ''); if (h && h !== location.hostname) ref = /linkedin|lnkd/.test(h) ? 'LinkedIn' : /google\./.test(h) ? 'Google' : /github/.test(h) ? 'GitHub' : /(^|\.)t\.co$|x\.com|twitter/.test(h) ? 'X' : /mail|outlook/.test(h) ? 'an email' : h; } catch (e) { /* direct visit */ }
    const d = new Date(), hr = d.getHours();
    const tod = hr < 5 ? 'past midnight' : hr < 12 ? 'in the morning' : hr < 17 ? 'in the afternoon' : hr < 21 ? 'in the evening' : 'late at night';
    const tz = (Intl.DateTimeFormat().resolvedOptions().timeZone || '').split('/').pop().replace(/_/g, ' ').replace('Calcutta', 'Kolkata');
    return {
      os, br, input, touch, ref, hr, tod, tz,
      time: d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }),
      size: `${innerWidth}×${innerHeight}`,
      dark: matchMedia('(prefers-color-scheme: dark)').matches, calm,
      days: get('ad-days', []).length || 1, eggs: get('ad-eggs', []).length, badges: get('ad-badges', []).length,
      keyboard: S.keys >= 5 || S.tabKey >= 5
    };
  }

  function analyse() {
    const env = setup(), t = now();
    const screens = S.scrollPx / innerHeight;
    const pace = S.active / Math.max(screens, 1);
    const metres = S.scrollPx * 0.0002646;
    const protoT = Object.values(S.proto).reduce((a, b) => a + b, 0);
    const dwellTotal = SECTIONS.reduce((a, s) => a + s.dwell, 0) || 1;
    const ranked = [...SECTIONS].filter(s => s.dwell > 0).sort((a, b) => b.dwell - a.dwell);
    const top = ranked[0];
    const seen = SECTIONS.filter(s => s.dwell >= 3);
    const casesSeen = CASES.filter(id => (sec(id)?.dwell || 0) >= 4);
    const missed = CASES.filter(id => !casesSeen.includes(id)).map(sec).filter(Boolean);
    const backTop = [...SECTIONS].sort((a, b) => b.backs - a.backs)[0];
    const deadTop = Object.entries(S.dead).sort((a, b) => b[1] - a[1])[0];
    const night = env.hr >= 23 || env.hr < 5;

    /* ---- The insight engine. Every sentence is assembled from this visit's own numbers:
       signals → candidate observations (each scored by how unusual it is for *this* visit) →
       the strongest one per topic → worded from several phrasings, picked by a per-visit seed. ---- */
    let seed = SEED;
    const rnd = () => { seed = seed + 0x6D2B79F5 | 0; let x = Math.imul(seed ^ seed >>> 15, 1 | seed); x = x + Math.imul(x ^ x >>> 7, 61 | x) ^ x; return ((x ^ x >>> 14) >>> 0) / 4294967296; };
    const pick = a => a[Math.floor(rnd() * a.length)];
    const n2 = (n, w, ws = w + 's') => `${n} ${n === 1 ? w : ws}`;
    const times = n => n === 1 ? 'once' : n === 2 ? 'twice' : `${n} times`;
    const dur = s => s < 60 ? `${Math.round(s)}s` : mmss(s);
    const nm = id => SHORT[id] || sec(id)?.name || id;
    const Nm = id => { const x = nm(id); return x[0].toUpperCase() + x.slice(1); };
    const list = a => a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a[a.length - 1]}`;
    const order = id => SECTIONS.findIndex(s => s.id === id);

    // reading: seconds needed to read a section at ~240 words a minute, against the seconds you gave it
    SECTIONS.forEach(s => { s.words ??= ((s.el.querySelector('.case-text') || s.el).innerText || '').split(/\s+/).filter(Boolean).length; });
    const readRatio = s => (s.dwell - (S.protoSec[s.id] || 0)) / Math.max(s.words / 4, 1);

    // the route: drop drive-bys (under 2s), merge repeats
    const route = [];
    S.path.filter(p => p.d >= 2).forEach(p => { const l = route[route.length - 1]; if (l && l.id === p.id) l.d += p.d; else route.push({ ...p }); });
    const visits = {}; route.forEach(p => { visits[p.id] = (visits[p.id] || 0) + 1; });
    const forward = route.slice(1).filter((p, i) => order(p.id) > order(route[i].id)).length;
    const backward = route.length - 1 - forward;
    const caseStops = route.filter(p => CASES.includes(p.id));
    const firstCase = caseStops[0];

    const C = CASES.map(id => ({ id, d: sec(id)?.dwell || 0, taps: S.proto[id] || 0, play: S.protoSec[id] || 0, done: S.done[id] }));
    const seenC = C.filter(c => c.d >= 4);
    const avgCase = seenC.length ? seenC.reduce((a, c) => a + c.d, 0) / seenC.length : 0;
    const topCase = [...seenC].sort((a, b) => b.d - a.d)[0];
    const finished = C.filter(c => c.done).sort((a, b) => a.done - b.done);
    const quit = C.filter(c => c.taps >= 4 && !c.done).sort((a, b) => b.taps - a.taps)[0];
    const caseTime = seenC.reduce((a, c) => a + c.d, 0) || 1;
    const platShare = C.filter(c => PLATFORM.includes(c.id)).reduce((a, c) => a + c.d, 0) / caseTime;
    const readWell = SECTIONS.filter(s => s.id !== 'hero' && s.words >= 40 && s.dwell >= 8 && readRatio(s) >= 0.9).sort((a, b) => readRatio(b) - readRatio(a))[0];
    const skimmed = SECTIONS.filter(s => s.words >= 60 && s.dwell >= 2 && readRatio(s) < 0.25 && !(S.proto[s.id] > 0)).sort((a, b) => b.words - a.words)[0];
    const half = Math.floor(caseStops.length / 2);
    const early = half >= 2 ? caseStops.slice(0, half).reduce((a, p) => a + p.d, 0) / half : 0;
    const late = half >= 2 ? caseStops.slice(half).reduce((a, p) => a + p.d, 0) / (caseStops.length - half) : 0;
    const coNot = Object.entries(COMPANY).filter(([, ids]) => ids.every(id => !seenC.some(c => c.id === id))).map(([k]) => k);
    const cur = route[route.length - 1];

    // Persona: whichever behaviour is strongest, described with your own numbers
    const P = [
      { k: 'Tinkerer', s: protoT / 4 + finished.length * 2.5,
        line: pick([`You learn by doing: ${n2(protoT, 'tap')} inside the prototypes${finished.length ? ` and ${n2(finished.length, 'finished flow')}` : ''}. Reading came second.`,
          `${dur(Object.values(S.protoSec).reduce((a, b) => a + b, 0))} with your hands on the prototypes. You’d rather press the button than read about it.`]) },
      { k: 'Explorer', s: env.eggs * 2 + Math.min(S.stickers, 6) / 2 + Math.min(S.gifts, 20) / 5 + (document.body.classList.contains('pm') ? 2 : 0),
        line: pick(['You poke at everything that looks pokeable. Hidden things don’t stay hidden from you.', `${env.eggs ? `${n2(env.eggs, 'secret')} found` : 'Stickers thrown, headlines tapped'}. You treat a page like a playground.`]) },
      { k: 'Recruiter on a Mission', s: (S.resume ? 4 : 0) + ((sec('path')?.dwell || 0) >= 6 ? 2 : 0) + (env.ref === 'LinkedIn' ? 2 : 0) + (S.chips.includes('hire') ? 4 : 0) - protoT / 10,
        line: pick(['Straight to the evidence: the path, the résumé, the ask. Efficient.', `${[S.resume && 'Résumé downloaded', (sec('path')?.dwell || 0) >= 6 && 'career path read', S.chips.includes('hire') && '“Hiring” picked'].filter(Boolean).join(', ') || 'Evidence first'}. You’re building a case.`]) },
      { k: 'Deep Reader', s: pace >= 9 && casesSeen.length >= 2 ? 3 + casesSeen.length / 2 : 0,
        line: pick([`${pace.toFixed(1)} seconds per screen of scrolling. You read the words, not just the numbers.`, `${readWell ? `You gave ${nm(readWell.id)} the time it takes to read every word. ` : ''}Slow, careful, thorough.`]) },
      { k: 'Speed Scanner', s: pace < 3.5 && S.maxDepth > 0.5 ? 3 + (3.5 - pace) : 0,
        line: pick([`${pace.toFixed(1)} seconds per screen. You read headlines and numbers, and let them do the work.`, `${Math.round(S.maxDepth * 100)}% of the page in ${mmss(S.active)}. Headline, number, next.`]) },
      { k: 'Navigator', s: S.jumps >= 3 ? 2 + S.jumps / 2 : 0,
        line: `${n2(S.jumps, 'jump')} by link${firstCase?.link ? `, starting with ${nm(firstCase.id)}` : ''}. You came with questions and went looking for the answers.` },
      { k: 'Platform Person', s: seenC.length >= 3 && platShare >= 0.6 ? 3 + platShare * 3 : 0,
        line: `${Math.round(platShare * 100)}% of your case time went to platforms and data. You care what’s under the hood.` },
      { k: 'Consumer Person', s: seenC.length >= 3 && platShare <= 0.15 ? 3 + (1 - platShare) * 2 : 0,
        line: `${Math.round((1 - platShare) * 100)}% of your case time went to the products people tap. Feeds, gifts and comments are your thing.` },
      { k: 'Completionist', s: seenC.length === CASES.length ? 6 : 0,
        line: pick(['All eight stories, start to finish. Nothing on this page got past you.', `Eight of eight cases, ${mmss(caseTime)} on them in total. The full tour.`]) },
      { k: 'Loyal Returner', s: env.days >= 2 ? 2 + env.days : 0,
        line: `Visit day ${env.days}${env.badges ? `, ${n2(env.badges, 'badge')} collected so far` : ''}. You keep coming back, which is the only metric I really care about.` }
    ].sort((a, b) => b.s - a.s);
    const persona = P[0].s >= 2 ? P[0] : { k: 'First-Timer', line: 'Early days. Explore a little and this report sharpens up.' };
    const title = `The ${night ? 'Night-Owl ' : ''}${persona.k}`;

    // Candidate observations. w = how strong the signal is in this visit; one per topic survives.
    const I = [];
    const add = (topic, w, h, ev) => I.push({ topic, w, h, ev });
    if (topCase && topCase.d >= 8) {
      const x = seenC.length >= 2 ? topCase.d / Math.max((caseTime - topCase.d) / (seenC.length - 1), 1) : 0;
      add('focus', 7 + Math.min(x, 4), x >= 1.5 ? pick([`${Nm(topCase.id)} got ${x.toFixed(1)}× the time of your average case.`, `${Nm(topCase.id)} had your attention: ${dur(topCase.d)}, ${x.toFixed(1)}× any other case.`]) : `Most of your time went to ${nm(topCase.id)}.`,
        topCase.play >= 5 ? `${dur(topCase.play)} of that was inside the prototype, not reading about it. ${pick(['That’s what you’d ask me about first.', 'Hands-on time is the honest kind of interest.'])}` : `${Math.round(topCase.d / Math.max(S.active, 1) * 100)}% of your active time. ${pick(['That’s what you’d ask me about first.', 'If we talk, I’ll start there.'])}`);
    } else if (top && top.dwell >= 6) add('focus', 6, `${Nm(top.id)} held your attention longest.`, `${dur(top.dwell)} there, ${Math.round(top.dwell / dwellTotal * 100)}% of your time on the page.`);
    if (readWell && skimmed && readWell !== skimmed) add('reading', 8, `You read ${nm(readWell.id)} properly and skimmed ${nm(skimmed.id)}.`, `${dur(readWell.dwell)} on ~${readWell.words} words there, versus ${dur(skimmed.dwell)} on ~${skimmed.words} words here. ${pick(['Same page, two very different readers.', 'Attention is a budget, and you spent it on purpose.'])}`);
    else if (readWell) add('reading', 6, pick([`You read every word of ${nm(readWell.id)}.`, `${Nm(readWell.id)} got a proper read.`]), `${dur(readWell.dwell)} on about ${readWell.words} words: the pace of someone checking the details, not the headline.`);
    else if (skimmed) add('reading', 5, `${Nm(skimmed.id)} got ${dur(skimmed.dwell)} for ~${skimmed.words} words.`, pick(['That’s a headline-and-number skim. If it had the story you wanted, it didn’t sell it fast enough.', 'A skim. The number did the work, or the story didn’t earn the scroll.']));
    if (firstCase?.link && firstCase.id !== 'sony') add('journey', 8, `You skipped straight to ${nm(firstCase.id)}.`, `It was your first case, reached by link at ${mmss(firstCase.t)}. When someone heads straight for one thing, that’s the job they hired the page for.`);
    else if (route.length >= 6 && backward === 0) add('journey', 5, pick(['You read it top to bottom, in order.', 'Straight down the page, no detours.']), `${n2(route.length, 'stop')}, no jumping back. The order of the page did its job.`);
    else if (route.length >= 5 && backward > forward) add('journey', 7, 'You read the page mostly upwards.', `${backward} of your ${route.length - 1} moves went back up. You were comparing, not consuming.`);
    const again = Object.entries(visits).filter(([id, v]) => v >= 2 && id !== 'hero').sort((a, b) => b[1] - a[1])[0];
    if (again) add('reread', 7 + again[1], `You came back to ${nm(again[0])} ${times(again[1] - 1)}.`, pick(['Going back is the strongest interest signal in scroll data. Stronger than time on page.', 'The second look is where decisions get made.']));
    else if (S.backs) add('reread', 6 + S.backs, `You scrolled back up ${times(S.backs)}${backTop?.backs ? `, mostly to ${nm(backTop.id)}` : ''}.`, 'Re-reading is the strongest interest signal in scroll data. Stronger than time on page.');
    if (finished.length >= 2) add('proto', 8 + finished.length, `You finished ${n2(finished.length, 'flow')}: ${list(finished.map(c => nm(c.id)))}.`, `The first payoff came at ${mmss(finished[0].done)}. Time to first value is the first number I set for any product.`);
    else if (S.aha) add('proto', 8, `Your aha moment came at ${mmss(S.aha.t)}, when you ${S.aha.act}.`, pick(['Time to first value is the first metric I set for any product. The sooner someone gets the payoff, the more likely they come back.', 'That’s your time to first value. Everything before it was friction.']));
    if (quit) add('quit', 6 + Math.min(quit.taps / 4, 4), `${n2(quit.taps, 'tap')} into ${nm(quit.id)}, then you moved on before the end.`, pick(['Lots of intent, no payoff: the exact step I’d open in a funnel. Each prototype has a badge at the end; that one is still waiting.', 'Started, not finished. In a real product that’s where I’d look for the friction.']));
    if (seenC.length >= 3 && (platShare >= 0.6 || platShare <= 0.15) && persona.k !== 'Platform Person' && persona.k !== 'Consumer Person') add('affinity', 6, platShare >= 0.6 ? `You leaned platform: ${Math.round(platShare * 100)}% of your case time.` : `You leaned consumer: ${Math.round((1 - platShare) * 100)}% of your case time.`, platShare >= 0.6 ? 'Publishing pipelines and data lakes over feeds and gifts. You care what’s under the hood.' : 'Feeds, gifts, comments: the parts people tap. The platforms underneath got a glance.');
    if (early && late && late < early * 0.5) add('pace', 6, `Your attention faded as you went: ${dur(early)} per case early on, ${dur(late)} later.`, 'Classic scroll decay. It’s why the strongest story goes first on a page like this.');
    else if (early && late && late > early * 1.6) add('pace', 6, `You warmed up: ${dur(early)} per case early on, ${dur(late)} later.`, 'The deeper you went, the slower you read. The page earned your time.');
    if (seenC.length === CASES.length) add('coverage', 7, 'You saw all eight stories.', pick(['The full tour. All that’s left are the secrets.', `${mmss(caseTime)} across eight cases. Thank you, genuinely.`]));
    else if (seenC.length >= 3 && coNot.length) add('coverage', 4, `Nothing from ${list(coNot)} yet.`, `You’ve seen ${seenC.length} of 8 stories; ${coNot.length > 1 ? 'those are' : 'that one is'} still waiting below.`);
    if (deadTop && deadTop[1] >= 1) add('dead', 8 + deadTop[1], `You tapped “${deadTop[0]}”, which isn’t a link.`, `${times(deadTop[1])[0].toUpperCase() + times(deadTop[1]).slice(1)}. When people tap plain text, they want more behind it. Noted as a feature request.`);
    if (S.rage) add('rage', 10, `${n2(S.rage, 'rage click')}${S.rageOn ? ` on “${S.rageOn}”` : ''}.`, 'Three fast taps in one spot means something didn’t respond the way you expected. That’s a bug report, and I’d treat it like one.');
    if (S.hesitate.s > 0.7) add('hesitate', 8, `You hovered on “${S.hesitate.label}” for ${S.hesitate.s.toFixed(1)}s, then didn’t click.`, 'A classic pre-commitment pause: interested, not sure yet. Lowering that friction is why the email composer drafts the message for you.');
    if (S.away) add('away', 6, S.away > 1 ? `You left the tab ${S.away} times and came back every time.` : 'You left the tab once, and came back.', `${dur(S.awayT)} away in total. Session retention: 100%.`);
    if (S.exits) add('exit', 5, `Your cursor headed for the tab bar ${times(S.exits)}. You stayed.`, 'Exit intent without the exit. Something on screen pulled you back in.');
    const nText = S.copies.filter(c => c === 'text').length;
    if (S.copies.length) add('copy', 7, S.copies.includes('my email address') ? 'You copied my email address.' : `You copied text from the page ${times(nText)}.`, 'Copying is the most honest bookmark there is. It means you plan to use it somewhere else.');
    if (S.selects >= 3) add('select', 4, `You highlighted text ${S.selects} times as you read.`, 'Select-to-read: a habit of careful readers. Your cursor follows your eyes.');
    if (S.maxSpeed > 4) add('speed', 4, `Top scroll speed: ${S.maxSpeed.toFixed(1)} screens per second.`, 'That’s flicking past, not reading. Somewhere in there, the page lost you for a moment.');
    if (S.longestIdle.s >= 20) add('idle', 5, `Your longest pause: ${dur(S.longestIdle.s)}${S.longestIdle.at ? ` on ${S.longestIdle.at}` : ''}.`, 'Reading, thinking, or a phone call. In a product, I’d check which one before calling it engagement.');
    if (S.firstAct != null && S.firstAct < 3) add('first', 3, `First interaction after ${S.firstAct.toFixed(1)}s.`, 'You act before you read. The hero has about two seconds to earn the scroll, and it did.');
    if (night) add('night', 5, `It’s ${env.time} where you are.`, 'Late-night portfolio browsing. I appreciate the dedication.');
    if (S.gifts >= 10) add('gifts', 4, `You sent ${S.gifts} gifts to a headline.`, 'Variable reward plus a combo counter: the same loop that made gifting feel like a reaction, not a checkout.');
    const insights = I.sort((a, b) => b.w - a.w).filter((x, i, a) => a.findIndex(y => y.topic === x.topic) === i).slice(0, 5);

    // Your visit as a story, built from the route
    const story = (() => {
      const stops = route.filter(p => p.id !== 'hero');
      if (!stops.length) return '';
      const bits = [];
      for (let i = 0; i < stops.length && bits.length < 6; i++) {
        const p = stops[i], c = C.find(x => x.id === p.id);
        // a run of quick stops reads as one skim
        let j = i; while (j < stops.length && stops[j].d < 5 && CASES.includes(stops[j].id)) j++;
        if (j - i >= 2) { bits.push(`skimmed ${list(stops.slice(i, j).map(s => nm(s.id)))}`); i = j - 1; continue; }
        const seenBefore = stops.slice(0, i).some(s => s.id === p.id);
        const verb = seenBefore ? 'went back to' : p.link ? 'jumped to' : pick(['read', 'stopped at', 'spent time on']);
        if (c && (S.protoSec[c.id] || 0) >= 5 && !seenBefore) bits.push(`played with ${nm(c.id)}${c.done ? ' and finished it' : ''} (${dur(p.d)})`);
        else bits.push(`${verb} ${nm(p.id)}${p.d >= 10 ? ` (${dur(p.d)})` : ''}`);
      }
      const more = stops.length > 6 && bits.length === 6 ? ', and a few more stops' : '';
      const here = more && cur ? ` You’re on ${nm(cur.id)} now.` : '';
      return `You landed on the headline${env.ref ? ` from ${env.ref}` : ''}, then ${bits.join(', then ')}${more}.${here}`;
    })();

    // Funnel
    const funnel = [
      ['Landed', 0],
      ['Saw the work', S.reach.work],
      ['Played a prototype', S.firstProto],
      ['Finished a flow', S.aha?.t],
      ['Reached contact', S.reach.contact],
      ['Started an email', S.draftAt]
    ].map(([n, v]) => ({ n, v, ok: v != null }));
    const drop = funnel.findIndex(f => !f.ok);

    // Why you're here: a guess, with the evidence
    const intents = [
      { k: 'Hiring', s: (S.resume ? 3 : 0) + (S.chips.includes('hire') ? 4 : 0) + ((sec('path')?.dwell || 0) >= 6 ? 2 : 0) + (env.ref === 'LinkedIn' ? 2 : 0) + (S.hesitate.label.includes('Email') ? 1 : 0) + (S.reach.contact ? 1 : 0),
        why: [S.resume && 'downloaded the résumé', S.chips.includes('hire') && 'picked “I’m hiring”', (sec('path')?.dwell || 0) >= 6 && 'read the career path', env.ref === 'LinkedIn' && 'came from LinkedIn'] },
      { k: 'A fellow builder', s: ((sec('how')?.dwell || 0) >= 6 ? 2 : 0) + (document.body.classList.contains('pm') ? 3 : 0) + (protoT >= 8 ? 2 : 0) + (S.chips.some(c => c === 'talk' || c === 'demos') ? 4 : 0) + (env.ref === 'GitHub' ? 2 : 0) + (env.keyboard ? 1 : 0),
        why: [(sec('how')?.dwell || 0) >= 6 && 'read “How I work”', document.body.classList.contains('pm') && 'found PM mode', protoT >= 8 && 'stress-tested the prototypes', S.chips.includes('talk') && 'picked “Talk product”', S.chips.includes('demos') && 'picked “Tried a demo”', env.ref === 'GitHub' && 'came from GitHub'] },
      { k: 'Here for the fun', s: env.eggs * 2 + (S.stickers >= 2 ? 2 : 0) + (S.gifts >= 10 ? 2 : 0) + (S.chips.includes('secrets') ? 4 : 0),
        why: [env.eggs && `found ${env.eggs} secret${env.eggs > 1 ? 's' : ''}`, S.stickers >= 2 && 'threw the stickers', S.gifts >= 10 && 'spammed gifts', S.chips.includes('secrets') && 'picked “Secret hunter”'] }
    ].sort((a, b) => b.s - a.s);
    const intent = intents[0].s >= 3 ? { ...intents[0], sure: intents[0].s >= 5 ? 'Fairly sure' : 'Leaning' } : null;

    return { env, t, screens, pace, metres, protoT, ranked, top, seen, missed, persona, title, insights, story, funnel, drop, intent, dwellTotal };
  }

  /* ---- the report ---- */
  const rp = document.createElement('div');
  rp.className = 'rp'; rp.hidden = true;
  rp.setAttribute('role', 'dialog'); rp.setAttribute('aria-modal', 'true'); rp.setAttribute('aria-label', 'Your session report');
  document.body.appendChild(rp);
  let back = null, last = null;

  function render() {
    const A = last = analyse(), e = A.env;
    const thin = S.active < 20;
    const bars = A.ranked.slice(0, 6).map(s => `<li><span>${esc(s.name)}</span><i style="--w:${Math.max(4, s.dwell / A.ranked[0].dwell * 100)}%"></i><b>${s.dwell}s</b></li>`).join('');
    const next = A.intent?.k === 'Hiring' ? ['hire', 'Email me about the role']
      : A.intent?.k === 'A fellow builder' ? ['talk', 'Let’s talk product']
      : A.intent ? ['secrets', 'Ask me for a hint'] : null;
    rp.innerHTML = `<div class="rp-sheet">
      <button class="rp-x" data-rp="close" aria-label="Close report">×</button>
      <p class="rp-k"><i></i> Session report · Participant 001 (you) · ${mmss(A.t)} recorded</p>
      ${thin ? '<p class="rp-thin">Only a few seconds of data so far. Explore a prototype or two and open this again; it gets sharper.</p>' : ''}
      <h2 class="rp-title">${esc(A.title)}</h2>
      <p class="rp-line">${esc(A.persona.line)}</p>
      <div class="rp-tiles">
        <div><b>${mmss(S.active)}</b><span>active time</span></div>
        <div><b>${A.metres < 1 ? Math.round(A.metres * 100) + ' cm' : A.metres.toFixed(1) + ' m'}</b><span>of page scrolled</span></div>
        <div><b>${S.clicks}</b><span>taps &amp; clicks</span></div>
        <div><b>${A.seen.length}/${SECTIONS.length}</b><span>sections read</span></div>
      </div>
      ${A.story ? `<h3>Your visit, as it happened</h3><p class="rp-story">${esc(A.story)}</p>` : ''}
      ${A.insights.length ? `<h3>What your behaviour says</h3><ol class="rp-ins">${A.insights.map(i => `<li><b>${esc(i.h)}</b><span>${esc(i.ev)}</span></li>`).join('')}</ol>` : ''}
      ${bars ? `<h3>Where your attention went</h3><ul class="rp-bars">${bars}</ul>` : ''}
      <h3>Your funnel</h3>
      <ol class="rp-funnel">${A.funnel.map((f, i) => `<li class="${f.ok ? 'ok' : ''}${i === A.drop ? ' drop' : ''}"><span>${f.n}</span><small>${f.ok ? mmss(f.v) : i === A.drop ? 'you are here' : ''}</small></li>`).join('')}</ol>
      <div class="rp-two">
        <div><h3>Why I think you’re here</h3>${A.intent ? `<p class="rp-intent">${A.intent.sure}: <b>${A.intent.k}</b></p><p class="rp-small">Because you ${esc(A.intent.why.filter(Boolean).join(', ') || 'browsed the way people in that group do')}.</p>` : '<p class="rp-small">Too early to tell. Pick a reason in the contact section and I’ll stop guessing.</p>'}</div>
        <div><h3>Your setup</h3><p class="rp-small">${esc(`${e.os} · ${e.br} · ${e.input} · ${e.size}${e.dark ? ' · dark mode' : ''}${e.calm ? ' · reduced motion' : ''}`)}<br>${esc(`${e.time} ${e.tod}${e.tz ? `, ${e.tz} time zone` : ''}`)}<br>${e.ref ? `Arrived from ${esc(e.ref)}` : 'Arrived directly'} · visit day ${e.days}</p></div>
      </div>
      <h3>Next best action</h3>
      <div class="rp-next">
        ${next ? `<button class="btn" data-rp="draft" data-msg-k="${next[0]}">${next[1]} <i>→</i></button>` : ''}
        <button class="btn ghost" data-rp="send">Send me this report <i>${icon('mail')}</i></button>
      </div>
      ${A.missed.length ? `<p class="rp-small rp-missed">Unexplored: ${A.missed.map(s => `<a href="#${s.id}" data-rp="go">${esc(s.name)}</a>`).join(' · ')}${e.eggs < 5 ? ` · ${5 - e.eggs} secret${5 - e.eggs > 1 ? 's' : ''} still hidden` : ''}</p>` : ''}
      <p class="rp-priv">Everything above was measured in your browser while you browsed. Nothing was sent anywhere or stored on a server. It disappears when you close the tab, except your badges, secrets found and visit days, which stay in this browser so your progress is here when you come back. These are the same signals I read in a real product: funnels, dwell, re-reads, dead taps and hesitation.</p>
    </div>`;
  }

  function open() {
    back = document.activeElement;
    render();
    rp.hidden = false; trap(rp, true);
    document.documentElement.classList.add('rp-open');
    rp.scrollTop = 0;
    $('.rp-x', rp).focus({ preventScroll: true });
    rec.classList.remove('ready');
  }
  function close() {
    if (rp.hidden) return;
    rp.hidden = true; trap(rp, false);
    document.documentElement.classList.remove('rp-open');
    back?.focus?.();
  }
  rp.addEventListener('click', e => {
    if (e.target === rp) return close();
    const k = e.target.closest('[data-rp]')?.dataset.rp;
    if (k === 'close') close();
    if (k === 'go') { close(); }
    if (k === 'draft') { const m = e.target.closest('[data-rp]').dataset.msgK; close(); const chip = $(`.cp-chips [data-msg="${m}"]`); if (chip && !chip.classList.contains('on')) chip.click(); $('.composer').scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'center' }); }
    if (k === 'send') {
      const A = last;
      const lines = [`Persona: ${A.title}`, ...A.insights.slice(0, 3).map(i => `• ${i.h}`), A.top ? `Most time on: ${A.top.name}` : '', A.intent ? `Your guess: ${A.intent.k}. Verdict: ` : 'Why I’m actually here: '].filter(Boolean);
      close();
      document.dispatchEvent(new CustomEvent('draft', { detail: { s: `My session report: ${A.title}`, b: `Hi Archisman,\n\nYour portfolio profiled me. Here’s what it found:\n\n${lines.join('\n')}\n\n` } }));
    }
  });
  addEventListener('keydown', e => { if (e.key === 'Escape') close(); });

  // Entry points: the live REC pill in the nav and a card in the contact section
  const rec = $('#rp-open'), recT = $('.navrec-t', rec);
  rec.addEventListener('click', open);
  $('#rp-open2').addEventListener('click', open);
  let nudged = false;
  function nudge() { nudged = true; rec.classList.add('ready'); setTimeout(() => rec.classList.remove('ready'), 6000); }
}

/* ---------- Phone: Reels | Full site switch under the bar ---------- */
// It slides away while you scroll down and comes back on scroll up; "Reels" opens the reel for the section on screen.
{
  const sw = $('.mode-m'), toReels = $('#to-reels');
  if (sw && !EMBED) {
    let lastY = scrollY;
    addEventListener('scroll', () => {
      const y = scrollY, d = y - lastY;
      if (Math.abs(d) < 6) return;
      sw.classList.toggle('away', d > 0 && y > 120);
      lastY = y;
    }, { passive: true });
    toReels.addEventListener('click', () => {
      const el = document.elementFromPoint(innerWidth / 2, innerHeight / 2)?.closest('.case[id], #work, #how, #contact');
      toReels.href = 'reels.html?view=reels' + (el ? '#' + el.id : '');
    });
  }
}

/* ---------- Contact: the phone number shows only when asked for, and is copied ---------- */
{
  const b = $('#cp-num');
  b?.addEventListener('click', async () => {
    const n = ['+91', '72048', '71195'].join(' ');
    let copied = false;
    try { await navigator.clipboard.writeText(n.replace(/ /g, '')); copied = true; } catch (e) { /* clipboard blocked: the number is on screen */ }
    b.innerHTML = `${n} <i><svg class="ic" aria-hidden="true"><use href="#i-${copied ? 'check' : 'phone'}"/></svg></i>`;
    b.setAttribute('aria-label', copied ? `${n}, copied` : n);
  });
}
