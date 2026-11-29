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
    if (updateUrl) {
      const url = new URL(location.href);
      if (name === 'bordo') url.searchParams.delete('boja');
      else url.searchParams.set('boja', name);
      history.replaceState(null, '', url);
    }
  }

  setTheme(root.dataset.theme, false);
  $$('[data-theme-set]').forEach((b) => b.addEventListener('click', () => setTheme(b.dataset.themeSet, true)));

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
    sceneGroup: $('#sceneGroup'),
    scenes: $$('[data-scene]', form),
    days: $('#days'),
    timeStep: $('#timeStep'),
    times: $('#times'),
    slotsLeft: $('#slotsLeft'),
    dec: $('#dec'),
    inc: $('#inc'),
    peopleOut: $('#peopleOut'),
    maxNote: $('#maxNote'),
    sumLine: $('#sumLine'),
    sumPkg: $('#sumPkg'),
    sumPrice: $('#sumPrice'),
    submit: $('#submitBtn'),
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
        state.day = i;
        state.time = null;
        renderTimes();
        update();
      });
      el.days.append(b);
    });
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
      b.addEventListener('click', () => {
        state.time = t;
        update();
      });
      el.times.append(b);
    });
    el.slotsLeft.textContent = `${n} ${plural(n, 'slobodan termin', 'slobodna termina', 'slobodnih termina')}`;
  }

  function update() {
    const x = texts();
    const n = state.people;

    el.tiles.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.pkg === state.pkg)));
    el.sceneGroup.hidden = state.pkg !== 'one';
    el.scenes.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.scene === state.scene)));
    $$('.day', el.days).forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.i) === state.day)));
    $$('.time', el.times).forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.t === state.time)));

    el.peopleOut.textContent = `${n} ${plural(n, 'osoba', 'osobe', 'osoba')}`;
    el.dec.disabled = n <= 1;
    el.inc.disabled = n >= MAX_PEOPLE;
    el.maxNote.hidden = n < MAX_PEOPLE;

    el.sumLine.textContent = x.line;
    el.sumPkg.textContent = x.pkgShort;
    el.sumPrice.textContent = x.price;

    if (!sending) {
      el.submit.disabled = !state.time;
      el.submit.textContent = state.time ? 'Rezerviraj termin' : 'Odaberite sat';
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
    form.hidden = true;
    el.done.hidden = false;
    el.card.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
    el.doneTitle.focus({ preventScroll: true });
  }

  el.tiles.forEach((b) => b.addEventListener('click', () => { state.pkg = b.dataset.pkg; update(); }));
  el.scenes.forEach((b) => b.addEventListener('click', () => { state.scene = b.dataset.scene; update(); }));
  el.dec.addEventListener('click', () => { state.people = Math.max(1, state.people - 1); update(); });
  el.inc.addEventListener('click', () => { state.people = Math.min(MAX_PEOPLE, state.people + 1); update(); });
  el.again.addEventListener('click', () => {
    el.done.hidden = true;
    form.hidden = false;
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
    el.submit.textContent = 'Šaljemo…';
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
})();
