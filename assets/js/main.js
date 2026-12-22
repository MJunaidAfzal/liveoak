/* LIVE OAK AVIATION — loader, parallax and interactions (GSAP + ScrollTrigger + Lenis) */
(function () {
  const $ = (s, c = document) => c.querySelector(s), $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const body = document.body, loader = $('#loader');
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const motion = typeof gsap !== 'undefined' && typeof ScrollTrigger !== 'undefined' && !reduced;
  let lenis = null;

  /* ---------- menu, links, form (work without any library) ---------- */
  const burger = $('#burger');
  const menu = open => { body.classList.toggle('menu-open', open); burger.setAttribute('aria-expanded', open); if (lenis) open ? lenis.stop() : lenis.start(); };
  burger.addEventListener('click', () => menu(!body.classList.contains('menu-open')));
  addEventListener('keydown', e => { if (e.key === 'Escape' && body.classList.contains('menu-open')) { menu(false); burger.focus(); } });
  matchMedia('(min-width:1081px)').addEventListener('change', () => { if (body.classList.contains('menu-open')) menu(false); });
  $$('a[href^="#"]').forEach(a => a.addEventListener('click', e => {
    const id = a.getAttribute('href'), el = $(id); if (!el) return;
    if (body.classList.contains('menu-open')) menu(false);
    if (lenis && id !== '#main') {
      e.preventDefault();
      lenis.scrollTo(id === '#top' ? 0 : el, { offset: id === '#inspection' ? 2 : -70, duration: 1.5 });
      history.replaceState(null, '', id);
    }
  }));
  $('#yr').textContent = new Date().getFullYear();

  /* all services: one panel open at a time; pinned sections below are re-measured after the height changes */
  $$('.acc button').forEach(b => b.addEventListener('click', () => {
    const open = b.getAttribute('aria-expanded') !== 'true';
    $$('.acc button').forEach(o => {
      o.setAttribute('aria-expanded', o === b && open);
      $('#' + o.getAttribute('aria-controls')).classList.toggle('open', o === b && open);
    });
    if (typeof ScrollTrigger !== 'undefined') setTimeout(() => ScrollTrigger.refresh(), 600);
  }));

  const form = $('#form');
  const EMPTY = { name: 'Enter your name.', email: 'Enter your email address.', message: 'Tell us a little about the aircraft or the work.' };
  const check = f => {
    const v = f.value.trim();
    const msg = !v ? EMPTY[f.name] : f.type === 'email' && !/^\S+@\S+\.\S+$/.test(v) ? 'Enter a full email address, like name@example.com.' : '';
    f.setAttribute('aria-invalid', !!msg);
    $('#' + f.getAttribute('aria-describedby')).textContent = msg;
    return !msg;
  };
  const req = $$('[required]', form);
  req.forEach(f => f.addEventListener('input', () => { if (f.getAttribute('aria-invalid') === 'true') check(f); }));
  form.addEventListener('submit', e => {
    e.preventDefault();
    const bad = req.filter(f => !check(f));
    if (bad.length) { bad[0].focus(); return; }
    const d = Object.fromEntries(new FormData(form));
    location.href = 'mailto:jon@liveoakaviation.com?subject=' + encodeURIComponent(d.need + (d.aircraft ? ': ' + d.aircraft : '')) +
      '&body=' + encodeURIComponent(d.message + '\n\n' + d.name + '\n' + d.email);
    $('#note').textContent = 'Your email app should open with the message ready to send. If it does not, write to jon@liveoakaviation.com.';
  });

  /* ---------- walkaround camera ---------- */
  // x, y: position on the photo (0-1); z: zoom
  const SPOTS = [{ x: .865, y: .565, z: 2.1 }, { x: .655, y: .573, z: 1.9 }, { x: .497, y: .722, z: 2.4 }, { x: .392, y: .537, z: 2.3 }, { x: .235, y: .36, z: 1.9 }];
  const stage = $('#stage'), cam = $('#cam'), ring = $('#ring'), copy = $$('#copy > div'), dots = $$('#dots button');
  const AR = 3200 / 1626;
  let views = [], base = {}, shown = -1;
  function measure() {
    const W = stage.clientWidth, H = stage.clientHeight, w = Math.max(W, H * AR), h = w / AR, small = W <= 820;
    base = { W, H, w, h };
    cam.style.width = w + 'px'; cam.style.height = h + 'px';
    const at = (px, py, z, ax, ay) => ({ z, x: clamp(W * ax - px * w * z, W - w * z, 0), y: clamp(H * ay - py * h * z, H - h * z, 0) });
    views = [at(small ? .62 : .5, .6, 1, .5, .5), ...SPOTS.map(s => at(s.x, s.y, small ? s.z * .72 : s.z, small ? .5 : .68, small ? .34 : .5))];
  }
  function show(i) {
    if (i === shown) return;
    shown = i;
    copy.forEach((c, k) => c.classList.toggle('on', k === i));
    dots.forEach((d, k) => d.classList.toggle('on', k === i - 1));
  }
  function place(x, y, z, i, alpha) {
    cam.style.transform = `translate3d(${x}px,${y}px,0) scale(${z})`;
    ring.style.opacity = i > 0 ? alpha : 0;
    if (i > 0) { const s = SPOTS[i - 1]; ring.style.transform = `translate(${x + s.x * base.w * z}px,${y + s.y * base.h * z}px)`; }
    show(i);
  }
  // each stop holds for part of its share of the scroll, then the camera moves on
  function walk(p) {
    const n = SPOTS.length, f = p * (n + .55), i = Math.min(n, Math.floor(f)), u = i < n ? clamp((f - i - .42) / .58, 0, 1) : 0;
    const t = u * u * (3 - 2 * u), a = views[i], b = views[Math.min(n, i + 1)], z = a.z + (b.z - a.z) * t;
    const cx = v => (base.W / 2 - v.x) / v.z, cy = v => (base.H / 2 - v.y) / v.z;
    const x = clamp(base.W / 2 - (cx(a) + (cx(b) - cx(a)) * t) * z, base.W - base.w * z, 0);
    const y = clamp(base.H / 2 - (cy(a) + (cy(b) - cy(a)) * t) * z, base.H - base.h * z, 0);
    place(x, y, z, t > .5 ? i + 1 : i, clamp(Math.abs(t - .5) * 3 - .4, 0, 1));
  }
  measure(); walk(0);

  /* ---------- one jet crosses behind three cabin windows ---------- */
  const wins = $('#wins'), ovals = $$('.o', wins);
  let geo = [];
  function winMeasure() {
    const r = wins.getBoundingClientRect(), stack = getComputedStyle(wins).gridTemplateColumns.split(' ').length === 1;
    geo = ovals.map(o => {
      const b = o.getBoundingClientRect(), img = $('img', o), span = stack ? b.width : r.width, w = span * (stack ? 1.5 : 1.12);
      img.style.width = w + 'px'; img.style.height = w * 1500 / 2828 + 'px';
      return { img, w, span, left: stack ? 0 : b.left - r.left };
    });
  }
  function winMove(p) { geo.forEach(g => { g.img.style.transform = `translate3d(${(g.span - g.w) / 2 - g.left + g.span * (.75 - 1.55 * p)}px,-62%,0)`; }); }
  winMeasure(); winMove(.5);

  /* ---------- images: hero first, then fetch every other image straight away so nothing waits on scroll ---------- */
  const eager = () => $$('img[loading="lazy"]').forEach(i => { i.loading = 'eager'; });
  const heroImg = $('#hbg img');
  if (heroImg.complete) eager(); else { heroImg.addEventListener('load', eager, { once: true }); heroImg.addEventListener('error', eager, { once: true }); }
  setTimeout(eager, 2500);

  /* ---------- reduced motion or no library: static page, still usable ---------- */
  if (!motion) {
    if (loader) loader.remove();
    let cur = 0;
    const go = i => { cur = i; const v = views[i]; place(v.x, v.y, v.z, i, 1); };
    dots.forEach((d, i) => d.addEventListener('click', () => go(i + 1)));
    $('p', copy[0]).textContent = 'Choose an area below.';
    addEventListener('resize', () => { measure(); go(cur); winMeasure(); winMove(.5); });
    const figs = $$('#ppin figure'), lis = $$('.steps li');
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) figs.forEach((f, k) => f.classList.toggle('on', k <= lis.indexOf(e.target))); }), { rootMargin: '-45% 0px -45% 0px' });
    lis.forEach(l => io.observe(l));
    addEventListener('scroll', () => $('#hdr').classList.toggle('solid', scrollY > 40), { passive: true });
    return;
  }

  /* ---------- smooth scroll ---------- */
  gsap.registerPlugin(ScrollTrigger);
  body.classList.add('loading');
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  scrollTo(0, 0);
  if (typeof Lenis !== 'undefined') {
    lenis = new Lenis({ duration: 1.15, smoothWheel: true });
    lenis.stop();
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add(t => lenis.raf(t * 1000));
    gsap.ticker.lagSmoothing(0);
  }

  /* split headings into words */
  const split = h => {
    const w = document.createTreeWalker(h, NodeFilter.SHOW_TEXT), ns = [];
    while (w.nextNode()) ns.push(w.currentNode);
    ns.forEach(n => {
      const f = document.createDocumentFragment();
      n.textContent.split(/(\s+)/).forEach(x => {
        if (!x) return;
        if (/^\s+$/.test(x)) { f.append(' '); return; }
        const o = document.createElement('span'), i = document.createElement('span');
        o.className = 'wd'; i.textContent = x; o.append(i); f.append(o);
      });
      n.replaceWith(f);
    });
    return $$('.wd > span', h);
  };

  /* ---------- loader, then the hero ---------- */
  gsap.set('.hero h1 .ln > span', { yPercent: 115 });
  gsap.set('.hi', { autoAlpha: 0, y: 30 });
  gsap.set('#hdr', { autoAlpha: 0 });
  gsap.set('#gauge', { autoAlpha: 0, scale: .8 });
  const bank = { r: -48, p: 40 }, horizon = $('#horizon');
  const draw = () => horizon.setAttribute('transform', `rotate(${bank.r} 150 150) translate(0 ${bank.p})`);
  draw();
  const img = $('#hbg img');
  const ready = Promise.race([Promise.all([img.decode ? img.decode().catch(() => { }) : 0, document.fonts ? document.fonts.ready : 0]), new Promise(r => setTimeout(r, 5000))]);
  const c = { v: 0 }, pct = $('#pct'), bar = $('#loader .bar i');
  const tick = () => { pct.textContent = Math.round(c.v); bar.style.transform = `scaleX(${c.v / 100})`; };
  const first = gsap.timeline()
    .to('#loader .crest', { clipPath: 'inset(0% 0% 0% 0%)', duration: 1.7, ease: 'power2.inOut' }, 0)
    .to(c, { v: 90, duration: 1.7, ease: 'power1.inOut', onUpdate: tick }, 0);
  Promise.all([ready, new Promise(r => first.eventCallback('onComplete', r))]).then(() => {
    gsap.timeline()
      .to(c, { v: 100, duration: .3, onUpdate: tick }, 0)
      .to('#loader .in, #loader .tag', { autoAlpha: 0, y: -30, duration: .55, ease: 'power2.in' }, .35)
      .fromTo('#loader .pnl', { yPercent: 100, y: 0 }, { yPercent: 0, duration: .75, ease: 'expo.inOut' }, .6)
      .fromTo('#loader', { clipPath: 'inset(0% 0% 0% 0%)' }, { clipPath: 'inset(0% 0% 100% 0%)', duration: .85, ease: 'expo.inOut', onComplete: opened }, 1.25)
      .fromTo('#hbg', { scale: 1.22 }, { scale: 1, duration: 2.4, ease: 'expo.out' }, 1.3)
      .to('.hero h1 .ln > span', { yPercent: 0, duration: 1.2, stagger: .12, ease: 'power4.out' }, 1.6)
      .to('.hi', { autoAlpha: 1, y: 0, duration: 1, stagger: .1, ease: 'power3.out' }, 1.9)
      .to('#hdr', { autoAlpha: 1, duration: .8 }, 1.8)
      .to('#gauge', { autoAlpha: 1, scale: 1, duration: 1, ease: 'expo.out' }, 1.8)
      .to(bank, { r: -9, p: 0, duration: 2.6, ease: 'elastic.out(1,.55)', onUpdate: draw, onComplete: hero }, 1.9);
  });
  function opened() {
    loader.remove(); body.classList.remove('loading');
    if (lenis) lenis.start();
    ScrollTrigger.refresh();
    const el = location.hash.length > 1 && location.hash !== '#top' && document.getElementById(location.hash.slice(1));
    if (el) lenis ? lenis.scrollTo(el, { offset: -70 }) : el.scrollIntoView();
  }

  /* gauge banks with the pointer and pitches with the scroll */
  const fine = matchMedia('(pointer:fine)').matches;
  function hero() {
    const r = gsap.quickTo(bank, 'r', { duration: 1.1, ease: 'power3', onUpdate: draw }), p = gsap.quickTo(bank, 'p', { duration: .6, ease: 'power3', onUpdate: draw });
    if (fine) $('.hero').addEventListener('mousemove', e => {
      const x = e.clientX / innerWidth - .5, y = e.clientY / innerHeight - .5;
      r(x * -44); gsap.to('#hbg img', { x: x * -26, y: y * -16, duration: 1.4, ease: 'power3.out' });
    });
    ScrollTrigger.create({ trigger: '.hero', start: 'top top', end: 'bottom top', onUpdate: s => { p(s.progress * -70); if (!fine) r(-9 + s.progress * 30); } });
  }
  const out = { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true };
  gsap.to('#hbg', { yPercent: 16, ease: 'none', scrollTrigger: out });
  gsap.to('#htxt', { yPercent: -22, ease: 'none', scrollTrigger: out });

  /* ---------- reveals ---------- */
  $$('.sp').forEach(h => gsap.from(split(h), { yPercent: 118, duration: 1.1, stagger: .05, ease: 'power4.out', scrollTrigger: { trigger: h, start: 'top 88%', once: true } }));
  $$('.rv').forEach(el => gsap.from(el, { autoAlpha: 0, y: 45, duration: 1.05, ease: 'power3.out', scrollTrigger: { trigger: el, start: 'top 90%', once: true } }));
  $$('.card').forEach((el, i) => gsap.from(el, { y: innerWidth > 820 ? 70 + i * 70 : 60, ease: 'none', scrollTrigger: { trigger: innerWidth > 820 ? '.cards' : el, start: 'top bottom', end: 'top 55%', scrub: .6 } }));
  $$('[data-par]').forEach(el => gsap.fromTo(el, { yPercent: -5 }, { yPercent: 5, ease: 'none', scrollTrigger: { trigger: el.closest('.v') || '#process', start: 'top bottom', end: 'bottom top', scrub: true } }));
  $$('.jon .ph').forEach(ph => gsap.fromTo(ph, { clipPath: 'inset(100% 0% 0% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 1.4, ease: 'expo.inOut', scrollTrigger: { trigger: ph.parentNode, start: 'top 65%', once: true } }));
  $$('.jon .ph img').forEach(im => gsap.fromTo(im, { yPercent: 0 }, { yPercent: -5, ease: 'none', scrollTrigger: { trigger: im.parentNode, start: 'top bottom', end: 'bottom top', scrub: true } }));
  $$('.ct').forEach(el => {
    const o = { v: 0 }, to = +el.dataset.to;
    gsap.to(o, { v: to, duration: 1.8, ease: 'power3.out', scrollTrigger: { trigger: el, start: 'top 92%', once: true }, onUpdate() { el.textContent = Math.round(o.v); } });
  });

  /* ---------- pinned walkaround ---------- */
  const wt = ScrollTrigger.create({
    trigger: '#stage', pin: true, start: 'top top', end: () => '+=' + innerHeight * 5, invalidateOnRefresh: true,
    onRefresh: s => { measure(); walk(s.progress); }, onUpdate: s => walk(s.progress)
  });
  dots.forEach((d, i) => d.addEventListener('click', () => {
    const y = wt.start + (wt.end - wt.start) * (i + 1.2) / (SPOTS.length + .55);
    lenis ? lenis.scrollTo(y, { duration: 1.4 }) : scrollTo(0, y);
  }));

  /* ---------- process images ---------- */
  const figs = $$('#ppin figure');
  $$('.steps li').forEach((li, i) => ScrollTrigger.create({ trigger: li, start: 'top 55%', onEnter: () => figs[i].classList.add('on'), onLeaveBack: () => { if (i) figs[i].classList.remove('on'); } }));

  /* ---------- windows and tagline ---------- */
  ScrollTrigger.create({ trigger: '#wins', start: 'top bottom', end: 'bottom top', onRefresh: s => { winMeasure(); winMove(s.progress); }, onUpdate: s => winMove(s.progress) });
  const band = () => ({ trigger: '#band', start: 'top bottom', end: 'bottom top', scrub: true });
  gsap.fromTo('#band .bg', { yPercent: -9, scale: 1.14 }, { yPercent: 9, scale: 1, ease: 'none', scrollTrigger: band() });
  gsap.fromTo('#b1', { xPercent: -10 }, { xPercent: 10, ease: 'none', scrollTrigger: band() });
  gsap.fromTo('#b2', { xPercent: 10 }, { xPercent: -10, ease: 'none', scrollTrigger: band() });

  /* ---------- header ---------- */
  const hdr = $('#hdr'), prog = $('#progress');
  let last = 0;
  ScrollTrigger.create({
    start: 0, end: 'max', onUpdate: s => {
      const y = window.scrollY; // s.scroll() reads 0 while ScrollTrigger refreshes
      prog.style.transform = `scaleX(${s.progress})`;
      hdr.classList.toggle('solid', y > 40);
      if (Math.abs(y - last) > 3) { hdr.classList.toggle('hide', y > last && y > 500 && !body.classList.contains('menu-open')); last = y; }
    }
  });
  hdr.addEventListener('focusin', () => hdr.classList.remove('hide'));
  // ScrollTrigger moves to the top while it re-measures; put the header back once it is done
  ScrollTrigger.addEventListener('refresh', () => { hdr.classList.toggle('solid', scrollY > 40); last = scrollY; });
  $$('.nav a').forEach(a => {
    const id = a.getAttribute('href'), pinned = id === '#inspection';
    ScrollTrigger.create({ trigger: pinned ? '#stage' : id, start: 'top 50%', end: () => '+=' + (pinned ? innerHeight * 6 : $(id).offsetHeight), onToggle: s => a.classList.toggle('on', s.isActive) });
  });

  if (fine) $$('.magnetic').forEach(b => {
    b.addEventListener('mousemove', e => { const r = b.getBoundingClientRect(); gsap.to(b, { x: (e.clientX - r.left - r.width / 2) * .25, y: (e.clientY - r.top - r.height / 2) * .35, duration: .6, ease: 'power3.out' }); });
    b.addEventListener('mouseleave', () => gsap.to(b, { x: 0, y: 0, duration: .9, ease: 'elastic.out(1,.4)' }));
  });
  addEventListener('load', () => ScrollTrigger.refresh());
})();
