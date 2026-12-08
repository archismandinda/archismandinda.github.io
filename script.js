const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const fmt = n => n.toLocaleString('en-IN');

// Hero word rotator
const words = ['tap', 'swipe', 'gift', 'share', 'come back to'];
const rot = $('.rotator');
let wi = 0;
setInterval(() => {
  rot.classList.add('out');
  setTimeout(() => {
    wi = (wi + 1) % words.length;
    rot.textContent = words[wi];
    rot.classList.remove('out');
  }, 250);
}, 2000);

// Seamless marquee: duplicate the items once
const track = $('.marquee-track');
track.innerHTML += track.innerHTML;

// Scroll progress bar
const bar = $('.progress');
addEventListener('scroll', () => {
  const max = document.documentElement.scrollHeight - innerHeight;
  bar.style.transform = `scaleX(${scrollY / max})`;
}, { passive: true });

// Reveal sections and count up metrics as they enter view
function countUp(el) {
  const to = +el.dataset.to, suffix = el.dataset.suffix || '';
  const start = performance.now(), dur = 1200;
  const step = t => {
    const p = Math.min((t - start) / dur, 1);
    el.textContent = Math.round(to * (1 - Math.pow(1 - p, 3))) + suffix;
    if (p < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}
const io = new IntersectionObserver(entries => {
  entries.forEach(e => {
    if (!e.isIntersecting) return;
    e.target.classList.add('in');
    $$('.count', e.target).forEach(countUp);
    io.unobserve(e.target);
  });
}, { threshold: 0.15 });
$$('.reveal').forEach(el => io.observe(el));

// Confetti-style burst inside a phone
function burst(container, emojis, x, y, n = 14) {
  for (let i = 0; i < n; i++) {
    const p = document.createElement('span');
    p.className = 'particle';
    p.textContent = emojis[i % emojis.length];
    p.style.left = x + 'px';
    p.style.top = y + 'px';
    const a = Math.random() * Math.PI * 2, d = 60 + Math.random() * 90;
    p.style.setProperty('--dx', Math.cos(a) * d + 'px');
    p.style.setProperty('--dy', Math.sin(a) * d - 40 + 'px');
    p.style.setProperty('--r', (Math.random() * 360 - 180) + 'deg');
    container.appendChild(p);
    setTimeout(() => p.remove(), 1000);
  }
}

// 01 Challenge: follow + join
const follow = $('#ch-follow');
follow.addEventListener('click', () => {
  const on = follow.classList.toggle('on');
  follow.textContent = on ? 'Following' : 'Follow';
});
let entries = 48210;
const join = $('#ch-join'), chBurst = $('#ch-burst');
join.addEventListener('click', () => {
  if (join.classList.contains('done')) return;
  entries++;
  $('#ch-count').textContent = fmt(entries);
  join.classList.add('done');
  join.textContent = '✓ You’re in. Entry #' + fmt(entries);
  burst(chBurst, ['🎉', '✨', '🔥', '💃'], 139, 470, 18);
});

// 02 Gifting: send gifts, total ticks up
let gifted = 1240;
const stage = $('#gift-stage'), total = $('#gift-total');
$$('.gift-tray button').forEach(b => b.addEventListener('click', () => {
  const g = document.createElement('span');
  g.className = 'fly';
  g.textContent = b.dataset.gift;
  g.style.left = (30 + Math.random() * 50) + '%';
  g.style.setProperty('--dx', (Math.random() * 80 - 40) + 'px');
  stage.appendChild(g);
  setTimeout(() => g.remove(), 1600);
  gifted += +b.dataset.cost;
  total.textContent = fmt(gifted);
  total.parentElement.classList.remove('bump');
  void total.parentElement.offsetWidth;
  total.parentElement.classList.add('bump');
}));

// 03 Comments: like, reply in threads, profiles, video reply, report
const list = $('#cm-list'), form = $('#cm-form'), input = $('#cm-text');
const profile = $('#cm-profile'), vcam = $('#cm-cam');
let replyTo = null;
const updateCount = () => { $('#cm-count').textContent = $$('#cm-list > li:not(.reported)').length + $$('.cm-thread li').length; };
list.addEventListener('click', e => {
  const t = e.target, li = t.closest('#cm-list > li');
  const like = t.closest('.like');
  if (like) {
    const n = $('span', like), on = like.classList.toggle('on');
    n.textContent = +n.textContent + (on ? 1 : -1);
    like.firstChild.textContent = on ? '♥ ' : '♡ ';
  } else if (t.closest('.cm-reply')) {
    replyTo = li;
    input.placeholder = 'Reply to @' + li.dataset.user + '…';
    input.focus();
  } else if (t.closest('.cm-user')) {
    const u = t.closest('li').dataset.user || 'you';
    $('#pf-name').textContent = '@' + u;
    $('#pf-av').textContent = u[0].toUpperCase();
    profile.hidden = false;
  } else if (t.closest('.cm-video')) {
    $('#vr-user').textContent = '@' + li.dataset.user;
    $('#vr-text').textContent = $('.cm-body > p', li).textContent;
    vcam.hidden = false;
  } else if (t.closest('.cm-report')) {
    li.classList.add('reported');
    li.innerHTML = '<p class="reported-msg">🚩 Reported. You won’t see comments from this account.</p>';
    updateCount();
  }
});
form.addEventListener('submit', e => {
  e.preventDefault();
  const text = input.value.trim();
  if (!text) return;
  const li = document.createElement('li');
  li.dataset.user = 'you';
  li.innerHTML = '<span class="avatar">Y</span><div class="cm-body"><button class="cm-user">you</button><p></p></div><button class="like">♡ <span>0</span></button>';
  $('p', li).textContent = text;
  (replyTo ? $('.cm-thread', replyTo) : list).appendChild(li);
  li.scrollIntoView({ block: 'nearest' });
  replyTo = null;
  input.placeholder = 'Add a comment…';
  input.value = '';
  updateCount();
});
$('#pf-follow').addEventListener('click', e => {
  const on = e.target.classList.toggle('on');
  e.target.textContent = on ? 'Following' : 'Follow';
});
$$('.cm-overlay .cm-close').forEach(b => b.addEventListener('click', () => {
  b.closest('.cm-overlay').hidden = true;
  $('#pf-follow').classList.remove('on'); $('#pf-follow').textContent = 'Follow';
  $('#vr-rec').classList.remove('on'); $('#vr-hint').textContent = 'Tap to record your video reply';
}));
$('#vr-rec').addEventListener('click', e => {
  const on = e.target.classList.toggle('on');
  $('#vr-hint').textContent = on ? '● Recording…' : 'Posted. The comment is now a video. ✨';
});

// 04 Audio: browse → camera → record
const browse = $('#au-browse'), cam = $('#au-cam'), rec = $('#au-rec'), hint = $('#au-hint');
$('#au-use').addEventListener('click', () => { browse.hidden = true; cam.hidden = false; });
$('#au-back').addEventListener('click', () => {
  cam.hidden = true; browse.hidden = false;
  rec.classList.remove('on'); hint.textContent = 'Tap to record';
});
rec.addEventListener('click', () => {
  const on = rec.classList.toggle('on');
  hint.textContent = on ? '● Recording with Monsoon Lo-fi…' : 'Nice. That’s a new creator. ✨';
});

// 05 Cancellation flow: reason-specific save offers
const offers = {
  price: { tag: 'Stay for less', h: 'Keep watching for less', p: 'Switch to the Mobile plan and keep your profile, watchlist and live sports on your phone.', btn: 'Switch to Mobile', saved: 'Switched to the Mobile plan from 14 Mar.' },
  done:  { tag: 'Coming up', h: '3 new seasons land this month', p: 'Pause instead. We’ll hold your profile and watchlist and remind you when they drop.', btn: 'Pause for 1 month', saved: 'Paused until 14 Apr. We’ll remind you before new seasons drop.' },
  time:  { tag: 'Take a break', h: 'A break, not a goodbye', p: 'Pause for up to 3 months. No charges while paused; your history stays put.', btn: 'Pause for 3 months', saved: 'Paused until 14 Jun. No charges until then.' }
};
let reason = 'price';
const cx = $('#cx');
cx.addEventListener('click', e => {
  const b = e.target.closest('[data-next]');
  if (!b) return;
  if (b.dataset.reason) {
    reason = b.dataset.reason;
    const o = offers[reason];
    $('#cx-tag').textContent = o.tag;
    $('#cx-offer-h').textContent = o.h;
    $('#cx-offer-p').textContent = o.p;
    $('#cx-offer-btn').textContent = o.btn;
  }
  if (b.dataset.next === '4') $('#cx-saved').textContent = b.dataset.saved || offers[reason].saved;
  $$('.cx-step', cx).forEach(s => { s.hidden = s.dataset.step !== b.dataset.next; });
  if (b.dataset.next === '4') burst(cx, ['🎉', '✨', '💚'], 139, 160, 16);
});
