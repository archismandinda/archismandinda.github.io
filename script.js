const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const fmt = n => Math.round(n).toLocaleString('en-IN');
const wait = ms => new Promise(r => setTimeout(r, ms));
const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;

/* ---------- page-level effects ---------- */

// Hero word rotator
const words = ['tap', 'swipe', 'gift', 'share', 'binge'];
const rot = $('.rotator');
let wi = 0;
setInterval(() => {
  rot.classList.add('out');
  setTimeout(() => { wi = (wi + 1) % words.length; rot.textContent = words[wi]; rot.classList.remove('out'); }, 260);
}, 2200);

// Seamless marquee bands
$$('.band-track').forEach(t => { t.innerHTML += t.innerHTML; });

// Scroll progress (CSS scroll timeline where supported, JS otherwise)
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
if (!CSS.supports('animation-timeline: scroll()')) {
  const bar = $('.progress');
  addEventListener('scroll', () => {
    bar.style.transform = `scaleX(${scrollY / (document.documentElement.scrollHeight - innerHeight)})`;
  }, { passive: true });
}

// Reveal + count-up
function countUp(el) {
  const to = +el.dataset.to, suffix = el.dataset.suffix || '', t0 = performance.now();
  const step = t => {
    const p = Math.min((t - t0) / 1300, 1);
    el.textContent = Math.round(to * (1 - Math.pow(1 - p, 3))) + suffix;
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
  addEventListener('mousemove', e => {
    cur.style.transform = `translate(${e.clientX}px, ${e.clientY}px)`;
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
    p.textContent = emojis[i % emojis.length];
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

  const t = () => { clock += 1 + Math.floor(Math.random() * 3); return `10:${String(clock).padStart(2, '0')}`; };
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
      return `<li data-k="${x.k}" class="${ok ? 'ok' : ''}"><span class="st">${ok ? '✅' : '○'}</span>
        <div class="nm"><b>${x.n}</b><small>${x.d}</small></div>
        <button ${ok || !['draft', 'editing'].includes(st) ? 'disabled' : ''}>${ok ? 'Complete' : 'Mark complete'}</button></li>`;
    }).join('');
  }
  function renderActions() {
    const left = SECTIONS.length - done.size;
    const a = {
      draft: `<p class="note">${left} of ${SECTIONS.length} sections left. Every section must pass its checks.</p>`,
      complete: `<button class="cta-big" data-a="qc">Send for QC</button>`,
      qc: `<p class="note">⏳ QC team reviewing on the pre-production app…</p>`,
      ready: `<button class="cta-big" data-a="publish">Publish now</button><button class="ghost-btn" data-a="schedule">Schedule 6:00 PM</button>`,
      scheduled: `<button class="cta-big" data-a="publish">Publish now instead</button>`,
      live: `<button class="ghost-btn" data-a="edit">✏️ Fix something on the live title</button>`,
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
      $('.st', li).textContent = '⛔';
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
      log('QC approved on pre-production'); setState('ready'); say('QC approved');
    }
    if (a === 'schedule') { setState('scheduled'); log('Scheduled for 6:00 PM'); say('Scheduled for 6:00 PM'); }
    if (a === 'publish') {
      setState('live'); log(`Published v${version}`); say('Published. Pushing downstream…');
      burst(pl, ['🚀', '✨', '🎬'], 300, 300, 18);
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
      burst(pl, ['✨', '⭐', '📺'], 470, 260, 14);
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
    burst(ch, ['🎉', '✨', '🔥', '💃', '🏅'], 148, 230, 22);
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
      `<li class="${g.me ? 'you' : ''}"><b>${['🥇', '🥈', '🥉'][i]} ${g.n}</b>${fmt(g.v)} 🪙</li>`).join('');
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
      $('.goal p', gift).innerHTML = '🎤 <b>Goal reached!</b> New song coming up';
      say('<span class="g">🎤 Goal reached! Thank you all 🙏</span>');
      burst(gift, ['🎤', '🎉', '✨', '🪙'], 148, 140, 24);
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
    g.className = 'fly'; g.textContent = b.dataset.gift;
    g.style.left = (25 + Math.random() * 45) + '%';
    g.style.setProperty('--dx', (Math.random() * 80 - 40) + 'px');
    stage.appendChild(g);
    setTimeout(() => g.remove(), 1700);

    const now = Date.now();
    combo = (b.dataset.gift === last && now - lastT < 1300) ? combo + 1 : 1;
    last = b.dataset.gift; lastT = now;
    if (combo > 1) {
      const c = $('#combo');
      c.textContent = `${b.dataset.gift} x${combo} COMBO!`;
      c.classList.remove('show'); void c.offsetWidth; c.classList.add('show');
    }
    say(`<b>you</b> sent <span class="g">${b.dataset.name} ${b.dataset.gift}${combo > 1 ? ' x' + combo : ''}</span>`);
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
    ['priya', 'this voice 😭🔥'], ['rahul', 'sent <span class="g">Rose 🌹</span>'], ['ana', 'play Tum Hi Ho next!'],
    ['vik', '❤️❤️❤️'], ['sam.k', 'sent <span class="g">Diamond 💎</span>'], ['neha', 'from Pune 👋'], ['jay.r', 'goosebumps fr']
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
    h.textContent = ['❤️', '💛', '🧡', '💖'][Math.floor(Math.random() * 4)];
    h.style.setProperty('--dx', (Math.random() * -60) + 'px');
    stage.appendChild(h);
    setTimeout(() => h.remove(), 2600);
  }, 650);

  renderGifters();
  setGoal();
  say('<b>priya</b>this voice 😭🔥');
  say('<b>sam.k</b>sent <span class="g">Rocket 🚀</span>');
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
        ${c.pinned ? '<span class="pin-tag">📌 Pinned by creator</span>' : ''}
        <button class="cm-user">${c.user}</button>${c.creator ? '<span class="creator-tag">CREATOR</span>' : ''}
        <p></p>
        <div class="cm-actions">
          ${nested ? '' : '<button class="cm-reply">Reply</button>'}
          ${nested || mine ? '' : '<button class="cm-video">🎥 Video reply</button>'}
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
      $('i', like).textContent = on ? '♥' : '♡';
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
        ? '<button class="danger" data-act="delete">🗑 Delete</button>'
        : `<button data-act="report">🚩 Report</button><button class="danger" data-act="block">🚫 Block @${u}</button>`;
      li.style.position = 'relative';
      m.style.top = (t.closest('.more').offsetTop + 18) + 'px';
      li.appendChild(m);
      return;
    }
    const act = t.closest('[data-act]');
    if (act) {
      const a = act.dataset.act;
      if (a === 'delete') { li.remove(); say('Comment deleted'); }
      if (a === 'report') { gone(li, '🚩 Reported. Thanks for keeping comments safe.'); say('Report sent'); }
      if (a === 'block') {
        $$(`li[data-user="${u}"]`, list).forEach((x, i) => i === 0 ? gone(x, `🚫 You blocked @${u}. Their comments are hidden.`) : x.remove());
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
    $('#vr-hint').textContent = 'Posted. The comment is now a video ✨';
    burst(cm, ['🎬', '✨', '💬'], 148, 300, 14);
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
        burst(au, ['✨', '🎵', '🎉', '🌧️'], 148, 260, 22);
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
    if (next === '4') burst(cx, ['🎉', '✨', '💚'], 148, 200, 18);
    if (next === '4' || next === '5') earn('cx');
  });
}

