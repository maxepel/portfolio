'use strict';
// Canvas Widget's sketches. Each one stays in its own spot beside the demo, only wobbling, until it is touched.
// Then it is weightless: it can be tossed, drifts very slowly, and never tips far enough to read upside down.
(() => {
  const room = document.querySelector('#canvas-widget .surface'), show = room?.querySelector('.widgetshow');
  if (!room || !show) return;
  const layer = room.appendChild(Object.assign(document.createElement('div'), { className: 'floats' }));
  layer.setAttribute('aria-hidden', 'true');
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const DRIFT = 6, TOSS = 260, TILT = 30;           // px a second at rest, the fastest a throw can go, degrees
  // where each sits in its column of 180 x 900: x, y, turn, size
  const SPOTS = [[2, 8, -10, .82], [34, 164, 7, .86], [2, 342, 6, .82], [34, 506, -12, .76], [2, 726, 9, .8],
    [34, 22, 8, .8], [2, 160, -9, .9], [34, 440, -7, .86], [2, 600, 11, .76], [34, 760, 6, .86],
    [8, 296, -8, .84]];
  const bits = SPOTS.map(([sx, sy, turn, k], i) => {
    const img = layer.appendChild(Object.assign(new Image(), { src: `site/art/bit-${i}.svg?v=3`, alt: '', draggable: false }));
    return { img, i, sx, sy, turn, k, x: 0, y: 0, a: turn, vx: 0, vy: 0, w: 0, free: false, held: null };
  });

  const demo = show.querySelector('iframe') || show;
  let width = 0, height = 0, walls = [];
  function measure() {
    const r = room.getBoundingClientRect(), d = demo.getBoundingClientRect(), s = show.getBoundingClientRect();
    width = r.width; height = r.height;
    // the words and the demo: what a loose sketch bounces off
    walls = [room.querySelector('.phead'), demo, ...room.querySelectorAll('.notes')].filter(Boolean).map((el) => {
      const b = el.getBoundingClientRect();
      return { l: b.left - r.left, r: b.right - r.left, t: b.top - r.top, b: b.bottom - r.top };
    });
    // in two loose columns out in the middle of each margin, mirrored about the demo
    const margin = (width - d.width) / 2, wide = Math.max(100, Math.min(190, margin - 30)), unit = wide / 180;
    const mid = Math.max(wide / 2 + 4, Math.min(width * .15, margin - wide / 2 - 16));
    for (const b of bits) {
      const right = b.i > 4;
      b.w = 160 * b.k * unit;
      const x = (right ? width - mid : mid) - wide / 2 + (b.sx - 5 * b.k) * unit;
      b.home = { x: Math.max(0, Math.min(width - b.w, x)), y: s.top - r.top + (right ? 30 : 0) + (b.sy - 22 * b.k) * unit };
      b.img.style.width = `${b.w}px`;
    }
  }

  function step(b, dt) {
    const h = b.w * 1.1;
    b.x += b.vx * dt; b.y += b.vy * dt;
    const speed = Math.hypot(b.vx, b.vy);
    if (speed > DRIFT) { const k = Math.max(DRIFT / speed, Math.exp(-dt * .6)); b.vx *= k; b.vy *= k; }
    if (b.x < 0) { b.x = 0; b.vx = Math.abs(b.vx); }
    if (b.x > width - b.w) { b.x = width - b.w; b.vx = -Math.abs(b.vx); }
    if (b.y < 0) { b.y = 0; b.vy = Math.abs(b.vy); }
    if (b.y > height - h) { b.y = height - h; b.vy = -Math.abs(b.vy); }
    for (const box of walls) {                        // one let go over a wall eases back out
      const gap = b.w * .08;
      const ways = [[b.x + b.w - gap - box.l, -1, 0], [box.r - b.x - gap, 1, 0], [b.y + h - gap - box.t, 0, -1], [box.b - b.y - gap, 0, 1]];
      if (ways.some(([deep]) => deep <= 0)) continue;
      const [deep, ox, oy] = ways.reduce((a, c) => (c[0] < a[0] ? c : a));
      if (deep > 30) { if (b.vx * ox + b.vy * oy < DRIFT * 5) { b.vx += ox * 80 * dt; b.vy += oy * 80 * dt; } continue; }
      b.x += ox * deep; b.y += oy * deep;
      if (ox) b.vx = Math.abs(b.vx) * ox;
      if (oy) b.vy = Math.abs(b.vy) * oy;
    }
  }

  function draw(b, t) {
    let { x, y, a } = b;
    if (!b.free) { x = b.home.x; y = b.home.y; a = b.turn; }
    if (!b.held && !still) { y += Math.sin(t * .9 + b.i * 2) * 4; x += Math.sin(t * .6 + b.i) * 2; a += Math.sin(t * .7 + b.i) * 3; }
    b.img.style.transform = `translate(${x}px,${y}px) rotate(${Math.max(-TILT, Math.min(TILT, a))}deg)`;
  }

  for (const b of bits) {
    b.img.addEventListener('pointerdown', (e) => {
      e.preventDefault(); e.stopPropagation();
      b.img.setPointerCapture(e.pointerId); b.img.classList.add('held');
      if (!b.free) { b.x = b.home.x; b.y = b.home.y; b.free = true; }
      b.held = { px: e.pageX, py: e.pageY, t: e.timeStamp };
      b.vx = b.vy = 0;
    });
    b.img.addEventListener('pointermove', (e) => {
      if (!b.held) return;
      const dx = e.pageX - b.held.px, dy = e.pageY - b.held.py, dt = Math.max(.008, (e.timeStamp - b.held.t) / 1000);
      b.x += dx; b.y += dy;
      b.vx = b.vx * .5 + dx / dt * .5; b.vy = b.vy * .5 + dy / dt * .5;
      b.a = Math.max(-TILT, Math.min(TILT, b.turn + b.vx * .04));
      b.held = { px: e.pageX, py: e.pageY, t: e.timeStamp };
      draw(b, e.timeStamp / 1000);
    });
    const drop = (e) => {
      if (!b.held) return;
      if (e.timeStamp - b.held.t > 120) b.vx = b.vy = 0;          // set down, not thrown
      const speed = Math.hypot(b.vx, b.vy);
      if (speed > TOSS) { b.vx *= TOSS / speed; b.vy *= TOSS / speed; }
      if (speed < DRIFT) { b.vx = DRIFT * .7; b.vy = -DRIFT * .7; }
      b.held = null; b.img.classList.remove('held');
    };
    b.img.addEventListener('pointerup', drop);
    b.img.addEventListener('pointercancel', drop);
  }

  let seen = false, last = 0;
  function frame(now) {
    const dt = Math.min(.05, (now - last) / 1000 || 0); last = now;
    for (const b of bits) { if (b.free && !b.held && !still) step(b, dt); draw(b, now / 1000); }
    if (seen) requestAnimationFrame(frame);
  }
  const lay = () => { measure(); bits.forEach((b) => draw(b, 0)); };
  new ResizeObserver(lay).observe(room);
  new ResizeObserver(lay).observe(show);
  new ResizeObserver(lay).observe(demo);
  new IntersectionObserver(([e]) => {
    const was = seen; seen = e.isIntersecting;
    if (seen && !was) { last = 0; measure(); requestAnimationFrame(frame); }
  }).observe(room);
})();
