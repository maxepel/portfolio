/* The working half of the Content Finder, shared by the five looks. It uses the live demo's own folders,
   tags, synonyms and dates, and does what the live demo does: folders in, tags on, search, dates, view. */
(() => {
  const ROOT = '../../content-finder/', SRC = window.FINDER_FOLDERS, SYN = window.FINDER_SYNONYMS, DATES = window.FINDER_DATES;
  const $ = s => document.querySelector(s), body = document.body;
  const quiet = matchMedia('(prefers-reduced-motion: reduce)').matches || /[?&]still/.test(location.search);
  const wait = ms => new Promise(r => setTimeout(r, quiet ? 0 : ms));
  const norm = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  // One photo carries a university's sign, so it stays out of this page.
  const FOLDERS = Object.fromEntries(Object.entries(SRC).map(([id, f]) => [id, { id, name: f.name, dir: ROOT + f.dir, items: f.items.filter(i => i.file !== 'ship-mast-asu.jpg') }]));
  const F = window.Finder = { FOLDERS, items: [], loaded: [], q: '', from: '', to: '', scanning: false, quiet, esc };
  let look = {}, run = 0;

  /* search: same rules as the live demo */
  const STOP = new Set('a an the for of some something with in on at and to or photo photos picture pictures image images pic pics me show find i want like that is are any all my our from by'.split(' '));
  const vocab = new Set(), learn = s => { s = norm(s); vocab.add(s); s.split(' ').forEach(w => vocab.add(w)); };
  Object.values(FOLDERS).forEach(f => f.items.forEach(i => i.tags.forEach(learn)));
  Object.entries(SYN).forEach(([k, v]) => { learn(k); v.forEach(learn); });
  function lev(a, b) {
    const d = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) { let p = d[0]; d[0] = i; for (let j = 1; j <= b.length; j++) { const t = d[j]; d[j] = Math.min(d[j] + 1, d[j - 1] + 1, p + (a[i - 1] !== b[j - 1])); p = t; } }
    return d[b.length];
  }
  function correct(w) {
    if (vocab.has(w)) return w;
    if (w.endsWith('s') && vocab.has(w.slice(0, -1))) return w.slice(0, -1);
    if (w.length < 4) return w;
    const max = w.length >= 7 ? 2 : 1; let best = w, bd = max + 1;
    for (const v of vocab) { if (v.includes(' ') || Math.abs(v.length - w.length) > max) continue; const d = lev(w, v); if (d < bd) { best = v; bd = d; } }
    return best;
  }
  function expand(t) { const o = new Set([t]); (SYN[t] || []).forEach(v => o.add(norm(v))); for (const k in SYN) if (SYN[k].some(v => norm(v) === t)) o.add(k); return o; }
  function find(raw, from = '', to = '') {
    const pool = F.items.filter(i => i.tagged);
    if (!raw.trim() && !from && !to) return F.items;
    const date = DATES.parse(raw), terms = [];
    let rest = ' ' + norm(date.text).replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ') + ' ';
    [...vocab].filter(p => p.includes(' ')).sort((a, b) => b.length - a.length).forEach(p => { if (rest.includes(` ${p} `)) { terms.push(p); rest = rest.replace(` ${p} `, ' '); } });
    rest.split(' ').filter(w => w && !STOP.has(w)).forEach(w => terms.push(correct(w)));
    const sets = terms.map(expand);
    return pool.map((i, n) => {
      if (!DATES.matches(i.date, date, from, to)) return null;
      const bag = new Set(i.tags.map(norm).flatMap(t => [t, ...t.split(' ')]));
      const score = sets.filter(s => [...s].some(r => bag.has(r))).length;
      return score || !terms.length ? { i, score, n } : null;
    }).filter(Boolean).sort((a, b) => b.score - a.score || a.n - b.n).map(h => h.i);
  }
  F.find = find;
  F.results = () => find(F.q, F.from, F.to);
  F.active = () => !!(F.q.trim() || F.from || F.to);

  /* tiles: one button per picture, kept for its whole life so it can move */
  function tile(i) {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'tile wait'; b.setAttribute('aria-label', i.title); b.title = i.title;
    b.innerHTML = `<img alt="" draggable="false" src="${i.src}">` + (i.video ? '<span class="play"><svg viewBox="0 0 8 8"><path d="M1 0l7 4-7 4z"/></svg></span>' : '');
    b.querySelector('img').onload = e => { i.ratio = e.target.naturalWidth / e.target.naturalHeight; look.sized?.(i); };
    if (i.video) {
      let v;
      const on = () => { if (!v) { v = Object.assign(document.createElement('video'), { src: i.clip, muted: true, loop: true, playsInline: true }); b.querySelector('img').after(v); } v.hidden = false; v.play().catch(() => {}); };
      const off = () => { if (v) { v.pause(); v.hidden = true; } };
      b.onmouseenter = b.onfocus = on; b.onmouseleave = b.onblur = off;
    }
    b.onclick = () => (look.open || F.open)(i);
    return b;
  }
  F.move = change => { // slide tiles from old place to new
    const old = new Map(F.items.filter(i => i.el.isConnected && i.el.offsetWidth).map(i => [i, i.el.getBoundingClientRect()]));
    change();
    if (quiet) return;
    F.items.forEach(i => {
      const a = old.get(i); if (!i.el.isConnected || !i.el.offsetWidth) return;
      const b = i.el.getBoundingClientRect();
      if (!a) { if (!F.scanning) i.el.animate([{ opacity: 0 }, { opacity: 1 }], 220); return; }
      if (Math.abs(a.left - b.left) + Math.abs(a.top - b.top) + Math.abs(a.width - b.width) < 1) return;
      i.el.animate([{ transformOrigin: '0 0', transform: `translate(${a.left - b.left}px,${a.top - b.top}px) scale(${a.width / b.width},${a.height / b.height})` }, { transformOrigin: '0 0', transform: 'none' }], { duration: 380, easing: 'cubic-bezier(.2,.8,.2,1)' });
    });
  };

  function paint() {
    body.classList.toggle('is-empty', !F.items.length); body.classList.toggle('is-filled', !!F.items.length);
    body.classList.toggle('is-searching', F.active());
    const q = $('#q'); if (q && q.value !== F.q) q.value = F.q;
    if (q) q.disabled = !F.items.length;
    document.querySelectorAll('[data-folder]').forEach(b => { b.hidden = F.loaded.includes(b.dataset.folder); });
    document.querySelectorAll('[data-word]').forEach(b => b.setAttribute('aria-pressed', norm(b.dataset.word) === norm(F.q.trim())));
    look.render(F.results());
    const live = $('#live'); if (live) live.textContent = F.items.length ? F.results().length + ' items' : 'Empty';
  }
  F.paint = paint;
  F.search = (q, from = '', to = '') => { F.q = q; F.from = from; F.to = to; F.move(paint); };
  F.load = async ids => {
    ids = [].concat(ids).filter(id => !F.loaded.includes(id)); if (!ids.length) return;
    const mine = run, fresh = [];
    F.q = F.from = F.to = '';
    ids.forEach(id => { const f = FOLDERS[id]; F.loaded.push(id); f.items.forEach(d => { const i = { ...d, tags: [...d.tags], folder: f, src: f.dir + (d.poster || d.file), clip: f.dir + d.file, ratio: 1.5, tagged: false }; i.el = tile(i); fresh.push(i); }); });
    F.items.push(...fresh); F.scanning = true; body.classList.add('is-scanning');
    F.move(paint);
    await wait(180);
    for (const i of fresh) { if (mine !== run) return; i.tagged = true; i.el.classList.remove('wait'); look.tagged?.(i); if (!quiet) await wait(Math.max(18, 900 / fresh.length)); }
    if (fresh.some(i => !i.tagged) || F.items.some(i => !i.tagged)) return;
    F.scanning = false; body.classList.remove('is-scanning'); paint();
  };
  F.clear = () => { run++; F.items.forEach(i => i.el.remove()); F.items = []; F.loaded = []; F.q = F.from = F.to = ''; F.scanning = false; body.classList.remove('is-scanning'); paint(); };

  /* folders: drag anywhere, or press */
  function wire(b) {
    let moved = false;
    b.addEventListener('pointerdown', e => {
      if (e.button) return; moved = false; const x = e.clientX, y = e.clientY, r = b.getBoundingClientRect(); let g;
      b.setPointerCapture(e.pointerId);
      const mv = ev => {
        if (!g) { if (Math.hypot(ev.clientX - x, ev.clientY - y) < 6) return; moved = true; g = b.cloneNode(true); g.classList.add('ghost'); g.removeAttribute('data-folder'); g.style.cssText += `;width:${r.width}px;height:${r.height}px;margin:0`; b.parentNode.append(g); b.classList.add('lift'); body.classList.add('is-dragging'); }
        g.style.transform = `translate(${r.left + ev.clientX - x}px,${r.top + ev.clientY - y}px)`;
      };
      const up = ev => {
        ['pointermove', 'pointerup', 'pointercancel'].forEach((t, n) => b.removeEventListener(t, n ? up : mv));
        g?.remove(); b.classList.remove('lift'); body.classList.remove('is-dragging');
        if (g && ev.type === 'pointerup' && Math.hypot(ev.clientX - x, ev.clientY - y) > 50) F.load(b.dataset.folder);
      };
      b.addEventListener('pointermove', mv); b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up);
    });
    b.addEventListener('click', () => { if (!moved) F.load(b.dataset.folder); moved = false; });
  }
  ['dragover', 'drop'].forEach(t => addEventListener(t, e => e.preventDefault()));

  /* picture view */
  const dlg = document.createElement('dialog');
  dlg.innerHTML = '<div class="v-pic"></div><div class="v-info"><h2></h2><div class="v-tags"></div><form class="v-add"><input maxlength="40" placeholder="Add a tag" aria-label="Add a tag"><button>Add</button></form><p class="v-meta"></p></div><button class="v-close" type="button" aria-label="Close"><svg viewBox="0 0 16 16"><path d="M1 1l14 14M15 1L1 15"/></svg></button>';
  body.append(dlg);
  let cur;
  const tags = () => { dlg.querySelector('.v-tags').innerHTML = cur.tags.map((t, n) => `<span><button type="button" data-t="${n}">${esc(t)}</button><button type="button" class="x" data-x="${n}" aria-label="Remove ${esc(t)}">×</button></span>`).join(''); };
  F.day = i => i.date ? new Date(i.date + 'T12:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '';
  F.credit = i => { const c = (window.FINDER_CREDITS || {})[i.file]; return c ? `<a href="${esc(c.url)}" target="_blank" rel="noopener" style="color:inherit">${esc(c.by)}</a>, ${esc(c.license)}` : ''; };
  F.open = i => {
    cur = i; dlg.querySelector('h2').textContent = i.title; tags();
    dlg.querySelector('.v-pic').innerHTML = i.video ? `<video src="${i.clip}" poster="${i.src}" muted loop autoplay playsinline controls></video>` : `<img src="${i.src}" alt="${esc(i.title)}">`;
    dlg.querySelector('.v-meta').innerHTML = [esc(i.folder.name), F.day(i), F.credit(i)].filter(Boolean).join('<br>');
    dlg.showModal(); dlg.querySelector('.v-close').focus();
  };
  F.addTag = (i, t) => { t = t.trim().toLowerCase().replace(/\s+/g, ' '); if (t && !i.tags.some(x => norm(x) === norm(t))) { i.tags.push(t); learn(t); } paint(); };
  dlg.onclose = () => { dlg.querySelector('.v-pic').innerHTML = ''; };
  dlg.onclick = e => {
    const b = e.target.closest('button');
    if (e.target === dlg || b?.className === 'v-close') return dlg.close();
    if (b?.dataset.x) { cur.tags.splice(b.dataset.x, 1); tags(); paint(); }
    if (b?.dataset.t) { const t = cur.tags[b.dataset.t]; dlg.close(); F.search(t); }
  };
  dlg.querySelector('form').onsubmit = e => { e.preventDefault(); const n = e.target.firstChild; F.addTag(cur, n.value); n.value = ''; tags(); };

  F.start = l => {
    look = l;
    document.querySelectorAll('[data-folder]').forEach(b => { const f = FOLDERS[b.dataset.folder]; b.type = 'button'; b.innerHTML = `<b>${f.name}</b><span>${f.items.length}</span>`; b.setAttribute('aria-label', `Add ${f.name}, ${f.items.length} items`); wire(b); });
    document.addEventListener('click', e => { const w = e.target.closest('[data-word]'); if (w) F.search(norm(F.q.trim()) === norm(w.dataset.word) ? '' : w.dataset.word); if (e.target.closest('[data-clear]')) F.clear(); });
    const q = $('#q'); let t;
    q.addEventListener('input', () => { look.typing?.(q.value); clearTimeout(t); t = setTimeout(() => F.search(q.value, F.from, F.to), 130); });
    q.addEventListener('keydown', e => { if (e.key === 'Escape') F.search(''); });
    addEventListener('resize', paint);
    paint();
    const p = new URLSearchParams(location.search);
    if (p.has('fill')) F.load(p.get('fill') ? p.get('fill').split(',') : ['ocean', 'travel', 'misc']).then(() => { if (p.get('q')) F.search(p.get('q')); });
  };
  F.fill = () => F.load(['ocean', 'travel', 'misc']);
})();