/* ---------- 06 TripCash (mirrors the real app's convert + expenses + summary) ---------- */
{
  const tc = $('#tc');
  // Illustrative INR rates
  const cur = {
    EUR: { sym: '€', name: 'Euro', flag: '🇪🇺', rate: 92.8, start: '50' },
    THB: { sym: '฿', name: 'Thai Baht', flag: '🇹🇭', rate: 2.55, start: '1200' },
    JPY: { sym: '¥', name: 'Japanese Yen', flag: '🇯🇵', rate: 0.57, start: '3000' },
    USD: { sym: '$', name: 'US Dollar', flag: '🇺🇸', rate: 85.6, start: '40' }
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
    $('#tc-flag').textContent = cur[c].flag;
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
  $('#tc-street .switch').addEventListener('click', () => { street = !street; calc(); });
  $('#tc-mk-minus').addEventListener('click', () => { mk = Math.max(0, mk - 0.5); street = true; calc(); });
  $('#tc-mk-plus').addEventListener('click', () => { mk = Math.min(10, mk + 0.5); street = true; calc(); });
  $('.tc-seg', tc).addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    $$('.tc-seg button', tc).forEach(x => x.classList.toggle('on', x === b));
    $$('.tc-view', tc).forEach(v => { v.hidden = v.dataset.view !== b.dataset.tab; });
    tc.classList.toggle('split', b.dataset.tab === 'split');
  });

  // Expenses + settle up in the fewest transfers
  const names = { Y: 'You', A: 'Aisha', R: 'Rohan', M: 'Meera' };
  const all = { Y: 1, A: 1, R: 1, M: 1 };
  const exps = [
    { ico: '🍜', what: 'Dinner at Alfama', by: 'A', amt: 120, w: all, how: 'Equal' },
    { ico: '🏨', what: 'Apartment, 3 nights', by: 'M', amt: 480, w: { Y: 2, A: 1, R: 1, M: 2 }, how: 'Shares 2:1:1:2' },
    { ico: '🎟️', what: 'Wine tasting', by: 'R', amt: 90, w: { A: 1, R: 1, M: 1 }, how: 'Equal · not You' },
    { ico: '🚕', what: 'Tram 28 tickets', by: 'Y', amt: 36, w: all, how: 'Equal' }
  ];
  const extra = [
    { ico: '🍜', what: 'Pastéis & coffee', by: 'Y', amt: 18, w: all, how: 'Equal' },
    { ico: '🚕', what: 'Taxi to airport', by: 'A', amt: 44, w: all, how: 'Equal' },
    { ico: '🎟️', what: 'Fado show', by: 'M', amt: 100, w: { Y: 1, R: 1, M: 1 }, how: 'Equal · not Aisha' }
  ];
  let xi = 0;
  const inr = n => '₹' + money(n * cur.EUR.rate);

  function row(x) {
    const li = document.createElement('li');
    li.innerHTML = `<span class="ico">${x.ico}</span><div><b>${x.what}</b><small>${x.by === 'Y' ? 'You' : names[x.by]} paid · ${x.how}</small></div><span class="amtx">${x.amt.toFixed(2)} EUR<small>≈ ${inr(x.amt)}</small></span>`;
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
      burst(tc, ['💸', '✨', '✅'], 148, 300, 14);
      $('#tc-n').textContent = '0';
    }
  });

  calc();
}

