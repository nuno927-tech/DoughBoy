"use strict";
// The four winner shows. Each one is drawn for any moment t (seconds): the
// big moment first, then it goes on calmly for as long as it is left on.
// A "Three cars on the podium", B "Big car in the garage", C "Car bursts
// through the banner", D "Racer pictures and donuts".
const GOLD = [1, .77, .19], RED = [.89, .14, .17], WARM = [1, .86, .62], COOL = [.62, .78, 1], SILVER = [.82, .87, .95], BRONZE = [.88, .53, .27];
const PLACE = [0xFFC530, 0xD3DBE6, 0xE08A46];
const PARTY = [hex(0xFFC530), hex(0xFFE58A), hex(0xE3242B), hex(0xFFFFFF), hex(0xFFC530), hex(0x2F9BFF)];
const PARTY2 = [hex(0xFFC530), hex(0xFFD65C), hex(0xE3242B), hex(0xE3242B), hex(0xF5A90F), hex(0x2F9BFF)];

const safe = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const FLAG = '<svg viewBox="0 0 24 24" width="34" height="34" fill="#ffc530"><path d="M5 3v18h2v-8h13V3zm2 2h2.4v2H7zm4.8 0h2.4v2h-2.4zm4.8 0H18v2h-1.4zM9.4 7h2.4v2H9.4zm4.8 0h2.4v2h-2.4zM7 9h2.4v2H7zm4.8 0h2.4v2h-2.4zm4.8 0H18v2h-1.4z"/></svg>';

const SIGN = 1960, AIR = 1.12; // the banner's sign: how wide, how much taller than the slab

