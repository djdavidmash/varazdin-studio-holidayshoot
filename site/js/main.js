/* Studio Varaždin · božićno fotografiranje */
(() => {
  'use strict';

  const root = document.documentElement;
  const $ = (sel, scope = document) => scope.querySelector(sel);
  const $$ = (sel, scope = document) => [...scope.querySelectorAll(sel)];
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const plain = (s) => s.replace(/ /g, ' ');

  /* ---------- Colour toggle (samo za razvoj — maknuti prije objave) ---------- */
  const THEME_BG = { bordo: '#2e0a12', zelena: '#10291f' };

  function setTheme(name, updateUrl) {
    if (!(name in THEME_BG)) name = 'bordo';
    root.dataset.theme = name;
    const meta = $('meta[name="theme-color"]');
    if (meta) meta.content = THEME_BG[name];
    $$('[data-theme-set]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.themeSet === name)));
    $$('a[data-keep-theme]').forEach((a) => {
      const url = new URL(a.getAttribute('href'), location.href);
      if (name === 'bordo') url.searchParams.delete('boja');
      else url.searchParams.set('boja', name);
      a.setAttribute('href', url.pathname + url.search + url.hash);
    });
    if (updateUrl) {
      const url = new URL(location.href);
      if (name === 'bordo') url.searchParams.delete('boja');
      else url.searchParams.set('boja', name);
      history.replaceState(null, '', url);
    }
  }

  setTheme(root.dataset.theme, false);
  $$('[data-theme-set]').forEach((b) => b.addEventListener('click', () => setTheme(b.dataset.themeSet, true)));

  /* ---------- Page reveal: wait for fonts + hero photos (max 1.2 s), then ease in ---------- */
  window.svReady = true;
  const settle = (p) => p.then(() => {}, () => {});
  const FACES = ['600 1em "Playfair Display"', 'italic 400 1em "Playfair Display"', '400 1em Manrope', '600 1em Manrope', '700 1em Manrope', '800 1em Manrope'];
  const fontsReady = document.fonts && document.fonts.load
    ? settle(Promise.all(FACES.map((f) => document.fonts.load(f))).then(() => document.fonts.ready))
    : Promise.resolve();
  const heroImages = $$('.him img').map((img) => settle(
    (img.complete ? Promise.resolve() : new Promise((done) => {
      img.addEventListener('load', done, { once: true });
      img.addEventListener('error', done, { once: true });
    })).then(() => (img.decode ? img.decode() : undefined))
  ));
  let revealed = false;
  const reveal = () => {
    if (revealed) return;
    revealed = true;
    requestAnimationFrame(() => {
      root.classList.add('is-ready');
      observeReveals();
      startSnow();
    });
  };
  Promise.race([Promise.all([fontsReady, ...heroImages]), new Promise((done) => setTimeout(done, 1200))]).then(reveal, reveal);

  function observeReveals() {
    const items = $$('[data-reveal]');
    if (!('IntersectionObserver' in window)) {
      items.forEach((el) => el.classList.add('in'));
      return;
    }
    const io = new IntersectionObserver((entries) => {
      entries
        .filter((e) => e.isIntersecting)
        .map((e) => e.target)
        .sort((a, b) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1))
        .forEach((el, i) => {
          el.style.transitionDelay = `${Math.min(i, 5) * 90}ms`;
          el.classList.add('in');
          io.unobserve(el);
          setTimeout(() => { el.style.transitionDelay = ''; }, 1500);
        });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.12 });
    items.forEach((el) => io.observe(el));
  }

  // lazy photos fade in once loaded instead of popping
  $$('img[loading="lazy"]').forEach((img) => {
    const done = () => img.classList.add('loaded');
    if (img.complete && img.naturalWidth) done();
    else {
      img.addEventListener('load', done, { once: true });
      img.addEventListener('error', done, { once: true });
    }
  });

  /* ---------- Mobile booking bar: only while the hero button and the form are both off screen ---------- */
  const mbar = $('.mbar');
  const heroCta = $('.hero .cta');
  const bookingSection = $('#rezervacija');
  let barTimer = 0;
  const setBar = (show) => {
    if (!mbar) return;
    clearTimeout(barTimer);
    if (show) {
      if (mbar.hidden) {
        mbar.hidden = false;
        void mbar.offsetWidth; // start from the hidden pose so it slides in
      }
      mbar.classList.add('show');
    } else {
      mbar.classList.remove('show');
      // iOS 26 Safari paints its toolbar area in the colour of any bar attached to the bottom edge,
      // even an invisible one, so take the bar out of the page once it has slid away
      barTimer = setTimeout(() => { if (!mbar.classList.contains('show')) mbar.hidden = true; }, 500);
    }
  };
  if (mbar && heroCta && bookingSection && 'IntersectionObserver' in window) {
    const onScreen = new Set();
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => (e.isIntersecting ? onScreen.add(e.target) : onScreen.delete(e.target)));
      setBar(onScreen.size === 0);
    });
    io.observe(heroCta);
    io.observe(bookingSection);
  } else {
    setBar(true);
  }

  /* ---------- Snow: soft flakes on a canvas between the backgrounds and the content ---------- */
  function startSnow() {
    if (reduceMotion || !window.requestAnimationFrame) return;
    const canvas = document.createElement('canvas');
    canvas.className = 'snow';
    canvas.setAttribute('aria-hidden', 'true');
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    document.body.append(canvas);

    // one soft round sprite, drawn at different sizes and opacities
    const sprite = document.createElement('canvas');
    sprite.width = sprite.height = 64;
    const sctx = sprite.getContext('2d');
    const grad = sctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(0.3, 'rgba(255,255,255,0.9)');
    grad.addColorStop(0.65, 'rgba(255,255,255,0.22)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    sctx.fillStyle = grad;
    sctx.fillRect(0, 0, 64, 64);

    let w = 0;
    let h = 0;
    let raf = 0;
    let last = performance.now();
    let lastScroll = window.scrollY;
    const flakes = [];

    function place(f, anywhere) {
      const z = Math.random(); // 0 = far away, 1 = close
      const bokeh = Math.random() < 0.06; // a few big out-of-focus flakes for depth
      f.depth = bokeh ? 1 : z;
      f.size = bokeh ? 16 + Math.random() * 14 : 3 + z * z * 8;
      f.alpha = bokeh ? 0.08 + Math.random() * 0.1 : 0.22 + z * 0.5;
      f.speed = bokeh ? 26 + Math.random() * 16 : 10 + z * 32;
      f.sway = 6 + Math.random() * 20;
      f.omega = 0.4 + Math.random() * 0.9;
      f.phase = Math.random() * Math.PI * 2;
      f.x = Math.random() * w;
      f.y = anywhere ? Math.random() * h : -f.size - Math.random() * 80;
    }

    function resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = window.innerWidth;
      h = window.innerHeight;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const count = Math.round(Math.min(120, Math.max(40, (w * h) / 11000)));
      while (flakes.length < count) {
        const f = {};
        place(f, true);
        flakes.push(f);
      }
      flakes.length = count;
    }

    function frame(now) {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const dy = window.scrollY - lastScroll; // flakes drift a little with the page (depth)
      lastScroll = window.scrollY;
      const t = now / 1000;
      const wind = Math.sin(t * 0.08) * 10;
      ctx.clearRect(0, 0, w, h);
      for (const f of flakes) {
        f.y += f.speed * dt - dy * (0.08 + f.depth * 0.3);
        f.x += wind * (0.3 + f.depth) * dt;
        if (f.y > h + f.size) place(f, false);
        else if (f.y < -f.size - 90) f.y = h + f.size;
        if (f.x < -40) f.x += w + 80;
        else if (f.x > w + 40) f.x -= w + 80;
        const x = f.x + Math.sin(t * f.omega + f.phase) * f.sway;
        ctx.globalAlpha = f.alpha;
        ctx.drawImage(sprite, x - f.size / 2, f.y - f.size / 2, f.size, f.size);
      }
      if (running) raf = requestAnimationFrame(frame);
    }

    // run only while a snowy section (hero, scenes) is on screen and the tab is visible
    let running = false;
    let zonesInView = true;
    const sync = () => {
      const on = zonesInView && !document.hidden;
      if (on === running) return;
      running = on;
      if (on) {
        last = performance.now();
        lastScroll = window.scrollY;
        raf = requestAnimationFrame(frame);
      } else {
        cancelAnimationFrame(raf);
        ctx.clearRect(0, 0, w, h);
      }
    };
    const zones = $$('[data-snow]');
    if ('IntersectionObserver' in window && zones.length) {
      const seen = new Set();
      const io = new IntersectionObserver((entries) => {
        entries.forEach((e) => (e.isIntersecting ? seen.add(e.target) : seen.delete(e.target)));
        zonesInView = seen.size > 0;
        sync();
      });
      zones.forEach((z) => io.observe(z));
    }
    document.addEventListener('visibilitychange', sync);
    let resizeTimer = 0;
    window.addEventListener('resize', () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(resize, 150);
    });
    resize();
    sync();
    requestAnimationFrame(() => canvas.classList.add('on'));
  }

  /* ---------- Scene cards: each set's photos cross-fade on their own ---------- */
  // One photo change at a time across the page, only while the card is on screen and the tab is visible;
  // paused under the mouse; a tap shows the next photo. With "reduce motion" the cards change only on tap.
  const HOLD = 5500; // ms each photo stays (the fade itself is 1.6 s, in CSS)
  const GAP = 2600; // two cards never change at the same moment
  const shows = $$('[data-slides]')
    .map((fig) => ({ fig, slides: $$('.slide', fig), dots: $$('.dots i', fig), at: 0, visible: false, since: 0, hover: false, busy: false }))
    .filter((s) => s.slides.length > 1);
  let lastChange = 0;
  let ticker = 0;

  const whenLoaded = (img) => new Promise((done) => {
    const ok = () => (img.decode ? img.decode().then(() => done(true), () => done(true)) : done(true));
    if (img.complete) {
      if (img.naturalWidth) ok();
      else done(false);
      return;
    }
    img.addEventListener('load', ok, { once: true });
    img.addEventListener('error', () => done(false), { once: true });
  });

  const nextOf = (s) => {
    for (let k = 1; k < s.slides.length; k += 1) {
      const i = (s.at + k) % s.slides.length;
      if (!s.slides[i].dataset.broken) return i;
    }
    return s.at;
  };

  async function showSlide(s, to) {
    if (s.busy || to === s.at) return;
    s.busy = true;
    lastChange = performance.now();
    const next = s.slides[to];
    if (next.loading === 'lazy' && !next.complete) next.loading = 'eager';
    const ok = await whenLoaded(next);
    s.busy = false;
    if (!ok) {
      next.dataset.broken = '1';
      return;
    }
    s.slides[s.at].classList.remove('is-on');
    next.classList.add('is-on');
    s.dots.forEach((d, i) => d.classList.toggle('on', i === to));
    s.at = to;
    s.since = lastChange = performance.now();
  }

  function tick() {
    const t = performance.now();
    if (document.hidden || t - lastChange < GAP) return;
    const due = shows
      .filter((s) => s.visible && !s.hover && !s.busy && t - s.since >= HOLD)
      .sort((a, b) => a.since - b.since)[0];
    if (due) showSlide(due, nextOf(due));
  }

  shows.forEach((s) => {
    s.fig.addEventListener('click', () => showSlide(s, nextOf(s)));
    s.fig.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') s.hover = true; });
    s.fig.addEventListener('pointerleave', (e) => {
      if (e.pointerType !== 'mouse') return;
      s.hover = false;
      s.since = Math.max(s.since, performance.now() - HOLD + 1500); // a moment before it moves on
    });
  });

  if (shows.length && !reduceMotion && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        const s = shows.find((x) => x.fig === e.target);
        const visible = e.isIntersecting && e.intersectionRatio >= 0.4;
        if (visible && !s.visible) s.since = Math.max(s.since, performance.now()); // full hold once it comes into view
        s.visible = visible;
      });
      const any = shows.some((s) => s.visible);
      if (any && !ticker) ticker = setInterval(tick, 250);
      else if (!any && ticker) {
        clearInterval(ticker);
        ticker = 0;
      }
    }, { threshold: [0, 0.4, 0.7] });
    shows.forEach((s) => io.observe(s.fig));
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) shows.forEach((s) => { s.since = Math.max(s.since, performance.now() - HOLD + 2000); });
    });
  }

  /* ---------- FAQ: smooth accordion, one answer open at a time ---------- */
  const faqItems = $$('.faq-item');
  faqItems.forEach((d) => d.removeAttribute('name')); // native grouping would close others without animation

  function toggleFaq(d, opening) {
    const body = $('.faq-a', d);
    d.classList.toggle('is-open', opening);
    if (reduceMotion || !body.animate) {
      d.open = opening;
      return;
    }
    const from = d.anim ? body.getBoundingClientRect().height : (opening ? 0 : body.scrollHeight);
    if (d.anim) d.anim.cancel();
    if (opening) d.open = true;
    const to = opening ? body.scrollHeight : 0;
    d.anim = body.animate(
      [{ height: `${from}px`, opacity: from ? 1 : 0 }, { height: `${to}px`, opacity: opening ? 1 : 0 }],
      { duration: opening ? 420 : 320, easing: 'cubic-bezier(.2, .7, .2, 1)' }
    );
    d.anim.onfinish = () => {
      d.anim = null;
      if (!opening) d.open = false;
    };
  }

  faqItems.forEach((d) => {
    $('summary', d).addEventListener('click', (event) => {
      event.preventDefault();
      const opening = !d.classList.contains('is-open');
      if (opening) faqItems.forEach((o) => { if (o !== d && o.classList.contains('is-open')) toggleFaq(o, false); });
      toggleFaq(d, opening);
    });
  });

  /* ---------- Booking ---------- */
  const form = $('#booking');
  if (!form) return;

  const MONTHS = ['siječnja', 'veljače', 'ožujka', 'travnja', 'svibnja', 'lipnja', 'srpnja', 'kolovoza', 'rujna', 'listopada', 'studenoga', 'prosinca'];
  const WD = ['Ned', 'Pon', 'Uto', 'Sri', 'Čet', 'Pet', 'Sub'];
  const WDL = ['Nedjelja', 'Ponedjeljak', 'Utorak', 'Srijeda', 'Četvrtak', 'Petak', 'Subota'];
  const PACKAGES = {
    one: { name: 'Jedna scena', mins: '30 min', price: 180 },
    both: { name: 'Obje scene', mins: '45 min', price: 240 }
  };
  const SCENES = { bordo: 'Bordo baršun', zeleni: 'Zeleni kutak' };
  const MAX_PEOPLE = 8;
  const MIN_NOTICE_HOURS = 2;

  // Croatian plurals: 1/21/31 → one, 2–4/22–24 → few, everything else → many
  const plural = (n, one, few, many) => {
    const m10 = n % 10;
    const m100 = n % 100;
    if (m10 === 1 && m100 !== 11) return one;
    if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return few;
    return many;
  };

  // Available days from js/termini.js, without past days or slots starting too soon
  const now = Date.now();
  const days = (window.TERMINI || [])
    .map(({ datum, sati }) => {
      const [y, m, d] = datum.split('-').map(Number);
      const hours = (sati || []).filter((t) => {
        const [hh, mm] = t.split(':').map(Number);
        return new Date(y, m - 1, d, hh, mm).getTime() - now >= MIN_NOTICE_HOURS * 36e5;
      });
      return { y, m, d, wd: new Date(y, m - 1, d).getDay(), hours };
    })
    .filter((day) => day.hours.length)
    .sort((a, b) => new Date(a.y, a.m - 1, a.d) - new Date(b.y, b.m - 1, b.d));

  const state = { pkg: 'both', scene: 'bordo', day: 0, time: null, people: 2 };
  let sending = false;

  const el = {
    card: $('.bk-card'),
    tiles: $$('[data-pkg]', form),
    sceneCollapse: $('#sceneCollapse'),
    scenes: $$('[data-scene]', form),
    days: $('#days'),
    daysPrev: $('.days-nav.prev'),
    daysNext: $('.days-nav.next'),
    timeStep: $('#timeStep'),
    times: $('#times'),
    slotsLeft: $('#slotsLeft'),
    dec: $('#dec'),
    inc: $('#inc'),
    peopleOut: $('#peopleOut'),
    maxCollapse: $('#maxCollapse'),
    sumLine: $('#sumLine'),
    sumPkg: $('#sumPkg'),
    sumPrice: $('#sumPrice'),
    submit: $('#submitBtn'),
    submitLabel: $('.submit-label'),
    error: $('#formError'),
    done: $('#done'),
    doneTitle: $('#doneTitle'),
    doneLine: $('#doneLine'),
    again: $('#again')
  };

  function texts() {
    const day = days[state.day];
    const pkg = PACKAGES[state.pkg];
    const scene = state.pkg === 'one' ? SCENES[state.scene] : 'Obje scene';
    const date = day ? `${WDL[day.wd]}, ${day.d}. ${MONTHS[day.m - 1]}` : '';
    return {
      pkg,
      scene,
      line: date + (state.time ? ` u ${state.time}` : ''),
      pkgShort: `${scene} · ${pkg.mins}`,
      price: `${pkg.price} €`,
      datum: day ? plain(`${date} ${day.y}.`) : ''
    };
  }

  let ready = false; // no animations for the very first render

  // text that changes cross-fades instead of snapping
  const swap = (node, text) => {
    if (node.textContent === text) return;
    node.textContent = text;
    if (!ready || reduceMotion) return;
    node.classList.remove('swap');
    void node.offsetWidth; // restart the animation
    node.classList.add('swap');
  };

  // slide a .collapse wrapper open or closed
  const setOpen = (node, open) => {
    node.dataset.open = String(open);
    node.inert = !open;
  };

  // change content, then glide from the old height to the new one
  function animateHeight(node, change) {
    if (!ready || reduceMotion || !node.animate) {
      change();
      return;
    }
    const from = node.getBoundingClientRect().height;
    change();
    const to = node.getBoundingClientRect().height;
    if (Math.abs(from - to) < 1) return;
    const prev = node.style.overflow;
    node.style.overflow = 'hidden';
    const anim = node.animate([{ height: `${from}px` }, { height: `${to}px` }], { duration: 450, easing: 'cubic-bezier(.2, .7, .2, 1)' });
    anim.onfinish = anim.oncancel = () => { node.style.overflow = prev; };
  }

  function renderDays() {
    if (!days.length) {
      el.days.innerHTML = '<p class="empty">Trenutno nema slobodnih termina.</p>';
      el.timeStep.hidden = true;
      return;
    }
    days.forEach((day, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'chip day';
      b.dataset.i = String(i);
      b.setAttribute('aria-label', `${WDL[day.wd]}, ${day.d}. ${MONTHS[day.m - 1]}`);
      b.innerHTML = `<span class="wd">${WD[day.wd]}</span><span class="dn">${day.d}.</span>`;
      b.addEventListener('click', () => {
        revealDay(b);
        state.day = i;
        state.time = null;
        animateHeight(el.times, renderTimes);
        update();
      });
      el.days.append(b);
    });
  }

  function updateDayEdges() {
    const sc = el.days;
    const max = sc.scrollWidth - sc.clientWidth;
    const left = sc.scrollLeft > 2;
    const right = sc.scrollLeft < max - 2;
    sc.toggleAttribute('data-more-left', left);
    sc.toggleAttribute('data-more-right', right);
    el.daysPrev.hidden = !left;
    el.daysNext.hidden = !right;
  }

  function revealDay(b) {
    const sc = el.days;
    const pad = 44; // keep clear of the fade
    const start = b.offsetLeft - sc.offsetLeft;
    const end = start + b.offsetWidth;
    let target = null;
    if (start - sc.scrollLeft < pad) target = start - pad;
    else if (end - sc.scrollLeft > sc.clientWidth - pad) target = end - sc.clientWidth + pad;
    if (target !== null) sc.scrollTo({ left: Math.max(0, target), behavior: reduceMotion ? 'auto' : 'smooth' });
  }

  function renderTimes() {
    const day = days[state.day];
    el.times.textContent = '';
    if (!day) return;
    const n = day.hours.length;
    // ≤4 in one row; 5 → 3+2; 6 → 3+3; never a lonely chip in the last row
    const rows = Math.ceil(n / 4);
    el.times.style.gridTemplateColumns = `repeat(${Math.ceil(n / rows)}, minmax(0, 1fr))`;
    day.hours.forEach((t) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'chip time';
      b.dataset.t = t;
      b.textContent = t;
      b.style.animationDelay = `${el.times.children.length * 35}ms`;
      b.addEventListener('click', () => {
        state.time = t;
        update();
      });
      el.times.append(b);
    });
    swap(el.slotsLeft, `${n} ${plural(n, 'slobodan termin', 'slobodna termina', 'slobodnih termina')}`);
  }

  function update() {
    const x = texts();
    const n = state.people;

    el.tiles.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.pkg === state.pkg)));
    setOpen(el.sceneCollapse, state.pkg === 'one');
    el.scenes.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.scene === state.scene)));
    $$('.day', el.days).forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.i) === state.day)));
    $$('.time', el.times).forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.t === state.time)));

    swap(el.peopleOut, `${n} ${plural(n, 'osoba', 'osobe', 'osoba')}`);
    el.dec.disabled = n <= 1;
    el.inc.disabled = n >= MAX_PEOPLE;
    setOpen(el.maxCollapse, n >= MAX_PEOPLE);

    swap(el.sumLine, x.line);
    swap(el.sumPkg, x.pkgShort);
    swap(el.sumPrice, x.price);

    if (!sending) {
      el.submit.disabled = !state.time;
      swap(el.submitLabel, state.time ? 'Rezerviraj termin' : 'Odaberite sat');
    }

    // Hidden fields that Netlify Forms stores with each booking
    form.elements.paket.value = `${x.pkg.name} (${x.pkg.mins})`;
    form.elements.scena.value = x.scene;
    form.elements.datum.value = x.datum;
    form.elements.sat.value = state.time || '';
    form.elements.osobe.value = String(n);
    form.elements.cijena.value = x.price;
  }

  function showDone(name, x) {
    const first = name.split(/\s+/)[0] || '';
    el.doneTitle.textContent = first ? `Hvala, ${first}. Termin je vaš.` : 'Hvala. Termin je vaš.';
    // keep "Zeleni kutak", "30 min", "180 €" together when the line wraps
    const keep = (s) => s.replace(/(Bordo|Zeleni|Obje) (baršun|kutak|scene)/g, '$1\u00a0$2').replace(/(\d+) (min|€)/g, '$1\u00a0$2');
    el.doneLine.textContent = keep(`${x.line} · ${x.pkgShort} · ${x.price}`);
    animateHeight(el.card, () => {
      form.hidden = true;
      el.done.hidden = false;
    });
    el.card.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
    el.doneTitle.focus({ preventScroll: true });
  }

  el.tiles.forEach((b) => b.addEventListener('click', () => { state.pkg = b.dataset.pkg; update(); }));
  el.scenes.forEach((b) => b.addEventListener('click', () => { state.scene = b.dataset.scene; update(); }));
  el.dec.addEventListener('click', () => { state.people = Math.max(1, state.people - 1); update(); });
  el.inc.addEventListener('click', () => { state.people = Math.min(MAX_PEOPLE, state.people + 1); update(); });
  el.again.addEventListener('click', () => {
    animateHeight(el.card, () => {
      el.done.hidden = true;
      form.hidden = false;
    });
    update();
  });

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!state.time || sending) return;
    if (!form.checkValidity()) {
      form.reportValidity();
      return;
    }
    update();
    const x = texts();
    const name = form.elements.ime.value.trim();
    form.elements.subject.value = plain(`Rezervacija: ${x.line} · ${x.scene} · ${name}`);

    sending = true;
    el.error.hidden = true;
    el.submit.disabled = true;
    el.submit.setAttribute('aria-busy', 'true');
    swap(el.submitLabel, 'Šaljemo…');
    try {
      const res = await fetch('/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams(new FormData(form)).toString()
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      showDone(name, x);
    } catch (err) {
      el.error.hidden = false;
    } finally {
      sending = false;
      el.submit.removeAttribute('aria-busy');
      update();
    }
  });

  renderDays();
  renderTimes();
  update();
  ready = true;

  el.days.addEventListener('scroll', updateDayEdges, { passive: true });
  window.addEventListener('resize', updateDayEdges);
  const pageBy = (dir) => el.days.scrollBy({ left: dir * el.days.clientWidth * 0.75, behavior: reduceMotion ? 'auto' : 'smooth' });
  el.daysPrev.addEventListener('click', () => pageBy(-1));
  el.daysNext.addEventListener('click', () => pageBy(1));
  updateDayEdges();
})();