/* ---------- scroll: self-playing demos ---------- */
// When a prototype scrolls into view, a ghost finger taps through its first step,
// then points at the next one and hands over. Any real touch, click or key stops it.
// Each demo plays once, one at a time, and never under reduced motion.
{
  const DEMOS = {
    pl:   { taps: ['#pl-sections li[data-k="meta"] button', '#pl-sections li[data-k="video"] button'], point: '#pl-sections li[data-k="images"] button', gap: 1100 },
    ch:   { taps: ['#ch .board li:nth-child(3) .fbtn'], point: '#ch-join' },
    gift: { taps: ['[data-gift="🌹"]', '[data-gift="🌹"]', '[data-gift="🌹"]'], point: '[data-gift="🚀"]', gap: 420 },
    cm:   { taps: ['#cm-list .like'], point: '#cm-list .plus:not(.on)' },
    au:   { taps: ['#au-play'], point: '[data-go="cam"]' },
    cx:   { taps: ['#cx [data-next="1"]'], point: '#cx [data-reason="price"]' },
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
      d.chip.textContent = '👆 Your turn';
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

  if (!calm) Object.keys(DEMOS).forEach(setup);
}

/* ---------- scroll: case rail, velocity marquee ---------- */
{
  // Side rail: one bar per case study, filling as you read it; click to jump.
  const cases = $$('.case');
  const names = ['Sony platforms', 'TakaTak challenges', 'Moj gifting', 'Moj comments', 'Moj creators', 'Sony subscriptions', 'TripCash'];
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
  toTop.addEventListener('click', () => scrollTo({ top: 0, behavior: calm ? 'auto' : 'smooth' }));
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
    let on = false, last = 0, lastY = scrollY, v = 0, sign = 1;
    const frame = t => {
      if (!on) return;
      const dt = Math.min(t - (last || t), 50); last = t;
      const dy = scrollY - lastY; lastY = scrollY;
      if (dy) sign = Math.sign(dy);
      v += ((dt ? Math.abs(dy) / dt : 0) - v) * 0.12;
      const boost = 1 + Math.min(v * 6, 8);
      tracks.forEach(k => {
        const half = k.el.scrollWidth / 2;
        k.x += k.dir * sign * (half / k.secs / 1000) * boost * dt;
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
    { id: 'pl', ico: '🚀', name: 'Shipped it', hint: 'Publish the episode', href: '#sony' },
    { id: 'ch', ico: '🏆', name: 'Challenger', hint: 'Join the challenge', href: '#takatak' },
    { id: 'gift', ico: '💎', name: 'Goal smasher', hint: 'Hit the gifting goal', href: '#gifting' },
    { id: 'cm', ico: '💬', name: 'Conversation starter', hint: 'Post a comment or a video reply', href: '#comments' },
    { id: 'au', ico: '🎵', name: 'Creator', hint: 'Post a video with the sound', href: '#creators' },
    { id: 'cx', ico: '🎉', name: 'Exit tested', hint: 'Finish the cancellation flow', href: '#subscriptions' },
    { id: 'tc', ico: '💸', name: 'Settled up', hint: 'Open the trip summary', href: '#tripcash' }
  ];
  const KEY = 'ad-badges';
  let got = new Set();
  try { got = new Set(JSON.parse(localStorage.getItem(KEY)) || []); } catch (e) { /* private mode: badges last for this visit */ }

  const tray = document.createElement('div');
  tray.className = 'tray';
  tray.innerHTML = `<button class="tray-btn" aria-expanded="false" aria-controls="tray-panel"><span class="tray-ico">🏅</span><b id="tray-n"></b><span class="tray-lbl">explored</span></button>
    <div class="tray-panel" id="tray-panel" hidden>
      <p>Play each prototype to the end to collect its badge.</p>
      <ul>${BADGES.map(b => `<li data-b="${b.id}"><a href="${b.href}"><span class="b-ico">${b.ico}</span><span class="b-txt"><b>${b.name}</b><small>${b.hint}</small></span><span class="b-ok">✓</span></a></li>`).join('')}</ul>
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
    $('#tray-n').textContent = `${got.size}/7`;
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
    toast.innerHTML = `<span>${b.ico}</span> <b>${b.name}</b> unlocked · ${got.size}/7`;
    tray.classList.remove('pop'); void tray.offsetWidth; tray.classList.add('pop', 'toasting');
    clearTimeout(toastT);
    toastT = setTimeout(() => tray.classList.remove('toasting'), 2600);
    if (got.size === BADGES.length) setTimeout(win, 900);
  });

  function win() {
    const layer = document.createElement('div');
    layer.className = 'confetti';
    document.body.appendChild(layer);
    burst(layer, ['🎉', '✨', '🏅', '🚀', '💎', '💸', '🎵'], innerWidth / 2, innerHeight / 2, 60);
    setTimeout(() => layer.remove(), 1600);
    const card = document.createElement('div');
    card.className = 'win';
    card.setAttribute('role', 'dialog'); card.setAttribute('aria-modal', 'true'); card.setAttribute('aria-labelledby', 'win-h');
    card.innerHTML = `<div class="win-card">
        <p class="win-badges">${BADGES.map(b => b.ico).join(' ')}</p>
        <h3 id="win-h">You played all 7.</h3>
        <p>Badges, streaks, a reason to finish: the same loops I build into products. Want them in yours?</p>
        <div class="hero-cta"><a class="btn" href="mailto:${EMAIL}?subject=${encodeURIComponent('I collected all 7 badges')}">Let’s talk ✉</a><button class="btn ghost" data-win-close>Keep exploring</button></div>
      </div>`;
    document.body.appendChild(card);
    const close = () => { card.remove(); removeEventListener('keydown', onKey); trayBtn.focus(); };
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
  function step(t) {
    const W = hero.clientWidth, H = hero.clientHeight;
    for (const st of active) {
      const s = st._s, dt = Math.min(t - (s.t || t), 32); s.t = t;
      s.x += s.vx * dt; s.y += s.vy * dt; s.r += s.vx * dt * 0.6;
      const f = Math.pow(0.992, dt);
      s.vx *= f; s.vy *= f;
      if (s.x < 0) { s.x = 0; s.vx = Math.abs(s.vx) * 0.75; }
      if (s.x > W - s.w) { s.x = W - s.w; s.vx = -Math.abs(s.vx) * 0.75; }
      if (s.y < 0) { s.y = 0; s.vy = Math.abs(s.vy) * 0.75; }
      if (s.y > H - s.h) { s.y = H - s.h; s.vy = -Math.abs(s.vy) * 0.75; }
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
        const max = 3;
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
  if (fine && !calm && stickers.length) {
    setTimeout(() => {
      if (hero.classList.contains('played') || scrollY > innerHeight * 0.5) return;
      const st = stickers.find(x => x.textContent.includes('❤')) || stickers[0];
      st.classList.add('nudge');
      setTimeout(() => st.classList.remove('nudge'), 3600);
    }, 3500);
  }

  // Contact composer: pick a reason, get a drafted email.
  const MSG = {
    hire: { s: 'PM role at [your company]', b: 'Hi Archisman,\n\nI’m hiring for a product manager role at [company] and your portfolio caught my eye. Are you open to a quick call this week?\n\nThanks,\n' },
    coffee: { s: 'Coffee chat?', b: 'Hi Archisman,\n\nI’d love to swap notes on consumer products over a coffee or a call. When works for you?\n\n' },
    tripcash: { s: 'About TripCash', b: 'Hi Archisman,\n\nI tried TripCash and wanted to say: \n\n' },
    hi: { s: 'Hello from your portfolio', b: 'Hi Archisman,\n\n' }
  };
  const send = $('#cp-send'), prev = $('#cp-preview');
  $('.cp-chips').addEventListener('click', e => {
    const b = e.target.closest('[data-msg]');
    if (!b) return;
    const on = !b.classList.contains('on');
    $$('.cp-chips button').forEach(x => { x.classList.toggle('on', on && x === b); x.setAttribute('aria-pressed', on && x === b); });
    if (!on) { prev.hidden = true; send.href = `mailto:${EMAIL}`; send.textContent = 'Email me ✉'; return; }
    const m = MSG[b.dataset.msg];
    prev.hidden = false;
    prev.innerHTML = `<small>Subject</small><b></b><small>Message</small><p></p>`;
    $('b', prev).textContent = m.s;
    $('p', prev).textContent = m.b.trim();
    send.href = `mailto:${EMAIL}?subject=${encodeURIComponent(m.s)}&body=${encodeURIComponent(m.b)}`;
    send.textContent = 'Open this draft ✉';
  });
  const copy = $('#cp-copy');
  copy.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(EMAIL); copy.textContent = 'Copied ✓'; }
    catch (e) { copy.textContent = EMAIL; }
    setTimeout(() => { copy.textContent = 'Copy email address'; }, 2200);
  });
}