class Show {
  // d: { top: up to three racers on the podium, rest: the others, tag }
  // racer: { name, pro, car, big (time or points), lab, rating, pic, src, body, place, out }
  constructor(st, d, box) { this.st = st; this.d = d; this.box = box; this.racers = d.top; this.n = d.top.length; this.els = []; }
  load() {
    const st = this.st, a = st.art;
    const T = st.shared ||= {}; // made once, kept for every show
    this.slabT = T.slab ||= st.tex(a.slab); this.wordT = T.word ||= st.tex(a.word); this.crowdT = T.crowd ||= st.tex(a.crowd);
    this.boardT = T.board ||= st.tex(a.board); this.shT = T.bar ||= st.tex(a.bar);
  }
  done() { this.st.free(); for (const e of this.els) e.remove(); this.els = []; }
  // ---- words and cards over the picture (a 1920x1080 page)
  el(cls, html, css) { const e = document.createElement('div'); e.className = cls; e.innerHTML = html; Object.assign(e.style, css || {}); this.box.appendChild(e); this.els.push(e); return e; }
  put(e, x, y, o = 1, s = 1) {
    const k = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) scale(${s.toFixed(3)})`, q = o.toFixed(2);
    if (e.k_ !== k) { e.k_ = k; e.style.transform = k; }
    if (e.q_ !== q) { e.q_ = q; e.style.opacity = q; e.style.visibility = o <= 0 ? 'hidden' : 'visible'; }
  }
  tagEl() { return this.el('tag', FLAG + `<span>${safe(this.d.tag)}</span>`); }
  chipEls(zoom = 1) {
    return this.d.rest.map(r => this.el(zoom < .8 ? 'chip dark tight' : 'chip dark', `<span class="n${r.out ? ' off' : ''}">${r.out ? 'OUT' : r.place || '-'}</span><img src="${r.src}"><b class="fit" data-w="250">${safe(r.name)}</b>`, { zoom }));
  }
  pro(h, css) { return `<img src="${this.st.art.pro.src}" style="height:${h}px;${css}">`; }
  // Words with data-w shrink until they fit; widths are read once.
  settle() {
    for (const f of this.box.querySelectorAll('.fit')) { let p = parseFloat(getComputedStyle(f).fontSize); f.style.width = 'max-content'; while (f.offsetWidth > +f.dataset.w && p > 12) f.style.fontSize = --p + 'px'; }
    for (const e of this.els) e.w_ = e.offsetWidth;
  }
  // The chips in one row, smaller when there are many. at(i): when each comes.
  row(list, t, at, y, x0 = 96, x1 = 1824, mid = true) {
    const gap = 18, all = list.reduce((a, c) => a + c.w_ + gap, -gap), k = Math.min(1, (x1 - x0) / all);
    let x = mid ? (x0 + x1 - all * k) / 2 : x0;
    list.forEach((c, i) => { const q = E.back(span(t, at(i), at(i) + .4)); this.put(c, x, y + (1 - k) * 60 + 100 * (1 - q), span(t, at(i), at(i) + .2), k); x += (c.w_ + gap) * k; });
  }
  // Fireworks: close together in the show, one now and then after it.
  rockets(w, first, gap, n, seed, f) {
    for (let i = 0; i < 400; i++) {
      const at = first + (i < n ? i : n + (i - n) * 4) * gap; if (at - .8 > w) break;
      if (w - at < 2.4) { const g = rng(seed * 100 + i * 7); f(i, w - at - g() * .25, g); }
    }
  }
  // Where the lamps are: a row of them over the stage.
  lamps(t, { y = 420, z = -230, n = 7, w = 1050, k = 1, cols = [WARM, RED, WARM, GOLD], len = 760, a = .16, target = null, swing = .5, size = 1 }) {
    const st = this.st;
    for (let i = 0; i < n; i++) {
      const x = (i / (n - 1) - .5) * w, c = cols[i % cols.length];
      let d;
      if (target) d = V.sub([target[0] + Math.sin(t * .7 + i * 2.1) * swing * 90, target[1], target[2]], [x, y, z]);
      else d = [Math.sin(t * .8 + i * 1.7) * swing, -1, .28 + .18 * Math.sin(t * .6 + i)];
      st.beam([x, y, z], d, len, 70 * size, 420 * size, c, a * k);
      st.sp(0, [x, y, z], 110 * size, 110 * size, c, .75 * k);
      st.sp(0, [x, y, z], 40 * size, 40 * size, [1, 1, 1], .9 * k);
    }
  }
  // The crowd in the dark, with camera flashes.
  crowd(t, { y0 = 40, h = 150, z = -900, w = 2600, k = .5, flashes = 1, seed = 4 }) {
    const st = this.st, a = [[-w / 2, y0 + h, z], [w / 2, y0 + h, z], [w / 2, y0, z], [-w / 2, y0, z]];
    st.quad(this.crowdT, a, { col: [k, k * .8, k * .82, 1] });
    const g = rng(seed);
    for (let i = 0; i < 90; i++) {
      const x = (g() - .5) * w * .95, y = y0 + h * (.12 + .75 * g()), per = 1.6 + g() * 3.5, ph = g() * per;
      const q = ((t + ph) % per) / .13;
      if (q < 1) { const s = 70 * (1 - q); st.sp(1, [x, y, z + 5], s, s, [1, 1, 1], flashes * (1 - q)); st.sp(0, [x, y, z + 5], s * 1.4, s * 1.4, [.8, .9, 1], .7 * flashes * (1 - q)); }
    }
    st.flush({ depth: false });
  }
  // The lit board that runs round the arena, in front of the crowd.
  board(t, { z, y0 = 0, h = 40, w = 2200, k = 1 }) {
    const st = this.st;
    for (const i of [-1, 0, 1]) { const x = i * w / 2 + ((t * 26) % (w / 2)); st.quad(this.boardT, [[x - w / 4, y0 + h, z], [x + w / 4, y0 + h, z], [x + w / 4, y0, z], [x - w / 4, y0, z]], { col: [k, k, k, 1] }); }
  }
  // The slab and its word as one picture, for when the word has landed: only
  // the part the page shows (SIGN wide), with a little air above and below.
  sign(slab, word, h, H, dx = 0, dy = 0) {
    const W = SIGN, w = 2048, q = h > 250 ? 512 : 256, [c, g] = canvas(w, q), kx = w / W, ky = q / (h * AIR), cut = slab.width * W / 2400, u = H * word.width / word.height;
    g.imageSmoothingQuality = 'high';
    g.drawImage(slab, (slab.width - cut) / 2, 0, cut, slab.height, 0, h * (AIR - 1) / 2 * ky, w, h * ky);
    g.drawImage(word, (W / 2 + dx - u / 2) * kx, (h * AIR / 2 + dy - H / 2) * ky, u * kx, H * ky);
    return this.st.mine(this.st.tex(c, { mip: true, page: W }));
  }
  // The light that glides over the slab, told in the sign's own measure.
  gleam(at) { const k = 2400 / SIGN; return [.5 + k * (at[0] - .5), at[1] * k, at[2] * k, at[3]]; }
  // The game's banner: the slab sweeps in, the word slams down, a shake.
  banner(t, { at, x = 960, y, h, skew = -.06, word = .5, wx = x, rot = 0, w = 2400, back = true }) {
    const st = this.st, s = t - at;
    if (s < 0) return;
    const inn = E.out3(span(s, 0, .18)), wd = E.in2(span(s, .18, .30));
    const sh = s > .3 ? Math.sin(s * 90) * 9 * (1 - span(s, .3, .6)) : 0;
    const bx = x - 2300 * (1 - inn) + sh, by = y + sh * .5;
    const sheen = [span((s - .7) % 4.2, 0, 1.1) * 1.8 - .4, .045, -.12, .75];
    if (back) st.pic(this.shT, bx, by + h * .12, w, h * 1.75, { skew, rot, col: [0, 0, 0, .6] });
    if (s >= .3) { st.pic(this.signT ||= this.sign(st.art.slab, st.art.word, h, h * word * 1.5 * 1.08, wx - x), bx, by, SIGN, h * AIR, { skew, rot, sheen: this.gleam(sheen) }); return; }
    st.pic(this.slabT, bx, by, w, h, { skew, rot, sheen });
    if (wd > 0) {
      const k = 2.4 - 1.4 * wd, H = h * word * 1.5 * 1.08, W = H * this.wordT.w / this.wordT.h;
      const dx = wx - x, c = Math.cos(rot), q = Math.sin(rot);
      st.pic(this.wordT, bx + dx * c, by + dx * (Math.tan(skew) + q), W, H, { skew, rot, sx: k, sy: k, col: [1, 1, 1, clamp(wd * 3)] });
    }
  }
  sparkle(t, box, n = 16, seed = 9, size = 46) { // four-point sparkles on the page
    const st = this.st, g = rng(seed);
    for (let i = 0; i < n; i++) {
      const x = box[0] + g() * (box[2] - box[0]), y = box[1] + g() * (box[3] - box[1]), per = 1.3 + g() * 1.6, ph = g() * per, k = ((t + ph) % per) / .75;
      if (k >= 1) continue;
      const a = Math.sin(k * Math.PI), s = size * (.5 + g() * .8) * a;
      st.sprQuad(1, [[x - s, y - s], [x + s, y - s], [x + s, y + s], [x - s, y + s]], [1, .96, .76], a, true);
    }
    st.flush({ depth: false, screen: true });
  }
  flash(a, col = [1, .93, .75]) { if (a > 0) this.st.flashed = col.map(c => c * a); if (a > 0) this.st.pic(this.st.white, 960, 540, 1920, 1080, { col: [...col, a], add: true }); }
  shade(a) { if (a > 0) this.st.pic(this.st.white, 960, 540, 1920, 1080, { col: [0, 0, 0, a] }); }
  // Headlights and tail lights of a car.
  lights(car, o, k = 1, size = 1, tail = .5) {
    if (!car) return;
    const st = this.st, m = st.carMatrix(o);
    for (const p of car.lamps) {
      const q = M.pt(m, p), f = V.unit(V.sub(M.pt(m, [p[0] + 50, p[1], p[2]]), q)), face = clamp(V.dot(f, V.unit(V.sub(st.eye, q))) * 1.3 + .1);
      const c = V.add(q, V.mul(f, 5));
      st.sp(0, c, 95 * size, 95 * size, [.85, .93, 1], .85 * k * face); st.sp(0, c, 30 * size, 30 * size, [1, 1, 1], 1 * k * face);
      st.sp(0, c, 260 * size, 16 * size, [.7, .85, 1], .4 * k * face);
    }
    for (const p of car.tails) { const q = M.pt(m, p); st.sp(0, V.add(q, [0, 0, 0]), 40 * size, 40 * size, [1, .12, .08], .5 * k * tail); }
  }
  // Text and pictures for the front of a step.
  // page: about how wide it is on the page.
  plate(w, h, page, draw) { const [c, g] = canvas(w, h); draw(g, w, h); return this.st.mine(this.st.tex(c, { page })); }
}

const goldFill = (g, y0, y1) => { const r = g.createLinearGradient(0, y0, 0, y1); r.addColorStop(0, '#fff4b0'); r.addColorStop(.4, '#ffd43b'); r.addColorStop(.75, '#f5a90f'); r.addColorStop(1, '#ffc21f'); return r; };
// Words that shrink to fit a width.
function fitText(g, s, x, y, font, px, max, fill, align = 'left') {
  g.textAlign = align; g.textBaseline = 'alphabetic';
  let p = px; const set = () => { g.font = font.replace('$', p); }; set();
  while (g.measureText(s).width > max && p > 10) { p -= 1; set(); }
  g.fillStyle = typeof fill === 'function' ? fill(g, y - p * .75, y) : fill; g.fillText(s, x, y);
  return g.measureText(s).width;
}
const KAN = 'italic 900 $px KanitBI', AUD = '$px Audiowide', RUS = '$px Russo';

// ============================================= A: three cars on the podium
class PodiumA extends Show {
  static len = 13;
  init() {
    const st = this.st;
    this.load();
    this.steps = [
      { x: 0, z: 22, w: 232, d: 176, h: 102, trim: PLACE[0] },
      { x: -213, z: 0, w: 192, d: 164, h: 68, trim: PLACE[1] },
      { x: 213, z: 0, w: 192, d: 164, h: 52, trim: PLACE[2] },
    ].slice(0, this.n);
    for (const [i, s] of this.steps.entries()) {
      s.mesh = st.mesh(...block({ w: s.w, d: s.d, h: s.h, trim: s.trim, col: i ? 0x1A1C23 : 0x1C1812, top: 0x2A2C35, trimY: 5, trimH: i ? 3 : 4 }));
      s.front = this.face(i, s);
    }
    this.table = st.mesh(...disc({ r: 86, h: 2.4, col: 0x2A2B33, rim: 0xFFC530, rimH: 1.6 }));
    this.drop = [4.1, 1.75, .85]; this.win = 3.55;
  }
  // What stands on the front of each step.
  face(i, s) {
    const r = this.racers[i], k = 4, W = Math.round((s.w - 30) * k), H = Math.round((s.h - 14) * k);
    return this.plate(W, H, W * .73, g => {
      if (i === 0) {
        fitText(g, '1', 8, H - 62, KAN, 276, 300, goldFill);
        const A = 262; g.drawImage(r.pic, 112, H / 2 - A / 2 - 8, A, A);
        const x = 112 + A + 8, w = W - x - 4;
        fitText(g, r.name, x, 146, KAN, 126, w, '#fff');
        let tx = x + 4;
        if (r.pro) { const pw = 132, ph = pw * 155 / 268; g.drawImage(this.st.art.pro, x - 18, 172, pw, ph); tx = x + 110; }
        if (r.big) fitText(g, r.big, tx, 236, AUD, 72, W - tx - 4, '#FFC530');
        fitText(g, r.car.toUpperCase(), x + 4, 298, RUS, 38, w, 'rgba(255,255,255,.72)');
      } else {
        const c = i === 1 ? '#D3DBE6' : '#E9A06A', a = Math.min(H * 1.12, 214);
        g.drawImage(r.pic, -10, H / 2 - a / 2, a, a);
        const x = a - 6, w = W - x - 2, n = H * .56;
        const nw = fitText(g, String(i + 1), x, H * .50, KAN, n, 200, c);
        fitText(g, r.big || r.car.toUpperCase(), x + nw + 26, H * .47, RUS, 34, w - nw - 26, 'rgba(255,255,255,.62)');
        fitText(g, r.name, x, H * .92, KAN, 72, w, '#fff');
      }
    });
  }
  pose(i, t) {
    const s = this.steps[i], f = t - this.drop[i], yaw = i === 0 ? -.28 - (t - this.drop[0]) * .29 : i === 1 ? -.50 : Math.PI + .50;
    const fall = .32, y = f < 0 ? 520 * (1 - E.in2(1 + f / fall)) : 0;
    // It lands on its springs.
    const b = f > 0 ? -7 * Math.exp(-5.5 * f) * Math.cos(f * 17) : 0;
    return { on: f > -fall, x: s.x, z: s.z, y: s.h + (i ? 0 : 2.4) + y, yaw, s: i ? 1.0 : 1.26, lift: b, bPitch: f > 0 ? .035 * Math.exp(-5 * f) * Math.sin(f * 15) : 0, since: f };
  }
  draw(t) {
    const st = this.st, gl = st.gl, W = this.win, w = t - W;
    const show = E.io(span(t, 0, .7)), hush = w < 0 ? 1 - .72 * E.io(span(t, 2.3, 2.8)) : 1, gl0 = w > 0 ? 1 : 0;
    const party = E.out3(span(w, .25, 1.1));
    // The camera drifts in and swings a little.
    const push = E.io(span(t, 0, 3.2)), pt = Math.max(0, w);
    const jolt = w > .3 ? Math.exp(-6 * (w - .3)) * Math.sin(w * 70) * 5 : 0;
    const az = lerp(-.16, 0, push) + Math.sin(pt * .32) * .075, R = lerp(1010, 900, push) - 26 * E.io(span(w, 0, 6));
    const cx = this.n === 2 ? -92 : 0; // two racers: both steps in the middle of the picture
    st.camera([Math.sin(az) * R + cx, lerp(118, 150, push) + jolt, Math.cos(az) * R], [cx, 104 + jolt, 0], .452);
    st.mid = [0, 0, 22]; st.ground = 0;
    const asp = 16 / 9, K = show * (.45 + .55 * hush);
    st.back({ top: [.035, .03, .05], mid: [.10, .045, .06], low: [.03, .02, .025], hor: .36, k: K * (.75 + .25 * party),
      glows: [[asp / 2, .46, .75, .42, .50 + .2 * party, .09 + .16 * party, .09], [asp / 2, .62, .42, .30, .30 * party, .20 * party, .05 * party], [.1, .75, .5, .4, .10, .02, .05], [1.7, .75, .5, .4, .10, .02, .05]],
      ray: [asp / 2, .60, t * .22, 1.15, 1, .72, .28, .42 * party] });
    // Fireworks behind it all.
    if (w > 0) {
      const cols = [[1, .78, .25], [1, .25, .2], [.35, .7, 1], [1, .5, .85], [.55, 1, .6]];
      this.rockets(w, .55, .62, 16, 31, (i, f, g) => st.firework({ t: f, o: [(i % 2 ? 1 : -1) * (260 + g() * 520), 330 + g() * 190, -700], col: cols[i % 5], col2: i % 3 === 0 ? [1, 1, 1] : null, r: 190 + g() * 110, seed: i, size: 13, rise: 330 }));
      st.flush({ depth: false });
    }
    this.crowd(t, { y0: 22, h: 200, z: -760, w: 2500, k: (.5 + .5 * party) * K, flashes: .4 + .6 * party });
    this.board(t, { z: -750, h: 46, k: K * (.35 + .45 * party) });
    this.lamps(t, { y: 372, z: -330, n: 7, w: 1180, k: K * (w < 0 && t > 2.3 ? .45 : 1) * (.55 + .45 * party + .3 * gl0), a: .11, len: 800, target: w < 0 && t > 2.2 ? [0, 60, 0] : null, swing: 1 });
    st.flush({ depth: false });
    this.banner(t, { at: W, y: 186, h: 172, word: .62 });
    if (w > .3) this.sparkle(t, [120, 70, 1800, 290], 18);
    // Light on the cars.
    const L = st.light;
    L.lit = Math.min(1, K * 1.25 + (w < 0 ? .22 * E.io(span(t, .5, 1)) : 0)); L.warm = [.55 * party, .30 * party, .02]; L.rim2C = [1.1 * party + .25, .55 * party + .08, .12];
    L.rimC = [.30, .46, .68]; L.keyC = [1.08, 1.03, .97]; L.glow = lerp(.75, 1, gl0); L.env = 1.18; L.key = V.unit([-.30, .74, .60]);
    const cars = this.steps.map((s, i) => this.pose(i, t));
    const world = mir => {
      st.solidBegin({ mirror: mir });
      this.steps.forEach((s, i) => st.drawMesh(s.mesh, M.move(s.x, 0, s.z), { lit: K * (i === 0 && w < 0 ? .75 : 1) }));
      const top = cars[0];
      st.drawMesh(this.table, M.chain(M.move(0, this.steps[0].h, 22), M.ry(top.yaw)));
      cars.forEach((c, i) => { if (c.on) st.drawCar(this.racers[i].body, { ...c, gleam: i ? null : [.9, .45, -160 + ((w + 1.4) % 3.4) * 260, w > 1 ? .55 : 0] }); });
    };
    if (st.shine) { world(120); this.faces(t, w, true); }
    world(0); // before the floor: what they hide of it need not be drawn
    st.floor({ a: [.050, .046, .058], b: [.125, .115, .14], fog: V.mul([.075, .03, .04], K), cell: 62, far: 1300, refl: .30, k: K, back: -748,
      pools: [[0, 60, 330, 210, .50 * party + .10, .33 * party + .05, .08 * party + .02], [-213, 60, 200, 150, .12, .13, .16], [213, 60, 200, 150, .15, .10, .07]] });
    cars.forEach((c, i) => { if (c.on) st.carShadow(this.racers[i].body, { ...c, y: this.steps[i].h + (i ? 0 : 2.6) }, .7, this.racers[i].glow); });
    this.faces(t, w, false);
    cars.forEach((c, i) => {
      if (!c.on) return;
      const f = c.since; // a ring of dust and light where it lands
      if (f > 0 && f < .7) for (let j = 0; j < 22; j++) {
        const a = j / 22 * TAU, q = 60 + 95 * E.out3(f / .7);
        st.puff([c.x + Math.cos(a) * q, this.steps[i].h + 6 + 12 * f, c.z + Math.sin(a) * q * .7], 46 + 50 * f, [.9, .85, .78], .30 * (1 - f / .7), j);
      }
      if (f > 0) this.lights(this.racers[i].body, c, .8 * span(f, 0, .2) * (i ? .7 : 1), i ? .7 : .9);
    });
    if (w < 0 && t > 2.1) { // the empty top step waits for its winner
      const k = .5 + .5 * Math.sin(t * 13);
      st.sp(0, [0, 110, 22], 330, 90, GOLD, (.25 + .35 * k) * span(t, 2.1, 2.4));
      st.beam([0, 420, 0], [0, -1, .05], 330, 60, 250, WARM, .5 * span(t, 2.2, 2.6));
    }
    const on = span(w, .5, .8) * (1 - span(w, 6.6, 7.2));
    for (const x of [-345, 345]) st.sparks({ t, on, o: [x, 4, 110], h: 215, w: .13, n: 150, seed: x > 0 ? 3 : 5, size: 6 });
    for (const x of [-108, 108]) st.sparks({ t: t + .3, on: on * .9, o: [x, 105, 82], h: 92, w: .15, n: 70, seed: x > 0 ? 7 : 8, size: 4 });
    st.flush();
    if (w > .3) {
      for (const [x, s] of [[-470, 1], [470, -1]]) for (const [dt, sd] of [[.3, 0], [3.4, 1], [6.4, 1]])
        st.confetti({ t: w - dt, o: [x, 20, 170], d: [s * .52, 1, -.1], spread: .30, speed: 1150, drag: 1.9, fall: 74, size: 5.2, n: dt > 1 ? 260 : 420, cols: PARTY, over: .16, life: 7 });
      st.confetti({ t: w - .9, kind: 1, o: [0, 430, 60], d: [1050, 520, 420], fall: 82, size: 4.6, n: 210, cols: PARTY });
    }
    this.flash(w > .28 ? .6 * (1 - E.out3(span(w, .28, .7))) : 0);
  }
  faces(t, w, mir) {
    const st = this.st;
    this.steps.forEach((s, i) => {
      const k = i === 0 ? E.back(span(w, .75, 1.15)) : span(t, this.drop[i] + .1, this.drop[i] + .4);
      const a = i === 0 ? span(w, .75, .95) : k;
      if (a <= 0) return;
      const hw = (s.w - 30) / 2 * (i ? 1 : lerp(.9, 1, k)), y0 = 2.5, y1 = s.h - 11.5, z = s.z + s.d / 2 + .9, m = mir ? -1 : 1;
      st.quad(s.front, [[s.x - hw, y1 * m, z], [s.x + hw, y1 * m, z], [s.x + hw, y0 * m, z], [s.x - hw, y0 * m, z]], { depth: !mir, col: [1, 1, 1, a * (mir ? .5 : 1)], bias: true, soft: mir });
    });
  }
}
// The track's name on top, the racers behind the podium at the bottom.
PodiumA.prototype.page = function (t) {
  const w = t - this.win;
  if (!this.ui) { this.ui = { tag: this.tagEl(), chips: this.chipEls() }; this.settle(); }
  const k = E.out3(span(w, .4, .7));
  this.put(this.ui.tag, 960 - this.ui.tag.w_ / 2, 30 - 14 * (1 - k), k);
  this.row(this.ui.chips, w, i => 1.5 + i * .12, 966);
};

// ============================================= B: the winner's garage
class PodiumB extends Show {
  static len = 12;
  init() {
    const st = this.st;
    this.load();
    const T = st.shared; this.roomT = T.room ||= st.tex(st.art.room); this.shR = T.disc ||= st.tex(st.art.disc);
    this.table = st.mesh(...disc({ r: 112, h: 4, col: 0x2B2C34, rim: 0xFFC530, rimH: 2.6 }));
    this.tick = st.mesh(...block({ w: 6, d: 1.6, h: .5, r: .6, bevel: .1, col: 0xFFFFFF, top: 0xFFFFFF, trimH: 0, mat: MATN.matte, topMat: MATN.matte, seg: 1 }));
    this.win = 1.35;
  }
  draw(t) {
    const st = this.st, w = t - this.win, party = E.out3(span(w, .25, 1.0));
    // The lights over the workshop come on one after another.
    const on = t < .25 ? 0 : t < .32 ? .5 : t < .42 ? .12 : t < .5 ? .6 : t < .6 ? .3 : .62 + .38 * E.io(span(t, .6, 1.1));
    const jolt = w > .3 ? Math.exp(-6 * (w - .3)) * Math.sin(w * 70) * 1.4 : 0;
    const pitch = lerp(.30, .335, E.io(span(t, 0, 4))) + Math.sin(t * .35) * .012, D = lerp(700, 640, E.io(span(t, 0, 3.4)));
    const X = 50, Y = 40;
    st.camera([X, Y + D * Math.sin(pitch) + jolt, D * Math.cos(pitch)], [X, Y + jolt, 0], .283);
    st.start(); st.mid = [0, 0, 0]; st.ground = -1e6;
    const z = 1.05 + .012 * Math.sin(t * .35), k = (.16 + .62 * on);
    st.pic(this.roomT, 960, 548, 1920 * z, 1080 * z, { col: [k * (1 + .10 * party), k * (1 + .02 * party), k * (1 - .14 * party), 1] });
    // Party lights: soft gold and red dots gliding over the wall and floor.
    if (party > 0) {
      const g = rng(8);
      for (let i = 0; i < 46; i++) {
        const lane = g(), sp = 60 + g() * 90, x = ((g() * 2300 + t * sp * (lane > .5 ? 1 : -1)) % 2300 + 2300) % 2300 - 190, y = 250 + g() * 780, s = 34 + g() * 46, c = [GOLD, RED, WARM, [.4, .7, 1]][i % 4];
        const e = y > 560 ? .42 : 1;
        st.sprQuad(3, [[x - s, y - s * e], [x + s, y - s * e], [x + s, y + s * e], [x - s, y + s * e]], c, .17 * party, true);
      }
      st.flush({ depth: false, screen: true });
    }
    const L = st.light, car = this.racers[0].body, yaw = -.08 - t * .30, tall = clamp((car.top - 82) / 8); // a tall car gets the word beside its roof
    this.banner(t, { at: this.win, y: 182, h: 176, word: .64, wx: 960 + 250 * tall });
    if (w > .3) this.sparkle(t, [80, 70, 1840, 260], 16);
    L.lit = .10 + .95 * on; L.warm = [.45 * party, .26 * party, .02]; L.rim2C = [.9 * party + .1, .55 * party + .06, .15]; L.rimC = [.3, .46, .68]; L.keyC = [1.06, 1.02, .97]; L.env = 1.12; L.key = V.unit([-.35, .8, .5]);
    const rev = w > .4 && w < 3.2 ? 1 : 0, o = { yaw, y: 0, s: 1.06 - .06 * tall, lift: rev * Math.sin(t * 61) * .35, bRoll: rev * Math.sin(t * 47) * .004, gleam: [.93, .37, -170 + ((w + .3) % 3.6) * 250, w > .3 ? .75 : 0] };
    const mirrored = () => { st.solidBegin({ mirror: 130 }); st.drawCar(car, { ...o, gleam: null }); };
    // Shadow of the table on the floor, the table, then the car in its shine.
    st.quad(this.shR, [[-168, -4, -150], [168, -4, -150], [168, -4, 176], [-168, -4, 176]], { col: [0, 0, 0, .85 * (.3 + .7 * on)] });
    st.solidBegin(); st.drawMesh(this.table, M.chain(M.move(0, -4, 0), M.ry(yaw)));
    for (let i = 0; i < 24; i++) st.drawMesh(this.tick, M.chain(M.ry(yaw + i / 24 * TAU), M.move(103, -.2, 0)), { lit: .5 * L.lit });
    st.gl.clear(st.gl.DEPTH_BUFFER_BIT);
    this.reflect(mirrored);
    st.quad(this.shR, [[-112, 0, -100], [112, 0, -100], [112, 0, 112], [-112, 0, 112]], { col: [1, .72, .2, .5 * on], add: true });
    st.solidBegin(); st.drawCar(car, o);
    st.carShadow(car, o, .8, this.racers[0].glow);
    this.lights(car, o, on, .8);
    // The boosters breathe fire while it revs.
    if (rev) {
      const m = st.carMatrix(o), f = .7 + .3 * Math.sin(t * 90) * Math.sin(t * 37);
      for (const q of [[-88, 40, 13], [-88, 40, -13]]) for (let j = 0; j < 9; j++) {
        const p = M.pt(m, [q[0] - j * 7 * f, q[1], q[2]]), s = (24 - j * 2) * (.8 + .2 * f);
        st.sp(0, p, s, s, j < 2 ? [.75, .9, 1] : j < 5 ? [1, .72, .25] : [1, .35, .1], (.8 - j * .08) * E.io(span(w, .4, .7)) * (1 - span(w, 2.7, 3.2)));
      }
      const g = rng(6);
      for (let i = 0; i < 40; i++) {
        const per = 1.5, age = ((t + g() * per) % per), born = w - age; if (born < .35) continue;
        const p = M.pt(st.carMatrix({ ...o, yaw: -.08 - (t - age) * .30 }), [-96 - age * 46, 14 + age * 26 * g(), (g() - .5) * 50]);
        st.puff(p, 40 + age * 70, [.80, .76, .72], .20 * (1 - age / per) * span(born, .35, .9), i);
      }
    }
    st.flush();
    if (w > .3) {
      const cols = [GOLD, hex(0xFFE58A), hex(0xFFFFFF), hex(0xE3242B), GOLD, hex(0xF5A90F)];
      for (const [x, s] of [[-170, 1], [270, -1]]) for (const dt of [.3, 3.9]) st.confetti({ t: w - dt, o: [x, -40, 120], d: [s * .42, 1, -.1], spread: .28, speed: 520, drag: 2, fall: 36, size: 2.3, n: 380, cols, over: .16, life: 7 });
      st.confetti({ t: w - .5, kind: 1, o: [X, 200, 20], d: [430, 270, 260], fall: 34, size: 2.1, n: 330, cols });
    }
    this.flash(w > .28 ? .55 * (1 - E.out3(span(w, .28, .7))) : 0);
  }
  // The car's reflection stays on the table.
  reflect(f) {
    const gl = this.st.gl;
    gl.enable(gl.BLEND); gl.blendColor(.24, .24, .24, .24); gl.blendFunc(gl.CONSTANT_COLOR, gl.ONE_MINUS_CONSTANT_COLOR);
    f(); this.st.over(); gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT);
  }
  page(t) {
    const w = t - this.win, r = this.racers[0], R = this.racers;
    if (!this.ui) {
      const C = ['#ffc530', '#d3dbe6', '#e08a46'], G = ['255,197,48,.55', '211,219,230,.42', '224,138,70,.45'], H = [106, 74, 52];
      const step = i => R[i] ? `<div class="stp"><img src="${R[i].src}" style="width:${i ? 104 : 128}px"><div class="fit" data-w="168" style="font-size:22px;color:${i ? '#fff' : C[0]}">${safe(R[i].name)}</div>
        <div class="blk" style="height:${H[i]}px;border-top-color:${C[i]};background:linear-gradient(rgba(${G[i]}),rgba(255,255,255,.03))"><span class="t" style="font-size:${i ? 46 : 66}px;color:${C[i]}">${i + 1}</span></div></div>` : '';
      const stat = (l, v, cls, f) => v ? `<div class="glass" style="flex:${f};border-radius:18px;padding:12px 18px"><div style="font-size:20px;color:rgba(255,255,255,.6)">${l}</div><div class="n fit ${cls}" data-w="${v === r.big && r.rating ? 250 : r.rating ? 190 : 440}" style="font-size:50px;line-height:1.15">${safe(v)}</div></div>` : '';
      this.ui = {
        tag: this.tagEl(),
        card: this.el('dark hero', `<div style="display:flex;align-items:center;gap:8px;padding:16px 24px 0 12px"><img src="${r.src}" style="width:206px;margin:-14px -8px -14px -10px">
          <div><div class="t fit" data-w="318" style="font-size:78px">${safe(r.name)}</div><div style="display:flex;align-items:center;gap:6px;margin-top:14px">${r.pro ? this.pro(66, 'margin:-12px -8px -12px -16px') : ''}<span style="font-size:27px;color:rgba(255,255,255,.72)">${safe(r.car.toUpperCase())}</span></div></div></div>
          <div style="display:flex;margin:18px 24px 22px;gap:14px">${stat(r.lab, r.big, 'goldword', 1.35)}${stat('RATING', r.rating, 'cy', 1)}</div>`, { width: '566px' }),
        pod: this.el('dark', `<div style="display:flex;height:290px;padding:14px 14px 0">${step(1)}${step(0)}${step(2)}</div>`, { width: '566px', overflow: 'hidden' }),
        chips: this.chipEls(),
      };
      this.settle();
    }
    const u = this.ui, k = E.out3(span(w, .4, .7)), a = E.back(span(w, .8, 1.25)), b = E.back(span(w, 1.15, 1.6));
    this.put(u.tag, 960 - u.tag.w_ / 2, 28 - 14 * (1 - k), k);
    this.put(u.card, 1272 + 700 * (1 - a), 302, span(w, .8, .9)); this.put(u.pod, 1272 + 700 * (1 - b), 646, span(w, 1.15, 1.25));
    this.row(u.chips, w, i => 1.7 + i * .12, 954, 82, 1838, false);
  }
}
// ============================================= C: through the banner
class PodiumC extends Show {
  static len = 11.5;
  init() {
    const st = this.st;
    this.load();
    const T = st.shared; this.bigT = T.slab2 ||= st.tex(st.art.slab2); this.bigW = T.word2 ||= st.tex(st.art.word2); this.oneT = T.one ||= st.tex(st.art.one, { page: 126 });
    this.spots = [
      { x: 0, z: 90, r: 128, h: 44, s: 1.22, yaw: -.98, rim: PLACE[0] },
      { x: -262, z: -130, r: 112, h: 30, s: 1.12, yaw: -.70, rim: PLACE[1] },
      { x: 262, z: -130, r: 112, h: 16, s: 1.12, yaw: Math.PI + .70, rim: PLACE[2] },
    ].slice(0, this.n);
    for (const s of this.spots) s.mesh = st.mesh(...disc({ r: s.r, h: s.h, col: 0x1C1D24, rim: s.rim, rimH: 4.2, mat: MATN.metallic, sideMat: MATN.paint }));
    this.on = [1.15, .75, .35]; this.win = 1.75; this.go = 2.45;
  }
  draw(t) {
    const st = this.st, w = t - this.win, b = t - this.go, party = E.out3(span(b, 0, .7));
    const jolt = (w > .3 ? Math.exp(-7 * (w - .3)) * Math.sin(w * 70) * 3 : 0) + (b > 0 ? Math.exp(-5 * b) * Math.sin(b * 64) * 6 : 0);
    const push = E.io(span(t, 0, 2.6)), az = Math.sin(Math.max(0, b) * .33) * .06, R = lerp(760, 700, push) - 22 * E.io(span(b, 0, 7));
    st.camera([Math.sin(az) * R, 74 + jolt, Math.cos(az) * R], [0, 90 + jolt, 0], .62);
    st.mid = [0, 0, 90]; st.ground = 0;
    const K = span(t, 0, .4), asp = 16 / 9;
    st.back({ top: [.02, .018, .03], mid: [.05, .024, .03], low: [.02, .015, .02], hor: .40, k: K,
      glows: [[asp / 2, .60, .9, .40, .10 + .72 * party, .03 + .34 * party, .03 + .04 * party], [asp / 2, .44, 1.1, .12, .20 + .55 * party, .06 + .26 * party, .05], [0, .5, .5, .5, .16, .02, .03], [asp, .5, .5, .5, .16, .02, .03]],
      ray: [asp / 2, .66, t * .20, 1.25, 1, .72, .28, .55 * party] });
    if (b > 0) {
      const cols = [[1, .78, .25], [1, .25, .2], [1, .95, .8], [.35, .7, 1]];
      this.rockets(b, .35, .66, 13, 77, (i, f, g) => st.firework({ t: f, o: [(i % 2 ? 1 : -1) * (330 + g() * 420), 300 + g() * 120, -620], col: cols[i % 4], r: 170 + g() * 110, seed: i + 1, size: 12, rise: 260 }));
      st.flush({ depth: false });
    }
    const slab = () => {
      const s = t - this.win; if (s < 0) return;
      const inn = E.out5(span(s, 0, .2)), wd = E.in2(span(s, .2, .33)), sh = s > .33 ? Math.sin(s * 90) * 11 * (1 - span(s, .33, .65)) : 0;
      const kick = b > 0 ? Math.exp(-4 * b) * Math.sin(b * 40) * .012 : 0, x = 960 - 2300 * (1 - inn) + sh, y = lerp(560, 286, b > 0 ? E.back(span(b, 0, .5)) : 0) + sh * .4, sk = -.085 + kick;
      st.pic(this.shT, x, y + 30, 2400, 640, { skew: sk, col: [0, 0, 0, .62] });
      const sheen = [span((s - .8) % 3.8, 0, 1) * 1.8 - .4, .05, -.12, .7], H = 392 * .70 * 1.5;
      if (s >= .33) { st.pic(this.signT ||= this.sign(st.art.slab2, st.art.word2, 392, H, 0, -4), x, y, SIGN, 392 * AIR, { skew: sk, sheen: this.gleam(sheen) }); return; }
      st.pic(this.bigT, x, y, 2400, 392, { skew: sk, sheen });
      const W = H * this.bigW.w / this.bigW.h, k = 2.3 - 1.3 * wd;
      if (wd > 0) st.pic(this.bigW, x, y - 4, W, H, { skew: sk, sx: k, sy: k, col: [1, 1, 1, clamp(wd * 3)] });
    };
    if (b > 0) { slab(); this.sparkle(t, [80, 90, 1840, 480], 22, 9, 60); }
    const L = st.light, fly = span(b, -.12, .44), drive = 1 - (1 - fly) ** 1.5;
    L.key = V.unit([-.38, .62, .68]); L.rim2 = V.unit([-.55, .5, -.65]); L.warm = [.6 * party, .33 * party, .02]; L.rim2C = [1.25 * party + .15, .68 * party + .05, .15]; L.rimC = [.45 + .5 * party, .42 + .2 * party, .55]; L.env = .35 + .85 * party; L.keyC = [1.08, 1.02, .95];
    const lit = i => K * clamp(.10 + .13 * span(t, this.on[i], this.on[i] + .1) + .95 * party);
    const cars = this.spots.map((s, i) => {
      const z = i ? s.z : lerp(-330, s.z, drive), sp = i ? 0 : drive * 14;
      const f = b - .44;
      return { x: s.x, y: i ? s.h : s.h * drive + 250 * drive * (1 - drive), z, yaw: s.yaw + (i ? 0 : Math.sin(Math.max(0, b - .6) * .5) * .16), s: s.s, spin: sp, steer: i ? 0 : -.22 * party, pitch: i ? 0 : .22 * (1 - fly) * span(b, -.12, .02) - .10 * Math.sin(fly * Math.PI) * fly, bPitch: i ? 0 : (f > 0 ? .045 * Math.exp(-5 * f) * Math.cos(f * 14) : 0), lift: i ? 0 : (f > 0 ? -4 * Math.exp(-5 * f) * Math.cos(f * 15) : 0) };
    });
    const world = mir => {
      st.solidBegin({ mirror: mir });
      this.spots.forEach((s, i) => st.drawMesh(s.mesh, M.move(s.x, 0, s.z), { lit: lit(i) }));
      cars.forEach((c, i) => st.drawCar(this.racers[i].body, { ...c, lit: lit(i), gleam: i ? null : [.8, .6, -190 + ((b + 2.2) % 3.6) * 280, b > .8 ? .5 : 0] }));
    };
    if (st.shine) world(110);
    world(0);
    st.floor({ a: [.030, .028, .036], b: [.075, .068, .082], fog: V.mul([.05 + .25 * party, .024 + .11 * party, .03 + .01 * party], K), cell: 74, far: 1150, refl: .42, k: K,
      pools: [[0, 180, 360, 190, .55 * party, .33 * party, .07 * party], [-262, -20, 200, 130, .10 * party, .12 * party, .15 * party], [262, -20, 200, 130, .16 * party, .10 * party, .06 * party]] });
    cars.forEach((c, i) => st.carShadow(this.racers[i].body, c, .75, party > 0 ? this.racers[i].glow : null));
    { const s = this.spots[0], z = s.z + s.r + .8, h = s.h * .82, a = span(b, .3, .5); if (a > 0) st.quad(this.oneT, [[-h / 2, 1 + h, z], [h / 2, 1 + h, z], [h / 2, 1, z], [-h / 2, 1, z]], { depth: true, col: [1, 1, 1, a] }); }
    cars.forEach((c, i) => {
      const on = span(t, this.on[i], this.on[i] + .06), rev = on * (1 + .6 * Math.exp(-6 * (t - this.on[i])));
      this.lights(this.racers[i].body, c, rev * (1 - .35 * party), (i ? 1.1 : 1.7) * (1 - .35 * party));
    });
    st.flush();
    if (b <= 0) slab();
    // It comes through in a burst of gold and checkered bits.
    if (b > 0) {
      const G = rng(15);
      for (let i = 0; i < 26; i++) { const a = G() * TAU, q = 60 + 210 * E.out3(span(b, 0, 1.4)) * (.4 + .6 * G()), life = 1.6 + G() * 1.2, k = b / life; if (k < 1) st.puff([Math.cos(a) * q * 1.4, 40 + Math.abs(Math.sin(a)) * q * .5, 60 + 40 * G()], 90 + 150 * k, [1, .88, .66], .28 * (1 - k), i); }
      st.flush();
      st.confetti({ t: b, o: [0, 95, 40], d: [0, .22, .9], spread: 1.25, speed: 1250, drag: 2.4, fall: 120, size: 9.5, n: 170, cols: [GOLD, GOLD, hex(0xFFE58A), [1, 1, 1], [.05, .05, .06], hex(0xF5A90F)], over: .04, life: 3.4 });
      for (const [x, s] of [[-420, 1], [420, -1]]) for (const dt of [.35, 3.6]) st.confetti({ t: b - dt, o: [x, 0, 150], d: [s * .5, 1, -.1], spread: .3, speed: 1050, drag: 1.9, fall: 78, size: 5, n: 170, cols: PARTY2, over: .16, life: 7 });
      st.confetti({ t: b - .8, kind: 1, o: [0, 360, 60], d: [900, 440, 380], fall: 80, size: 4.4, n: 90, cols: PARTY2 });
    }
    this.flash(w > .31 && b < 0 ? .30 * (1 - E.out3(span(w, .31, .6))) : 0); this.flash(b > 0 ? .6 * (1 - E.out3(span(b, 0, .45))) : 0);
  }
  page(t) {
    const b = t - this.go, R = this.racers, r = R[0];
    if (!this.ui) {
      const side = i => R[i] && this.el('chip dark', `<span class="t" style="font-size:58px;color:${['', '#d3dbe6', '#e9a06a'][i]};margin-left:10px">${i + 1}</span><img src="${R[i].src}" style="width:84px;height:84px"><b class="fit" data-w="300" style="font-size:32px">${safe(R[i].name)}</b>`, { height: '88px', borderBottom: `4px solid ${['', '#d3dbe6', '#e08a46'][i]}` });
      this.ui = {
        tag: this.tagEl(),
        bar: this.el('', `<div class="dark hero" style="display:flex;align-items:center;gap:26px;height:142px;padding:0 44px 0 190px;border-radius:30px"><span class="t fit goldword" data-w="${r.big ? 560 : 760}" style="font-size:98px">${safe(r.name)}</span>${r.pro ? this.pro(96, 'margin:-12px -26px -12px -30px') : ''}<div style="border-left:2px solid rgba(255,255,255,.18);padding-left:30px;white-space:nowrap">${r.big ? `<div class="n" style="font-size:54px;line-height:1.05">${safe(r.big)}</div><div style="font-size:24px;color:rgba(255,255,255,.65);margin-top:6px">${safe(r.car.toUpperCase())}</div>` : `<div style="font-size:34px">${safe(r.car.toUpperCase())}</div>`}</div></div><img src="${r.src}" style="position:absolute;left:-26px;top:-52px;width:246px">`),
        two: side(1), three: side(2), chips: this.chipEls(this.chipZ = this.d.rest.length > 4 ? .66 : .74),
      };
      this.settle();
    }
    const u = this.ui, k = E.out3(span(b, .1, .4)), a = E.back(span(b, .55, .95)), Z = this.chipZ;
    this.put(u.tag, 960 - u.tag.w_ / 2, 30 - 14 * (1 - k), k);
    this.put(u.bar, 960 - u.bar.w_ / 2, 882, span(b, .55, .7), .7 + .3 * a);
    if (u.two) { const q = E.back(span(b, .95, 1.3)); this.put(u.two, 96 - 300 * (1 - q), 700, span(b, .95, 1.05)); }
    if (u.three) { const q = E.back(span(b, 1.1, 1.45)); this.put(u.three, 1824 - u.three.w_ + 300 * (1 - q), 700, span(b, 1.1, 1.2)); }
    u.chips.forEach((c, i) => { const q = E.back(span(b, 1.5 + i * .12, 1.9 + i * .12)), left = i % 2 === 1; this.put(c, (left ? 1824 / Z - c.w_ : 96 / Z) + (left ? 300 : -300) * (1 - q), (798 + (i >> 1) * 84 * Z) / Z, span(b, 1.5 + i * .12, 1.6 + i * .12)); });
  }
}

// ============================================= D: drivers up, winner does donuts
class PodiumD extends Show {
  static len = 14;
  init() {
    const st = this.st;
    this.load();
    this.steps = [
      { x: 0, z: -150, w: 170, d: 120, h: 92, trim: PLACE[0], r: 46 },
      { x: -170, z: -150, w: 158, d: 116, h: 62, trim: PLACE[1], r: 38 },
      { x: 170, z: -150, w: 158, d: 116, h: 44, trim: PLACE[2], r: 38 },
    ].slice(0, this.n);
    this.steps.forEach((s, i) => {
      s.mesh = st.mesh(...block({ w: s.w, d: s.d, h: s.h, trim: s.trim, col: i ? 0x1A1C23 : 0x1C1812, top: 0x2A2C35, trimY: 4, trimH: i ? 3 : 4 }));
      const r = this.racers[i], W = 640, H = Math.round(W * (s.h - 10) / (s.w - 18));
      s.front = this.plate(W, H, 390, g => {
        const c = ['', '#D3DBE6', '#E9A06A'][i];
        // The winner's name is on the card, the car stands in front of this one.
        const n = i ? H * .62 : H * .74; fitText(g, String(i + 1), W / 2, i ? n * .86 : H * .66, KAN, n, 300, i ? c : goldFill, 'center');
        if (i) fitText(g, r.name, W / 2, H * .90, KAN, 66, W - 20, '#fff', 'center');
      });
      s.coin = st.mesh(...disc({ r: s.r, h: 7, col: 0x101116, rim: s.trim, rimH: 2.2, mat: MATN.trim, sideMat: MATN.metal, rimMat: MATN.metallic }));
      s.face = st.mine(st.tex(r.pic, { page: 270 }));
      const [cc, cg] = canvas(256, 256); cg.imageSmoothingQuality = 'high'; cg.drawImage(st.art[['cup_gold', 'cup_silver', 'cup_bronze'][i]], 0, 0, 256, 256); s.cup = st.mine(st.tex(cc, { mip: true, page: 110 }));
    });
    this.up = [2.05, 1.05, .55]; this.win = 1.75; this.don = 2.35; this.stop = 7.2;
    // The donuts: where the car is at any moment.
    this.path = t => {
      const u = t - this.don, T = this.stop - this.don, C = [0, 132], tot = 4 * TAU, k = clamp(u / T);
      // It slides in from the left, spins, and stops with its nose to the room.
      const q = k < .85 ? k / .85 * .93 : .93 + .07 * E.out3((k - .85) / .15);
      const inn = E.out3(span(u, 0, .75)), rad = 46 * (1 - .55 * span(k, .8, 1)), a = -tot * q + 2.2;
      const x = C[0] + Math.cos(a) * rad - 900 * (1 - inn), z = C[1] - Math.sin(a) * rad * .92;
      return { x, z, a, k, u };
    };
    // Rubber on the floor and smoke in the air, worked out once.
    const t0 = this.don + .1, T = this.stop - .1 - t0, n = this.markN = 170, f = new Float32Array(n * 2 * 36), prev = {}; let o = 0;
    for (let i = 0; i <= n; i++) for (const side of [-1, 1]) {
      const p = this.rear(t0 + T * i / n, side), q = prev[side]; prev[side] = p; if (!q) continue;
      const a = V.mul(V.unit(V.cross(V.sub(p, q), [0, 1, 0])), 5.4), y = .35 + side * .02;
      for (const [c, m] of [[q, -1], [p, -1], [p, 1], [q, 1]]) { f.set([c[0] + a[0] * m, y, c[2] + a[2] * m, .625, .75, 0, 0, 0, .42], o); o += 9; }
    }
    const gl = st.gl; this.markB = st.mine(gl.createBuffer()); gl.bindBuffer(gl.ARRAY_BUFFER, this.markB); gl.bufferData(gl.ARRAY_BUFFER, f, gl.STATIC_DRAW);
    const g = rng(44), N = this.smokeN = 200, puffs = [];
    for (let i = 0; i < N; i++) {
      const born = lerp(this.don, this.stop - .25, i / N), life = 1.5 + g() * 1.3, r1 = g(), r2 = g(), r3 = g(), p = this.rear(born, i % 2 ? 1 : -1);
      const out = V.unit([p[0] + (r1 - .5) * 60, 0, p[2] - 128 + (r2 - .5) * 60]);
      puffs.push([p[0], p[2], out[0], out[2], born, life, r1, r2, r3]);
    }
    this.smokeB = st.movers(puffs);
  }
  car(t) {
    const p = this.path(t), end = E.io(span(t, this.stop - .9, this.stop + .2));
    // Nose points into the circle, tail hangs out.
    const yaw = p.a + Math.PI - .85, turn = Math.round((yaw - (-.58)) / TAU) * TAU + -.58;
    return { on: p.u > 0, x: lerp(p.x, 62, end), z: lerp(p.z, 164, end), y: 0, yaw: lerp(yaw, turn, end), s: lerp(1.04, 1.12, end), spin: -(t * 5.2) * (1 - end), steer: .5 * (1 - end), bRoll: .06 * (1 - end), k: p.k };
  }
  draw(t) {
    const st = this.st, w = t - this.win, party = E.out3(span(w, .25, 1.0)), K = E.io(span(t, 0, .5)), fin = E.io(span(t, this.stop - .4, this.stop + 1));
    const jolt = w > .3 ? Math.exp(-6 * (w - .3)) * Math.sin(w * 70) * 5 : 0, az = Math.sin(Math.max(0, w) * .26) * .10;
    const R = lerp(960, 905, E.io(span(t, 0, 3))) - 50 * fin, H = lerp(262, 205, fin);
    st.camera([Math.sin(az) * R, H + jolt, Math.cos(az) * R], [0, lerp(98, 100, fin) + jolt, 0], .43);
    const asp = 16 / 9;
    st.back({ top: [.03, .035, .075], mid: [.07, .055, .12], low: [.02, .02, .03], hor: .45, k: K * (.8 + .2 * party),
      glows: [[asp / 2, .56, .8, .34, .38 + .25 * party, .10 + .20 * party, .13], [asp / 2, .66, .4, .26, .35 * party, .24 * party, .06 * party], [.1, .8, .6, .4, .03, .05, .14], [1.7, .8, .6, .4, .03, .05, .14]],
      ray: [asp / 2, .66, t * .22, 1.1, 1, .74, .32, .34 * party] });
    if (w > 0) {
      const cols = [[1, .78, .25], [.35, .7, 1], [1, .25, .2], [.6, 1, .6], [1, .5, .85]];
      this.rockets(w, .5, .6, 18, 19, (i, f, g) => st.firework({ t: f, o: [(i % 2 ? 1 : -1) * (250 + g() * 560), 250 + g() * 170, -760], col: cols[i % 5], col2: i % 3 ? null : [1, 1, 1], r: 180 + g() * 120, seed: i + 2, size: 13, rise: 330 }));
      st.flush({ depth: false });
    }
    this.crowd(t, { y0: 20, h: 200, z: -700, w: 2600, k: (.55 + .55 * party) * K, flashes: .4 + .6 * party });
    this.board(t, { z: -690, h: 42, k: K * (.4 + .45 * party) });
    this.lamps(t, { y: 330, z: -420, n: 7, w: 1250, k: K * (.6 + .4 * party), a: .10, len: 760, swing: 1, cols: [WARM, [.45, .65, 1], WARM, RED] });
    st.flush({ depth: false });
    this.banner(t, { at: this.win, y: 172, h: 160, word: .62 });
    if (w > .3) this.sparkle(t, [120, 70, 1800, 270], 16);
    const L = st.light, car = this.racers[0].body, c = this.car(t);
    L.lit = K * .98; L.key = V.unit([-.30, .78, .55]); L.warm = [.45 * party, .26 * party, .03]; L.rim2C = [.95 * party + .2, .55 * party + .1, .2]; L.rimC = [.32, .48, .75]; L.env = 1.15; L.keyC = [1.06, 1.02, .97];
    const coin = (i, mir) => {
      const s = this.steps[i], f = t - this.up[i]; if (f < 0) return;
      const pop = E.back(span(f, 0, .5)), turn = (1 - E.out3(span(f, 0, 1.3))) * 9 + Math.sin(t * 1.1 + i * 2) * .22;
      const m = M.chain(M.move(s.x, s.h + 4 + s.r * pop + (i ? 0 : Math.sin(t * 2.2) * 1.6), s.z + 6), M.ry(turn), M.scale(Math.max(.01, pop)), M.rx(Math.PI / 2), M.move(0, -3.5, 0));
      return { m, turn, s };
    };
    const world = mir => {
      st.solidBegin({ mirror: mir });
      this.steps.forEach((s, i) => { st.drawMesh(s.mesh, M.move(s.x, 0, s.z)); const q = coin(i); if (q) { st.drawMesh(s.coin, q.m); st.drawMesh(s.coin, M.chain(q.m, M.move(0, 7, 0), M.rx(Math.PI))); } });
      if (c.on) st.drawCar(car, { ...c, gleam: [.9, .45, -170 + ((t + 1) % 3.4) * 260, fin * .55] });
    };
    if (st.shine) { world(110); this.fronts(t, true); }
    st.mid = c.on ? [c.x, 0, c.z] : [0, 0, -150]; st.ground = 0;
    world(0);
    st.floor({ a: [.050, .052, .070], b: [.135, .135, .165], fog: V.mul([.065, .042, .085], K), cell: 62, far: 1250, refl: .26, k: K, back: -688,
      pools: [[0, 120, 330, 190, .34 * party + .08, .24 * party + .06, .07 * party + .04], [-300, 40, 240, 180, .05, .07, .13], [300, 40, 240, 180, .05, .07, .13]] });
    this.marks(t);
    if (c.on) st.carShadow(car, c, .7, this.racers[0].glow); this.fronts(t, false);
    this.steps.forEach((s, i) => { // the racer's picture on both sides of the coin, and the cup beside it
      const q = coin(i); if (!q) return;
      const R = s.r * 1.17, side = Math.cos(q.turn) >= 0 ? 1 : -1;
      st.quad(s.face, [[-R, 7.6 * side, -R], [R, 7.6 * side, -R], [R, 7.6 * side, R], [-R, 7.6 * side, R]].map(p => { const x = p[0] * side; return M.pt(q.m, side > 0 ? [x, p[1], p[2]] : [x, -.6, -(-p[2])]); }), { depth: true, bias: true });
    });
    this.steps.forEach((s, i) => {
      const f = E.back(span(t, this.up[i] + .55, this.up[i] + .95)); if (f <= 0) return;
      const z = 21 * f, x = s.x + s.w / 2 - 22, y = s.h + z * .92, n = s.z + s.d / 2 - 16;
      st.quad(s.cup, [[x - z, y + z, n], [x + z, y + z, n], [x + z, y - z, n], [x - z, y - z, n]], { depth: true });
    });
    if (c.on) this.lights(car, c, .75, .8, 1);
    this.smoke(t);
    const on = span(w, .5, .8) * (1 - span(w, 8.5, 9));
    for (const x of [-292, 292]) st.sparks({ t, on, o: [x, 4, -70], h: 190, w: .13, n: 140, seed: x > 0 ? 3 : 5, size: 6 });
    st.flush();
    if (w > .3) {
      for (const [x, s] of [[-470, 1], [470, -1]]) for (const dt of [.3, this.stop - this.win, this.stop - this.win + 3]) st.confetti({ t: w - dt, o: [x, 20, 120], d: [s * .52, 1, -.1], spread: .3, speed: 1100, drag: 1.9, fall: 74, size: 5, n: 400, cols: PARTY, over: .16, life: 6 });
      st.confetti({ t: w - .9, kind: 1, o: [0, 400, 40], d: [1000, 480, 420], fall: 80, size: 4.4, n: 260, cols: PARTY });
    }
    this.flash(w > .28 ? .6 * (1 - E.out3(span(w, .28, .7))) : 0);
  }
  fronts(t, mir) {
    const st = this.st, m = mir ? -1 : 1;
    this.steps.forEach((s, i) => { const a = span(t, this.up[i], this.up[i] + .25); if (a <= 0) return; const hw = (s.w - 18) / 2, y1 = s.h - 9, y0 = 1, z = s.z + s.d / 2 + .9; st.quad(s.front, [[s.x - hw, y1 * m, z], [s.x + hw, y1 * m, z], [s.x + hw, y0 * m, z], [s.x - hw, y0 * m, z]], { depth: !mir, col: [1, 1, 1, a * (mir ? .5 : 1)], bias: true, soft: mir }); });
  }
  rear(t, side) { const c = this.car(t), p = M.pt(this.st.carMatrix(c), [-52, 0, side * 38]); return p; }
  marks(t) { // black rubber on the checker
    const n = Math.floor(clamp((t - this.don - .1) / (this.stop - .2 - this.don)) * this.markN) * 2;
    if (n > 0) this.st.sprites(this.markB, n);
  }
  smoke(t) { if (t > this.don && t < this.stop + 3) this.st.move(this.smokeB, 2, (gl, u) => gl.uniform4f(u.uT, t, 0, 0, 0), 0, this.smokeN); }
  page(t) {
    const w = t - this.win, f = t - this.stop, r = this.racers[0];
    if (!this.ui) {
      this.ui = {
        tag: this.tagEl(),
        card: this.el('dark hero', `<div style="display:flex;align-items:center;gap:6px;height:196px;padding:0 34px 0 14px"><img src="${r.src}" style="width:236px;margin:-20px -12px -20px -14px"><div><div class="t fit" data-w="400" style="font-size:76px">${safe(r.name)}</div><div style="display:flex;align-items:center;margin-top:14px;gap:8px">${r.pro ? this.pro(74, 'margin:-14px -10px -14px -18px') : ''}${r.big ? `<span class="n goldword" style="font-size:50px;line-height:1">${safe(r.big)}</span>` : `<span style="font-size:32px;color:rgba(255,255,255,.75)">${safe(r.car.toUpperCase())}</span>`}</div></div></div>`),
        chips: this.chipEls(this.chipZ = [1, 1, 1, .82, .66][this.d.rest.length] || .62),
      };
      this.settle();
    }
    const u = this.ui, k = E.out3(span(w, .4, .7)), a = E.back(span(f, .1, .5)), z = this.chipZ;
    this.put(u.tag, 960 - u.tag.w_ / 2, 26 - 14 * (1 - k), k);
    this.put(u.card, 96 - 700 * (1 - a), 812, span(f, .1, .2));
    let y = 1008 / z; for (let i = u.chips.length - 1, j = 0; i >= 0; i--, j++) { const c = u.chips[i], q = E.back(span(f, .4 + j * .1, .8 + j * .1)); y -= 76; this.put(c, 1824 / z - c.w_ + 500 * (1 - q), y, span(f, .4 + j * .1, .5 + j * .1)); y -= 14; }
  }
}
