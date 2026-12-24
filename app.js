{
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];

// To receive form submissions directly, paste a form endpoint here (Formspree, Basin, your own API).
// While it is empty, forms prepare an email to the restaurant instead.
const FORM_ENDPOINT = '';
const EMAIL = 'info@lidiaspalace.com';

// Opening hours, Sunday first: [open, close] in 24h time; close past midnight is above 24.
const HOURS = [[12,24],null,[16,24],[16,24],[16,24],[16,26],[12,26]];
const DAYS = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
const clock = h => { h %= 24; const m = h % 1 ? '30' : '00', n = Math.floor(h); return `${n % 12 || 12}:${m} ${n < 12 ? 'AM' : 'PM'}`; };

// Single-file preview: show one view at a time from the hash.
const views = $$('[data-view]');
if (views.length > 1) {
  const go = () => {
    const id = location.hash.slice(1), el = id && document.getElementById(id);
    const view = (el && el.closest('[data-view]')) || views[0];
    views.forEach(v => v.hidden = v !== view);
    $$('.top nav a, footer nav a').forEach(a => a.getAttribute('href') === '#' + view.id ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
    document.title = view.dataset.title;
    $('#nav').classList.remove('open'); $('#burger').setAttribute('aria-expanded', 'false');
    if (el && el !== view) el.scrollIntoView(); else scrollTo({top: 0, behavior: 'instant'});
  };
  addEventListener('hashchange', go); go();
}

$('#burger').onclick = () => $('#burger').setAttribute('aria-expanded', $('#nav').classList.toggle('open'));

// Open or closed right now, in Brockton time.
const showState = () => {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', {timeZone: 'America/New_York', weekday: 'long', hour: 'numeric', minute: 'numeric', hourCycle: 'h23'}).formatToParts(new Date()).map(x => [x.type, x.value]));
  const d = DAYS.indexOf(p.weekday), t = +p.hour + p.minute / 60, y = HOURS[(d + 6) % 7], h = HOURS[d];
  let s;
  if (y && t + 24 < y[1]) s = `Open now until ${clock(y[1])}`;
  else if (h && t >= h[0] && t < h[1]) s = `Open now until ${clock(h[1])}`;
  else if (h && t < h[0]) s = `Opens today at ${clock(h[0])}`;
  else { let n = 1; while (!HOURS[(d + n) % 7]) n++; s = `Closed now. Opens ${DAYS[(d + n) % 7]} at ${clock(HOURS[(d + n) % 7][0])}`; }
  $$('.state').forEach(e => e.textContent = s);
  $$('.hours tr').forEach(r => r.classList.toggle('now', r.cells[0].textContent === DAYS[d]));
};
showState(); setInterval(showState, 60000);

// Booking times follow the opening hours of the chosen date.
const date = $('#b-date'), time = $('#b-time');
if (date) {
  const n = new Date(), pad = x => String(x).padStart(2, '0');
  date.min = `${n.getFullYear()}-${pad(n.getMonth() + 1)}-${pad(n.getDate())}`;
  date.addEventListener('change', () => {
    const h = date.value && HOURS[new Date(date.value + 'T12:00').getDay()];
    date.setCustomValidity(date.value && !h ? 'We are closed on Mondays. Please pick another day.' : '');
    if (date.value && !h) date.reportValidity();
    time.length = 1;
    time.options[0].textContent = !date.value ? 'Choose a date first' : h ? 'Select a time' : 'Closed Mondays';
    if (h) for (let t = h[0]; t <= h[1] - 1; t += .5) time.add(new Option(clock(t)));
  });
}

$$('form').forEach(f => f.addEventListener('submit', async e => {
  e.preventDefault();
  const fields = [...f.elements].filter(x => x.name && x.value);
  const text = fields.map(x => `${x.dataset.label || x.name}: ${x.value}`).join('\n');
  const out = f.querySelector('.done'), pre = out.querySelector('pre'), msg = out.querySelector('p'), row = out.querySelector('.row');
  pre.textContent = text; out.hidden = false; row.hidden = false;
  if (FORM_ENDPOINT) {
    try {
      const r = await fetch(FORM_ENDPOINT, {method: 'POST', headers: {Accept: 'application/json'}, body: new FormData(f)});
      if (!r.ok) throw 0;
      msg.textContent = 'Thank you. We have your request and will reply to confirm.'; row.hidden = true; f.reset();
      out.scrollIntoView({block: 'nearest'}); return;
    } catch {}
  }
  msg.textContent = 'One more step: send this to us by email, or call (508) 510-6153.';
  out.querySelector('a').href = `mailto:${EMAIL}?subject=${encodeURIComponent(f.dataset.subject)}&body=${encodeURIComponent(text)}`;
  out.scrollIntoView({block: 'nearest'});
}));
$$('.copy').forEach(b => b.onclick = async () => {
  try { await navigator.clipboard.writeText(b.closest('.done').querySelector('pre').textContent); b.textContent = 'Copied'; }
  catch { b.textContent = 'Select the text to copy'; }
  setTimeout(() => b.textContent = 'Copy text', 2500);
});

// Gallery viewer
const box = $('#viewer'), shots = $$('.grid button');
if (box) {
  let at = 0;
  const show = i => { at = (i + shots.length) % shots.length; const m = shots[at].firstElementChild; $('#big').src = m.src; $('#big').alt = m.alt; $('#cap').textContent = m.alt; };
  shots.forEach((b, i) => b.onclick = () => { show(i); box.showModal(); });
  $('#prev').onclick = () => show(at - 1); $('#next').onclick = () => show(at + 1); $('#shut').onclick = () => box.close();
  box.onclick = e => e.target === box && box.close();
  box.onkeydown = e => { if (e.key === 'ArrowLeft') show(at - 1); if (e.key === 'ArrowRight') show(at + 1); };
}

// Pause moving scenes when they are off screen
const rides = new IntersectionObserver(es => es.forEach(e => e.target.classList.toggle('still', !e.isIntersecting)));
$$('.shade, .hero').forEach(r => rides.observe(r));
const hold = $('#hold');
if (hold) hold.onclick = () => {
  const on = $('#banner').classList.toggle('paused');
  hold.setAttribute('aria-label', on ? 'Play motion' : 'Pause motion');
};

// Bike slideshow: changes every 4 seconds, with dots, swipe and pause
$$('.slides').forEach(box => {
  const pics = [...box.querySelectorAll('img')], dots = [...box.querySelectorAll('.dots button:not(.play)')], play = box.querySelector('.play');
  let at = 0, seen = false, timer, on = !matchMedia('(prefers-reduced-motion: reduce)').matches, x0 = null;
  const show = i => {
    at = (i + pics.length) % pics.length;
    pics.forEach((p, n) => { p.classList.toggle('on', n === at); if (n === at || n === at + 1) p.loading = 'eager'; });
    dots.forEach((d, n) => n === at ? d.setAttribute('aria-current', 'true') : d.removeAttribute('aria-current'));
  };
  const run = () => {
    clearInterval(timer);
    if (on && seen) timer = setInterval(() => show(at + 1), 4000);
    play.classList.toggle('go', !on); play.setAttribute('aria-label', on ? 'Pause slideshow' : 'Play slideshow');
  };
  dots.forEach((d, n) => d.onclick = () => { show(n); run(); });
  play.onclick = () => { on = !on; run(); };
  box.addEventListener('touchstart', e => x0 = e.touches[0].clientX, {passive: true});
  box.addEventListener('touchend', e => { const dx = e.changedTouches[0].clientX - x0; if (Math.abs(dx) > 40) { show(at + (dx < 0 ? 1 : -1)); run(); } });
  new IntersectionObserver(es => { seen = es[0].isIntersecting; run(); }).observe(box);
  show(0); run();
});

// Silent video: plays while on screen, with a pause button
$$('.clip').forEach(box => {
  const v = box.querySelector('video'), b = box.querySelector('button');
  let want = !matchMedia('(prefers-reduced-motion: reduce)').matches, seen = false;
  const sync = () => want && seen ? v.play().catch(() => {}) : v.pause();
  v.muted = true;
  v.onplay = v.onpause = () => { b.classList.toggle('on', !v.paused); b.setAttribute('aria-label', v.paused ? 'Play video' : 'Pause video'); };
  b.onclick = () => { want = v.paused; sync(); };
  new IntersectionObserver(es => { seen = es[0].isIntersecting; sync(); }, {threshold: .25}).observe(box);
});
}
