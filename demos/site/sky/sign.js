/* The SkyBoard sign in the browser: screens.cpp, scenes.cpp, popups.cpp and game.cpp (Red-Eye)
   carried over to JavaScript so the page draws what the real panel draws. */
window.Sign = (() => {
  const W = 64, H = 32, buf = new Array(W * H).fill(null);
  const { round, trunc, abs, sin, cos, min, max, PI } = Math;
  const lim = (v, a, b) => v < a ? a : v > b ? b : v;
  const rgb = (r, g, b) => { r = lim(r | 0, 0, 255); g = lim(g | 0, 0, 255); b = lim(b | 0, 0, 255); return `rgb(${r & 0xF8},${g & 0xFC},${b & 0xF8})`; };
  const WHITE = rgb(255, 255, 255), GRAY = rgb(130, 130, 140), DIM = rgb(60, 60, 70), RED = rgb(255, 0, 0), GREEN = rgb(0, 255, 0),
        ORANGE = rgb(255, 160, 0), CYAN = rgb(0, 255, 255), YELLOW = rgb(255, 255, 0), BLUE = rgb(14, 165, 233);

  /* ---- drawing, as in Adafruit GFX ---- */
  const dot = (x, y, c) => { x |= 0; y |= 0; if (x >= 0 && x < W && y >= 0 && y < H) buf[y * W + x] = c; };
  const rect = (x, y, w, h, c) => { x |= 0; y |= 0; for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) dot(x + i, y + j, c); };
  const hline = (x, y, w, c) => rect(x, y, w, 1, c);
  const line = (x0, y0, x1, y1, c) => { const n = max(abs(x1 - x0), abs(y1 - y0)) || 1; for (let i = 0; i <= n; i++) dot(round(x0 + (x1 - x0) * i / n), round(y0 + (y1 - y0) * i / n), c); };
  const circle = (cx, cy, r, c) => { for (let a = 0, n = max(8, r * 8); a < n; a++) dot(cx + round(cos(a / n * 2 * PI) * r), cy + round(sin(a / n * 2 * PI) * r), c); };
  const roundRect = (x, y, w, h, r, c, fill) => {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const dx = max(r - i, i - (w - 1 - r), 0), dy = max(r - j, j - (h - 1 - r), 0);
      if (dx + dy > r) continue;
      if (fill || i === 0 || j === 0 || i === w - 1 || j === h - 1 || dx + dy === r && (dx || dy)) dot(x + i, y + j, c);
    }
  };

  /* ---- the two fonts (fonts.cpp) ---- */
  const G5 = [];
  for (let ch = 0; ch < 128; ch++) {
    let cols = [0, 0, 0, 0, 0];
    if (ch === 3) cols = [0x1c, 0x3e, 0x7c, 0x3e, 0x1c];
    else if (ch === 24) cols = [0x04, 0x02, 0x7f, 0x02, 0x04];
    else if (ch === 25) cols = [0x10, 0x20, 0x7f, 0x20, 0x10];
    else if (ch === 26) cols = [0x08, 0x08, 0x2a, 0x1c, 0x08];
    else if (ch >= 32 && ch < 127) cols = FONT5X7.slice((ch - 32) * 5, (ch - 31) * 5);
    const on = cols.map((b, i) => b ? i : -1).filter(i => i >= 0);
    G5[ch] = on.length ? { cols, first: on[0], w: on[on.length - 1] - on[0] + 1 } : { cols, first: 0, w: 2 };
  }
  const codes = s => [...s].map(ch => ch.charCodeAt(0) & 0x7F);
  const w5 = s => max(0, codes(s).reduce((a, c) => a + G5[c].w + 1, -1));
  const text5 = (x, y, s, color, k = 1) => {
    for (const c of codes(s)) {
      const g = G5[c];
      for (let i = 0; i < g.w; i++) for (let j = 0; j < 8; j++) if (g.cols[g.first + i] >> j & 1) rect(x + i * k, y + j * k, k, k, color);
      x += (g.w + 1) * k;
    }
    return x;
  };
  const tinyW = s => max(0, codes(s).reduce((a, c) => a + (c >= 32 && c < 127 ? TT_GLYPHS[c - 32][3] : 0), -1));
  const tiny = (x, y, s, color) => {
    for (const c of codes(s)) {
      if (c < 32 || c > 126) continue;
      const [off, w, h, adv, xo, yo] = TT_GLYPHS[c - 32];
      let bit = 0, byte = 0;
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
        if (!(bit++ & 7)) byte = TT_BITS[off + ((bit - 1) >> 3)];
        if (byte & 0x80) dot(x + xo + i, y + 5 + yo + j, color);
        byte <<= 1;
      }
      x += adv;
    }
    return x;
  };
  const c5 = (y, s, c) => text5(trunc((W - w5(s)) / 2), y, s, c);
  const cT = (y, s, c) => tiny(trunc((W - tinyW(s)) / 2), y, s, c);

  /* ---- plane pages (screens.cpp) ---- */
  const whoX = (two, w) => min(max(19, trunc((two - w) / 2)), max(19, W - 2 - w));
  const whoLine = (y, s, c) => w5(s) <= W - 21 ? text5(whoX(83, w5(s)), y, s, c) : tiny(whoX(83, tinyW(s)), y + 2, s, c);
  const logo = icao => (LOGOS[icao] || []).forEach((v, i) => { if (v & 0xC618) dot(2 + i % 16, 4 + trunc(i / 16), rgb((v >> 8) & 0xF8, (v >> 3) & 0xFC, (v << 3) & 0xF8)); });
  function who(p) {
    if (p.special) {
      const mil = p.special === 'military';
      roundRect(2, 4, 13, 13, 2, mil ? rgb(90, 150, 50) : rgb(255, 170, 0), true);
      const icon = mil ? [0x10, 0x10, 0x38, 0x1ff, 0xfe, 0x7c, 0x6c, 0xc6, 0x82] : [0x10, 0x10, 0x38, 0xfe, 0x1ff, 0x38, 0x10, 0x38, 0x7c];
      icon.forEach((row, j) => { for (let i = 0; i < 9; i++) if (row >> (8 - i) & 1) dot(4 + i, 6 + j, mil ? WHITE : '#000'); });
      whoLine(2, p.flight, mil ? rgb(140, 230, 90) : rgb(255, 190, 40));
      whoLine(10, mil ? 'Military' : 'Private', WHITE);
      tiny(whoX(81, tinyW(p.extra)), 18, p.extra, GRAY);
      tiny(2, 25, p.plane, WHITE);
      return;
    }
    logo(p.icao);
    whoLine(2, p.flight, p.color);
    whoLine(10, p.from + '\x1a' + p.to, WHITE);
    tiny(whoX(81, tinyW(p.name)), 18, p.name, GRAY);
    tiny(2, 25, p.plane, WHITE);
  }
  function stat(y, arrow, ac, num, unit, gap) {
    const aw = arrow ? 6 : 0, w = aw + w5(num) + (unit ? 1 + gap + tinyW(unit) : 0), x = trunc((85 - w) / 2);
    if (arrow) text5(x, y, arrow, ac);
    const end = text5(x + aw, y, num, WHITE);
    if (unit) tiny(end + gap, y + 2, unit, GRAY);
  }
  function where(p) {
    const cx = 11, cy = 16, R = 9, a = p.bearing * PI / 180;
    circle(cx, cy, R, WHITE);
    dot(cx, cy - R, RED);
    const tx = cx + round(sin(a) * (R - 1)), ty = cy - round(cos(a) * (R - 1));
    line(cx, cy, tx, ty, RED);
    for (const side of [-1, 1]) { const h = a + PI + side * .6; line(tx, ty, tx + round(sin(h) * 3), ty - round(cos(h) * 3), RED); }
    dot(cx, cy, WHITE);
    stat(2, 0, 0, p.mi.toFixed(1), 'mi', 1);
    stat(12, p.rate > 300 ? '\x18' : p.rate < -300 ? '\x19' : 0, p.rate > 0 ? GREEN : ORANGE, String(p.alt), 'ft', 1);
    stat(22, 0, 0, String(p.kt), 'kt', 4);
  }
  function fun(p, today) {
    const [a, b] = p.rate > 500 ? ['Climbing', `${p.rate} ft/m`] : p.rate < -500 ? ['Descending', `${-p.rate} ft/m`] : ['Flying at', `${p.alt} ft`];
    const edge = (y, s, c) => w5(s) <= W - 4 ? text5(2, y, s, c) : tiny(2, y + 2, s, c);
    edge(2, a, WHITE); edge(10, b, p.color);
    if (p.tag) tiny(2, 19, p.tag, rgb(0, 255, 255));
    tiny(2, 25, `${today} planes today`, GRAY);
  }
  function clock() {
    const d = new Date(), t = `${d.getHours() % 12 || 12}:${String(d.getMinutes()).padStart(2, '0')}`, ap = d.getHours() < 12 ? 'AM' : 'PM';
    tiny(trunc((66 - tinyW('Skies clear')) / 2), 3, 'Skies clear', CYAN);
    const x = text5(trunc((66 - w5(t) * 2 - tinyW(ap)) / 2), 14, t, WHITE, 2);
    tiny(x, 23, ap, WHITE);
  }
  function note(s, ms) {
    hline(0, 3, W, rgb(46, 178, 234)); hline(0, 28, W, rgb(66, 192, 255));
    const w = w5(s) * 2;
    if (w <= W - 2) return text5(trunc((W - w) / 2), 9, s, WHITE, 2);
    const cycle = w + 32;
    for (let x = W - trunc(ms / 36); x < W; x += cycle) if (x + w > 0) text5(x, 9, s, WHITE, 2);
  }

  /* ---- takeoff scenes (scenes.cpp) ---- */
  const PLANE_A = ['.TTT', '.TTTT', '..TTTT', '..TTTTT', '...TTTTT', '...WWWWWWWWWWWWWWWWWWWWWWWWW', '...WWWWWkWkWkWkWkWkWkWkWkWWkkW', '...WWWWWWWWWWWWWWWWWWWWWWWWWWW', '...RRRRRRRRRRRRRRRRRRRRRRRRR', '...............gggggggg', '.............gggggggGGG', '...........ggggg'];
  const CLIMB = ['..............WB', '...........BBBBB', 'T.......BBBBBBB.', 'TT...BBBBBBBRR..', 'TTBBBBBBBRRR....', 'BBBBBRRRGG......', '.RRRR...........'];
  const PAL = { W: rgb(228, 228, 230), B: rgb(228, 228, 230), R: rgb(150, 150, 155), k: rgb(70, 80, 100), g: rgb(175, 175, 180), G: rgb(110, 110, 120) };
  const planeArt = (rows, x, y, tail, k) => rows.forEach((r, j) => [...r].forEach((ch, i) => { const c = ch === 'T' ? tail : PAL[ch]; if (c) rect(x + i * k, y + j * k, k, k, c); }));
  const CLOUDS = [[0, 3, 11], [14, 15, 8], [27, 7, 13, 1], [40, 18, 9], [52, 2, 10], [66, 11, 14, 1], [80, 19, 8, 1]];
  function clouds(ms) {
    for (const near of [0, 1]) for (const [cx, y, w, n = 0] of CLOUDS) {
      if (n !== near) continue;
      const x = ((cx - trunc(ms * (near ? 7 : 3) / 1000)) % 94 + 94) % 94 - 20, c = near ? rgb(120, 125, 140) : rgb(60, 64, 80);
      hline(x + 2, y, w - 4, c); hline(x + 1, y + 1, w - 2, c); rect(x, y + 2, w, (near ? 5 : 3) - 2, c);
    }
  }
  function takeoff(p, ms) {
    const top = () => { tiny(1, 1, p.flight, rgb(235, 235, 235)); const r = `${p.from}>${p.to}`; tiny(W - 1 - tinyW(r), 1, r, BLUE); };
    const runway = () => hline(0, 26, W, rgb(110, 110, 110));
    if (ms < 1200) { runway(); planeArt(PLANE_A, 2, 14, p.color, 1); top(); return cT(8, 'AT THE GATE', rgb(255, 215, 0)); }
    ms -= 1200;
    if (ms < 2800) {
      const t = ms / 2800; let x, y, up = false;
      if (t < .55) { const q = t / .55; x = 2 + 26 * q * q; y = 14; }
      else { const q = (t - .55) / .45; x = 28 + 50 * q; y = 14 - 34 * q * q - 4 * q; up = q > .12; }
      runway();
      up ? planeArt(CLIMB, round(x), round(y) - 2, p.color, 2) : planeArt(PLANE_A, round(x), round(y), p.color, 1);
      if (t > .6) { if (trunc(ms / 250) % 4) cT(3, 'LIFTOFF!', WHITE); } else top();
      return;
    }
    ms -= 2800;
    clouds(ms);
    planeArt(PLANE_A, 16, 6 + round(sin(ms / 600)), p.color, 1);
    tiny(1, 26, 'CLIMBING', rgb(230, 230, 230));
    const alt = 'FL350'; tiny(W - 1 - tinyW(alt), 26, alt, BLUE);
  }

  /* ---- private jet pop-up (popups.cpp), ranked Legendary ---- */
  const BIZJET = ['TTT...................', '.TTT..................', '..TTWWWWWWWWWWWWWWW...', 'EEEWWkkWkWkWkWkWWWWkk.', 'EEE.RRRRRRRRRRRRRRRRRR', '...........gggg.......', '.........gggg.........'];
  const c01 = t => lim(t, 0, 1), outC = t => 1 - (1 - c01(t)) ** 3, inQ = t => c01(t) ** 2,
        back = t => { const u = c01(t) - 1; return 1 + u * u * (2.9 * u + 1.9); };
  function popup(ms) {
    const accent = rgb(255, 200, 60);
    if (ms < 450) { const r = trunc(3 + 38 * outC(ms / 450)); circle(32, 16, r, accent); circle(32, 16, r - 1, accent); if (r > 8) { const f = trunc(255 * (1 - ms / 450)); circle(32, 16, r - 7, rgb(f, f, f)); } }
    const w = 22, cx = 21, x = round(-w + (cx + w) * outC((ms - 300) / 1300) + 3 * c01((ms - 1600) / 2400) + 68 * inQ((ms - 5800) / 700));
    const y = 13 + round(sin(ms / 380));
    if (x > 0) hline(0, y + 3, x, rgb(70, 70, 74));
    const col = { T: rgb(255, 185, 30), W: rgb(235, 235, 240), k: rgb(60, 75, 110), R: rgb(160, 160, 170), E: rgb(80, 80, 90), g: rgb(190, 190, 200) };
    BIZJET.forEach((row, j) => [...row].forEach((ch, i) => col[ch] && dot(x + i, y + j, col[ch])));
    const title = 'PRIVATE JET';
    text5(trunc((W - w5(title)) / 2), round(-9 + 10 * back((ms - 250) / 700)), title, accent);
    // the rank shimmers between orange and gold, with three sparkles either side
    const gold = rgb(255, trunc(120 + 92 * (.5 + .5 * sin(ms / 180))), 0);
    const rank = 'LEGENDARY', rw = tinyW(rank) + 6, rx = trunc((W - rw) / 2), ry = round(33 - 8 * back((ms - 1300) / 600));
    tiny(rx + 3, ry + 1, rank, gold);
    for (let s = 0; s < 3; s++) {
      if ((trunc(ms / 150) + s * 2) % 4 === 0) continue;
      const dx = 3 + s * 4, dy = s % 2 ? 1 : 5;
      for (const [sx, sy] of [[rx - dx, ry + dy], [rx + rw - 1 + dx, ry + 6 - dy]]) {
        dot(sx, sy, gold);
        if (!s) { dot(sx - 1, sy, gold); dot(sx + 1, sy, gold); dot(sx, sy - 1, gold); dot(sx, sy + 1, gold); }
      }
    }
  }

  /* ---- what the sign is showing ---- */
  const color = { AAL: rgb(170, 190, 215), SWA: rgb(255, 185, 30), DAL: rgb(230, 40, 60) };
  const PLANES = [
    { icao: 'AAL', flight: 'AA742', from: 'ORD', to: 'DFW', name: 'American', plane: 'Boeing 737-800', mi: 2.4, alt: 6800, kt: 276, bearing: 45, rate: 1200 },
    { icao: 'SWA', flight: 'WN1707', from: 'LAX', to: 'ORD', name: 'Southwest', plane: 'Boeing 737 MAX 8', mi: 3.1, alt: 4200, kt: 210, bearing: 265, rate: -900 },
    { icao: 'DAL', flight: 'DL884', from: 'ATL', to: 'ORD', name: 'Delta', plane: 'Airbus A321', mi: 4.8, alt: 9100, kt: 301, bearing: 100, rate: -700 }
  ];
  PLANES.forEach(p => p.color = color[p.icao]);
  const JET = { special: 'private', flight: 'N650GX', extra: 'Built 2019', plane: 'Gulfstream G650', mi: 1.8, alt: 9000, kt: 260, bearing: 310, rate: 1800, color: rgb(255, 190, 40), tag: 'LEGENDARY' };
  const APP_COLORS = ['#ff3b30', '#ff9500', '#ffcc00', '#34c759', '#32d2ff', '#0a84ff', '#bf5af2', '#ffffff'];
  const state = { mode: 'plane', plane: PLANES[0], since: performance.now(), text: '', art: '', on: true };
  const set = (mode, extra = {}) => Object.assign(state, { mode, since: performance.now() }, extra);

  /* ---- Red-Eye (game.cpp) ---- */
  const game = (() => {
    const UP = 1, DOWN = 2, LEFT = 4, RIGHT = 8, FIRE = 16, PLAY = 1, OVER = 2;
    const SHIP = ['R..........', 'RR.........', 'WWWWWWWWcc.', 'WWWWWWWWWWW', '...RRRR....'];
    const ART = {
      rubble: ['.aaa.', 'aabaa', 'abaaa', 'aaaab', '.baa.'], pebble: ['.aa', 'aba', 'aa.'], icicle: ['..iii.', 'wwiiii', '..iii.'], bolt: ['ss...', 'sssss', 'ss...'],
      spark: ['o.y.o', '.yyy.', 'yywyy', '.yyy.', 'o.y.o'], jelly: ['.ppp.', 'ppwpp', 'qpppq', 'q.q..', '..q.q'], pinger: ['..r..', '..s..', '.sss.', 'snnns', '.sss.'],
      ringlet: ['..ggg..', '.ggggg.', 'yyyyyyy', '.ddddd.', '..ddd..'], star: ['..k..', 'kkkkk', '.kwk.', '.k.k.']
    };
    const [RUBBLE, PEBBLE, ICICLE, BOLT, SPARK, JELLY, PINGER, RINGLET, STAR, BOSSK] = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];
    const FOE = [['rubble', 5, 5, .5, 1, 1, 15, 'a'], ['pebble', 3, 3, .7, 99, 1, 10, 'a'], ['icicle', 6, 3, 1.2, 1, 1, 15, 'i'], ['bolt', 5, 3, .75, 2, 1, 25, 's'],
      ['spark', 5, 5, .45, 2, 1, 25, 'y'], ['jelly', 5, 5, .5, 3, 1, 30, 'p'], ['pinger', 5, 5, .6, 5, 2, 50, 's'], ['ringlet', 7, 5, .35, 6, 3, 60, 'g'], ['star', 5, 4, .6, 7, 1, 50, 'k']]
      .map(([art, w, h, speed, from, hp, pts, dust]) => ({ art: ART[art], w, h, speed, from, hp, pts, dust }));
    const BOSS = [['OLD FROSTBITE', 13, 13, 45, 90, 200, 255], ['LOST SIGNAL', 15, 23, 45, 255, 190, 40], ['CINDER MOON', 19, 19, 42, 255, 110, 30], ['THE HUNGRY DARK', 11, 11, 44, 200, 80, 255]]
      .map(([name, w, h, home, r, g, b]) => ({ name, w, h, home, r, g, b }));
    const COL = { W: WHITE, w: WHITE, R: rgb(255, 30, 30), c: rgb(70, 150, 255), a: rgb(165, 125, 95), b: rgb(100, 72, 60), i: rgb(110, 215, 255), y: rgb(255, 215, 50), o: rgb(255, 130, 20),
      r: rgb(255, 50, 60), p: rgb(200, 90, 255), q: rgb(120, 50, 200), g: rgb(90, 255, 130), d: rgb(30, 140, 70), s: rgb(165, 170, 195), n: rgb(40, 90, 230), k: rgb(255, 90, 190) };
    const pool = n => Array.from({ length: n }, () => ({}));
    const en = pool(16), mine = pool(14), theirs = pool(16), bits = pool(36);
    let phase = 0, score = 0, wave = 0, rank = 0, shots = 0, booms = 0, hurts = 0, picks = 0, input = 0, heard = 0;
    let pl, pick = {}, toSpawn, spawnIn, banner, overFrames, cheer, cheerText = '', laneY = 0, laneV = 0, frameNo = 0, player = 'YOU', top = [];
    try { top = JSON.parse(localStorage.getItem('redeyeTop')) || []; } catch {}

    const rnd = (a, b) => a + (b - a) * Math.random();
    const bossKind = () => (trunc(wave / 4) + 3) % 4, bossWave = () => wave % 4 === 0;
    const wOf = e => e.kind === BOSSK ? BOSS[bossKind()].w : FOE[e.kind].w, hOf = e => e.kind === BOSSK ? BOSS[bossKind()].h : FOE[e.kind].h;
    const hidden = e => e.kind === STAR && e.t % 70 > 44;
    const moonGap = e => { const k = e.t % 125; return k < 70 ? 0 : 3 * sin((k - 70) * PI / 55); };
    const laserOn = e => { const k = e.t % 135; return k >= 92 && k < 126; };
    const laserAt = (e, x) => laneY + (e.y + 11 - laneY) * x / max(1, e.x);
    const sprite = (rows, x, y, white) => rows.forEach((r, j) => [...r].forEach((ch, i) => ch !== '.' && dot(x + i, y + j, white ? WHITE : COL[ch])));

    const burst = (x, y, col, n) => { for (const b of bits) { if (!n) break; if (b.life) continue; Object.assign(b, { life: trunc(rnd(7, 16)), x, y, vx: rnd(-1.1, 1.1), vy: rnd(-1.1, 1.1), col }); n--; } };
    const put = (list, v) => { const s = list.find(s => !s.on); if (s) Object.assign(s, v, { on: true }); };
    const enemyShot = (x, y, vx, vy) => put(theirs, { x, y, vx, vy });
    const aimed = (x, y, speed, spread) => enemyShot(x, y, -speed, lim((pl.y + 2 - y) / max(12, x - pl.x) * speed, -.6, .6) + spread);
    function addEnemy(kind, x, y) {
      const e = en.find(e => !e.on); if (!e) return null;
      Object.assign(e, { on: true, kind, x, y, base: y, ph: rnd(0, 6.28), vx: 0, vy: 0, hp: 0, max: 0, t: 0, flash: 0 });
      if (kind !== BOSSK) { e.vx = -FOE[kind].speed * (1 + min(wave, 14) * .04); e.hp = e.max = FOE[kind].hp; }
      return e;
    }
    function nextWave() { wave++; banner = bossWave() ? 65 : 45; spawnIn = banner; toSpawn = bossWave() ? 1 : min(8 + 3 * wave, 36); }
    function start(name) {
      player = name || 'YOU';
      [...en, ...mine, ...theirs].forEach(o => o.on = false); bits.forEach(b => b.life = 0);
      pick.on = false; overFrames = cheer = frameNo = score = wave = rank = 0;
      pl = { x: 4, y: 15, cool: 0, safe: 60, twin: 0, shield: 0, lives: 3 };
      nextWave(); phase = PLAY;
    }
    function spawn() {
      if (bossWave()) {
        const b = BOSS[bossKind()], e = addEnemy(BOSSK, 66, 19 - trunc(b.h / 2));
        if (!e) return;
        e.hp = min(16 + 3 * wave, 64);
        if (bossKind() === 2) e.hp = trunc(e.hp * 3 / 5);
        e.max = e.hp; return;
      }
      const can = []; for (let k = 0; k < BOSSK; k++) if (wave >= FOE[k].from) can.push(k);
      const k = Math.random() < .25 ? can[can.length - 1] : can[trunc(Math.random() * can.length)];
      const room = k === JELLY ? 4.5 : 0;
      addEnemy(k, 65, rnd(7 + room, 32 - FOE[k].h - room));
    }
    function save() {
      if (!score) return;
      let at = 0; while (at < 5 && top[at] && top[at].score >= score) at++;
      if (at >= 5) return;
      top.splice(at, 0, { name: player, score }); top.length = min(top.length, 5); rank = at + 1;
      try { localStorage.setItem('redeyeTop', JSON.stringify(top)); } catch {}
    }
    function hurt() {
      if (pl.safe > 0 || pl.shield > 0 || !pl.lives) return;
      hurts++; burst(pl.x + 5, pl.y + 2, rgb(255, 140, 0), 14);
      pl.lives--; pl.twin = 0; pl.safe = 70;
      if (!pl.lives) { phase = OVER; overFrames = 0; save(); }
    }
    const overlap = (ax, ay, aw, ah, bx, by, bw, bh) => ax < bx + bw && bx < ax + aw && ay < by + bh && by < ay + ah;
    const hitsShip = (x, y, w, h) => overlap(x, y, w, h, pl.x + 1, pl.y + 1, 9, 3);

    function stepBoss(e) {
      const b = BOSS[bossKind()], mid = 19 - trunc(b.h / 2);
      if (!e.t) { e.x -= .6; if (e.x <= b.home) { e.x = b.home; e.t = 1; } return; }
      e.t++;
      if (bossKind() === 0) {
        const k = e.t % 170;
        if (k < 75) {
          e.x += (b.home - e.x) * .1; e.y += (mid + 5 * sin(e.t * .06) - e.y) * .15;
          if (k === 25 || k === 55) for (let i = -1; i <= 1; i++) aimed(e.x - 1, e.y + 6, 1, i * .2);
          laneY = lim(pl.y - 4, 7, 32 - b.h);
        } else if (k < 100) { e.y += (laneY - e.y) * .2; e.x = b.home + ((trunc(k / 2)) & 1 ? 1 : -1); }
        else if (k < 124) e.x = max(-2, e.x - 2.2);
        else { if (k === 124) { enemyShot(20, 9, -.7, .1); enemyShot(34, 28, -.7, -.1); } e.x = min(b.home, e.x + 1.3); }
      } else if (bossKind() === 1) {
        const k = e.t % 135;
        e.y = mid + sin(e.t * .05);
        if (k === 15 || k === 35 || k === 55) aimed(e.x - 2, e.y + 11, 1.1, 0);
        if (k === 62) { const t = Math.random() < .5; laneY = t ? 8 : 30; laneV = t ? .36 : -.36; }
        if (laserOn(e)) { laneY += laneV; for (let x = trunc(pl.x) + 2; x < pl.x + 10; x += 3) if (hitsShip(x, laserAt(e, x), 1, 2)) { hurt(); break; } }
      } else if (bossKind() === 2) {
        const k = e.t % 125;
        e.y = mid;
        if (k === 85 || k === 102) for (let i = -2; i <= 2; i++) enemyShot(e.x + 2, e.y + 9, -.95, i * .2 + (k === 85 ? 0 : .1));
      } else {
        e.y = mid + 3 * sin(e.t * .03);
        if (e.t % 190 < 130) { pl.x += .34; pl.y += lim((e.y + 3 - pl.y) * .04, -.25, .25); }
        if (e.t % 42 === 0) { const r = addEnemy(e.t % 126 === 0 ? RUBBLE : PEBBLE, e.x - 2, e.y + 4); if (r) { r.vx = -1; r.vy = lim((pl.y - r.y) / 45, -.4, .4) + rnd(-.15, .15); } }
      }
    }
    function stepFoe(e) {
      e.t++; e.x += e.vx; e.y += e.vy;
      if (e.kind === BOLT && e.t % 15 === 1) e.vy = trunc(e.t / 15) & 1 ? .5 : -.5;
      if (e.kind === SPARK && e.x < 36) e.vx = -1.7;
      if (e.kind === JELLY) { e.ph += .12; e.y = e.base + 4.5 * sin(e.ph); }
      if (e.kind === PINGER) {
        if (e.t < 1000 && e.x < 47) { e.t = 1000; e.vx = 0; }
        if (e.t === 1015 || e.t === 1045) aimed(e.x - 1, e.y + 3, 1.15, 0);
        if (e.t === 1070) e.vx = -.9;
      }
      const hi = 32 - hOf(e);
      if (e.y < 7 || e.y > hi) { e.y = lim(e.y, 7, hi); e.vy = -e.vy; }
    }
    function killed(e) {
      booms++;
      const mx = e.x + trunc(wOf(e) / 2), my = e.y + trunc(hOf(e) / 2);
      if (e.kind === BOSSK) {
        const b = BOSS[bossKind()];
        score += 500; burst(mx, my, rgb(b.r, b.g, b.b), 34);
        theirs.forEach(s => s.on = false);
        en.forEach(o => { if (o.on) { o.on = false; burst(o.x, o.y, COL.a, 2); } });
        pl.safe = max(pl.safe, 40);
      } else {
        score += FOE[e.kind].pts; burst(mx, my, COL[FOE[e.kind].dust], 8);
        if (e.kind === RUBBLE) for (const i of [-1, 1]) { const p = addEnemy(PEBBLE, e.x + 1, e.y + 1 + i); if (p) p.vy = i * .3; }
      }
      if (pick.on) return;
      const roll = trunc(Math.random() * 1000);
      if (e.kind !== BOSSK && roll >= 154) return;
      const item = e.kind === BOSSK ? (pl.lives < 5 ? 'heart' : 'twin') : roll < 91 ? 'twin' : 'shield';
      pick = { on: true, item, x: min(mx, 54), y: lim(my - 4, 7, 24) };
    }
    function fly() {
      const V = .85;
      if (input & UP) pl.y -= V; if (input & DOWN) pl.y += V; if (input & LEFT) pl.x -= V; if (input & RIGHT) pl.x += V;
      for (const k of ['safe', 'twin', 'shield', 'cool']) if (pl[k] > 0) pl[k]--;
      if (input & FIRE && !pl.cool) {
        pl.cool = 6; shots++;
        const shot = y => put(mine, { x: pl.x + 11, y, vx: 2.4, vy: 0 });
        if (pl.twin) { shot(pl.y + 1); shot(pl.y + 4); } else shot(pl.y + 3);
      }
    }
    function step() {
      frameNo++;
      if (banner > 0) banner--; if (cheer > 0) cheer--;
      if (pl.lives) fly();
      if (toSpawn > 0 && --spawnIn <= 0) { spawn(); toSpawn--; spawnIn = max(8, 22 - 2 * wave); }
      for (const s of mine) if (s.on) { s.x += s.vx; if (s.x > 64) s.on = false; }
      for (const s of theirs) if (s.on) {
        s.x += s.vx; s.y += s.vy;
        if (s.x < -3 || s.y < 6 || s.y > 31) { s.on = false; continue; }
        if (hitsShip(s.x, s.y, 2, 1)) { s.on = false; hurt(); }
      }
      if (phase !== PLAY) return;
      let any = false;
      for (const e of en) {
        if (!e.on) continue;
        any = true;
        if (e.flash) e.flash--;
        e.kind === BOSSK ? stepBoss(e) : stepFoe(e);
        if (phase !== PLAY) return;
        if (e.x < -wOf(e) && e.kind !== BOSSK) { e.on = false; continue; }
        if (hidden(e)) continue;
        const shut = e.kind === BOSSK && bossKind() === 2 && moonGap(e) < 1;
        for (const s of mine) {
          if (!s.on || !overlap(s.x, s.y, 3, 1, e.x, e.y, wOf(e), hOf(e))) continue;
          s.on = false;
          if (shut) { burst(s.x + 2, s.y, rgb(150, 150, 160), 1); continue; }
          e.hp--; e.flash = 2;
          if (e.hp > 0) continue;
          e.on = false; killed({ ...e });
          break;
        }
        if (e.on && pl.lives && hitsShip(e.x, e.y, wOf(e), hOf(e))) {
          if (pl.shield > 0 && e.kind !== BOSSK) { e.on = false; killed({ ...e }); }
          else { if (pl.safe <= 0 && e.kind !== BOSSK) e.on = false; hurt(); }
        }
        if (phase !== PLAY) return;
      }
      pl.x = lim(pl.x, 1, 36); pl.y = lim(pl.y, 7, 27);
      if (pick.on) {
        pick.x -= .4;
        if (pick.x < -9) pick.on = false;
        else if (pl.lives && overlap(pick.x, pick.y, 9, 8, pl.x, pl.y, 11, 5)) {
          pick.on = false; picks++; score += 25; cheer = 32;
          if (pick.item === 'heart') { pl.lives++; cheerText = 'EXTRA LIFE!'; }
          else if (pick.item === 'shield') { pl.shield = trunc(7000 / 33); cheerText = 'SHIELD UP!'; }
          else { pl.twin = 300; cheerText = 'TWIN SHOTS!'; }
        }
      }
      if (!toSpawn && !any) nextWave();
    }
    function drawBoss(e) {
      const b = BOSS[bossKind()], cx = round(e.x) + trunc(b.w / 2), cy = round(e.y) + trunc(b.h / 2), lit = e.flash ? 70 : 0;
      const col = (r, g, bl) => rgb(r + lit, g + lit, bl + lit);
      const disc = (n, r2, fn) => { for (let y = -n; y <= n; y++) for (let x = -n; x <= n; x++) if (x * x + y * y <= r2) fn(x, y); };
      if (bossKind() === 0) {
        for (let i = 0; i < 46; i++) { const a = (i * 37 + frameNo * 3) % 26, y = trunc(((i * 53) % 13 - 6) * (30 - a) / 30); dot(cx + 5 + a, cy + y, rgb(90 - a * 3, 210 - a * 6, 255 - a * 3)); }
        disc(6, 40, (x, y) => dot(cx + x, cy + y, x + y < -5 ? col(225, 250, 255) : (x * 3 + y * 5) % 7 ? col(100, 200, 255) : col(45, 115, 220)));
        line(cx - 5, cy - 3, cx - 3, cy - 2, rgb(255, 60, 40)); line(cx - 5, cy + 3, cx - 3, cy + 2, rgb(255, 60, 40));
      } else if (bossKind() === 1) {
        for (const side of [-1, 1]) for (let y = 4; y <= 11; y++) if (y !== 7) for (let x = -5; x <= 7; x++) dot(cx + x, cy + side * y, (x + 5) % 4 ? col(30, 70, 200) : col(110, 160, 255));
        for (let y = -3; y <= 3; y++) for (let x = -4; x <= 7; x++) dot(cx + x, cy + y, (x + y) & 3 ? col(255, 190, 40) : col(180, 110, 10));
        for (let y = -4; y <= 4; y++) dot(cx - (abs(y) > 2 ? 7 : 6), cy + y, col(205, 205, 220));
        const k = e.t % 135, hot = laserOn(e) || k > 62;
        rect(cx, cy - 1, 3, 3, hot || trunc(frameNo / 5) & 1 ? rgb(255, 40, 60) : rgb(90, 10, 20));
        if (laserOn(e)) for (let x = 0; x < e.x; x++) { const y = round(laserAt(e, x)); dot(x, y, rgb(255, 90, 110)); dot(x, y + 1, rgb(190, 10, 50)); }
        else if (k >= 64 && k < 92) for (let x = trunc(frameNo / 2) % 4; x < e.x; x += 4) dot(x, round(laserAt(e, x)), rgb(190, 30, 50));
      } else if (bossKind() === 2) {
        const gap = e.t ? moonGap(e) : 0;
        if (gap > .6) disc(6, 28, (x, y) => dot(cx + x, cy + y, x * x + y * y < 8 ? col(255, 250, 190) : col(255, 165, 30)));
        disc(9, 84, (x, y) => {
          const yy = cy + y + (y < 0 ? -1 : 1) * round(gap);
          if (yy < 6) return;
          const edge = gap > .4 && abs(y) <= 1, crack = x + trunc(y / 2) + (y & 1) === -4 || x - trunc(y / 2) === 2 && y > -7 || y === 4 && x > 1 && x < 7;
          const k = 125 - (x > 3 ? 40 : 0) - ((x * 5 + y * 3) % 7 === 0 ? 22 : 0);
          dot(cx + x, yy, edge ? rgb(255, 130, 20) : crack ? rgb(255, 75, 15) : col(k, k * 3 / 4, k * 9 / 10));
        });
      } else {
        const a0 = -(frameNo % 628) * .1;
        for (let i = 0; i < 100; i++) { const t = i / 100, r = 6 + 6 * t, a = a0 + t * 13, g = 1 - t, y = cy + round(sin(a) * r); if (y >= 6) dot(cx + round(cos(a) * r), y, col(110 + 145 * g, 30 + 130 * g * g, 230 - 110 * g)); }
        disc(5, 28, (x, y) => dot(cx + x, cy + y, e.flash ? rgb(60, 20, 90) : '#000'));
        hline(cx - 2, cy, 5, rgb(255, 150, 60)); hline(cx - 1, cy, 3, rgb(255, 240, 170));
        if (e.t % 190 < 130) for (let i = 0; i < 6; i++) { const u = ((frameNo * 2 + i * 11) % 60) / 60, y0 = 9 + i * 4; dot(16 + u * 20, y0 + (cy - y0) * u, rgb(130, 75, 200)); }
      }
    }
    function drawPick() {
      const x = round(pick.x), y = round(pick.y), blink = trunc(frameNo / 4) & 1;
      const frame = blink ? WHITE : pick.item === 'heart' ? rgb(255, 40, 120) : pick.item === 'shield' ? rgb(40, 255, 130) : rgb(255, 215, 0);
      rect(x + 1, y + 1, 7, 6, '#000'); roundRect(x, y, 9, 8, 1, frame);
      if (pick.item === 'shield') { const p = rgb(40, 255, 130); rect(x + 2, y + 2, 5, 2, p); hline(x + 3, y + 4, 3, p); dot(x + 4, y + 5, p); }
      else if (pick.item === 'heart') { const p = rgb(255, 40, 90); dot(x + 3, y + 2, p); dot(x + 5, y + 2, p); hline(x + 2, y + 3, 5, p); hline(x + 3, y + 4, 3, p); dot(x + 4, y + 5, p); }
      else { hline(x + 2, y + 2, 5, rgb(120, 240, 255)); hline(x + 2, y + 5, 5, rgb(120, 240, 255)); }
    }
    function draw(paused) {
      if (phase === OVER && overFrames > 35) {
        cT(2, 'GAME OVER', rgb(255, 165, 20)); c5(10, String(score), WHITE);
        if (rank === 1) cT(20, 'NEW BEST!', trunc(overFrames / 8) & 1 ? rgb(255, 225, 60) : rgb(0, 190, 160));
        else cT(20, `BEST ${top[0] ? top[0].score : 0}`, rgb(150, 150, 150));
        if (rank > 1) cT(26, `${player} IS NO. ${rank}`, rgb(0, 190, 160));
        return;
      }
      for (let i = 0; i < 10; i++) { const near = i % 3 === 0; dot(63 - trunc(i * 29 + frameNo * (near ? .5 : .2)) % 64, 7 + (i * 17 + 3) % 25, near ? rgb(56, 60, 88) : rgb(24, 28, 48)); }
      const boss = en.find(e => e.on && e.kind === BOSSK);
      if (boss) drawBoss(boss);
      for (const e of en) {
        if (!e.on || e.kind === BOSSK) continue;
        const x = round(e.x), y = round(e.y);
        hidden(e) ? dot(x + 2, y + 2, rgb(70, 25, 55)) : sprite(FOE[e.kind].art, x, y, e.flash);
      }
      for (const s of mine) if (s.on) hline(s.x, s.y, 3, rgb(150, 255, 235));
      for (const s of theirs) if (s.on) hline(s.x, s.y, 2, rgb(255, 230, 0));
      for (const b of bits) if (b.life) { b.life--; b.x += b.vx; b.y += b.vy; if (b.y >= 6) dot(b.x, b.y, b.col); }
      if (pick.on) drawPick();
      if (phase === PLAY && pl.lives && !(pl.safe > 0 && !(trunc(frameNo / 3) & 1))) {
        const x = round(pl.x), y = round(pl.y);
        SHIP.forEach((r, j) => [...r].forEach((ch, i) => ch !== '.' && dot(x + i, y + j, ch === 'R' ? rgb(255, 30, 30) : COL[ch])));
        if (frameNo & 2) dot(x - 1, y + 3, rgb(255, 90, 0));
        if (pl.shield > 45 || pl.shield && trunc(frameNo / 3) & 1) roundRect(x - 2, y - 2, 15, 9, 4, rgb(40, 255, 130));
      }
      for (let i = 0; i < min(pl.lives, 6); i++) rect(1 + i * 4, 1, 3, 2, rgb(255, 30, 30));
      if (boss) {
        const b = BOSS[bossKind()], full = max(1, trunc((boss.hp * 34 + boss.max - 1) / boss.max));
        roundRect(27, 0, 36, 5, 0, rgb(90, 90, 105)); rect(28, 1, 34, 3, rgb(45, 0, 8));
        rect(28, 1, full, 3, boss.flash ? WHITE : boss.hp * 4 <= boss.max ? rgb(255, 30, 30) : rgb(b.r, b.g, b.b));
      } else tiny(W - 1 - tinyW(String(score)), 0, String(score), rgb(170, 170, 170));
      if (pl.twin) hline(1, 4, max(1, trunc(pl.twin / 20)), rgb(255, 225, 60));
      if (paused) cT(14, 'PAUSED', WHITE);
      else if (banner && phase === PLAY) {
        if (bossWave()) { const b = BOSS[bossKind()]; if (trunc(banner / 6) & 1) cT(9, 'WARNING', rgb(255, 50, 50)); cT(17, b.name, rgb(b.r, b.g, b.b)); }
        else cT(14, `WAVE ${wave}`, WHITE);
      } else if (cheer && phase === PLAY) cT(25, cheerText, trunc(cheer / 4) & 1 ? WHITE : rgb(255, 215, 0));
    }
    let last = 0;
    return {
      get active() { return phase !== 0; },
      get over() { return phase === OVER; },
      frame(now) {
        const paused = now - heard > 1200;
        if (now - heard > 60000) { phase = 0; return; }
        if (now - last > 250) last = now - 33;
        let steps = 0;
        while (now - last >= 33) { last += 33; steps++; }
        for (let i = 0; i < steps; i++) { if (phase === PLAY && !paused) step(); else if (phase === OVER) { frameNo++; overFrames++; } }
        draw(paused);
      },
      /* the same text messages the phone sends the real sign over its WebSocket */
      message(m) {
        if (m[0] === 'T') return 'T' + top.map(t => `|${t.name}:${t.score}`).join('');
        heard = performance.now();
        if (m[0] === 'S') start(m.slice(1, 4));
        if (m[0] === 'I') input = +m.slice(1) & 31;
        if (m[0] === 'Q') { if (phase === PLAY) save(); phase = 0; input = 0; }
        return [phase, score, pl ? pl.lives : 0, wave, shots, booms, hurts, picks, rank].join(',');
      }
    };
  })();

  function frame(now) {
    buf.fill(null);
    const ms = now - state.since;
    if (game.active) game.frame(now);
    else if (!state.on) {}
    else if (state.mode === 'draw') [...state.art].forEach((d, i) => buf[i] = APP_COLORS[d - 1] || null);
    else if (state.mode === 'message') note(state.text, ms);
    else if (state.mode === 'clock') clock();
    else if (state.mode === 'takeoff') { if (ms > 9000) set('plane'); takeoff(PLANES[0], ms); }
    else if (state.mode === 'jet' && ms < 6500) popup(ms);
    else {
      const p = state.mode === 'jet' ? JET : state.plane, t = state.mode === 'jet' ? ms - 6500 : ms;
      [who, where, fun][trunc(t / 4000) % 3](p, 18);
    }
    return buf;
  }
  return { frame, set, state, game, PLANES };
})();
