'use strict';
// The winner shows for a TV that can't draw in 3D: the same four, at the same
// moments and with the same cards, made of pictures. The phone sends a picture
// of each car instead of the car itself (racer.photo).
class FlatStage {
  constructor(cv, art) {
    this.cv = cv; this.g = cv.getContext('2d'); this.art = art;
    if (!this.g) throw new Error('no canvas');
    this.glowT = canvas(128, 128)[0]; const g = this.glowT.getContext('2d'), r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.25, 'rgba(255,255,255,.55)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128);
    this.tints = {};
    // The checker floor, drawn once.
    const [c, f] = canvas(960, 200), sh = f.createLinearGradient(0, 0, 0, 200); this.floorT = c;
    f.fillStyle = '#0d0d12'; f.fillRect(0, 0, 960, 200); f.fillStyle = '#1b1c24';
    for (let z = 0; z < 14; z++) {
      const y0 = 1500 / (6 + z) - 60, y1 = 1500 / (7 + z) - 60, k0 = (y0 + 60) / 250, k1 = (y1 + 60) / 250;
      for (let x = -12; x < 12; x++) if (x + z & 1) { f.beginPath(); f.moveTo(480 + x * 160 * k0, y0); f.lineTo(480 + (x + 1) * 160 * k0, y0); f.lineTo(480 + (x + 1) * 160 * k1, y1); f.lineTo(480 + x * 160 * k1, y1); f.fill(); }
    }
    sh.addColorStop(0, 'rgba(8,6,10,.9)'); sh.addColorStop(.35, 'rgba(8,6,10,.15)'); sh.addColorStop(1, 'rgba(0,0,0,.35)'); f.fillStyle = sh; f.fillRect(0, 0, 960, 200);
  }
  tex(x) { return x; } mine(x) { return x; } free() {}
  start() { const g = this.g; g.setTransform(this.cv.width / 1920, 0, 0, this.cv.height / 1080, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.fillStyle = '#000'; g.fillRect(0, 0, 1920, 1080); }
  // A soft light in a colour ('r,g,b').
  glow(x, y, w, h, col, a) {
    if (a <= .01) return;
    let t = this.tints[col];
    if (!t) { t = this.tints[col] = canvas(128, 128)[0]; const q = t.getContext('2d'); q.fillStyle = `rgb(${col})`; q.fillRect(0, 0, 128, 128); q.globalCompositeOperation = 'destination-in'; q.drawImage(this.glowT, 0, 0); }
    const g = this.g; g.globalCompositeOperation = 'lighter'; g.globalAlpha = Math.min(1, a); g.drawImage(t, x - w / 2, y - h / 2, w, h); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
  }
}
const Flat = {
  back(t, { top, mid, low, k = 1, party = 0, rx = 960, ry = 470, crowd = 1 }) {
    const st = this.st, g = st.g, r = g.createLinearGradient(0, 0, 0, 1080);
    r.addColorStop(0, top); r.addColorStop(.62, mid); r.addColorStop(.63, low); r.addColorStop(1, '#050507'); g.globalAlpha = k; g.fillStyle = r; g.fillRect(0, 0, 1920, 1080); g.drawImage(st.floorT, 0, 680, 1920, 400); g.globalAlpha = 1;
    st.glow(960, 860, 1900, 420, '255,150,60', .22 * party * k);
    if (party > 0) {
      const q = g.createRadialGradient(rx, ry, 40, rx, ry, 900); q.addColorStop(0, `rgba(255,150,50,${.75 * party * k})`); q.addColorStop(1, 'rgba(120,20,20,0)'); g.fillStyle = q; g.fillRect(0, 0, 1920, 690);
      const w = g.createRadialGradient(rx, ry, 40, rx, ry, 1000); w.addColorStop(0, `rgba(255,205,110,${.42 * party * k})`); w.addColorStop(1, 'rgba(255,205,110,0)');
      g.save(); g.beginPath(); g.rect(0, 0, 1920, 680); g.clip(); g.fillStyle = w; g.beginPath();
      for (let i = 0; i < 14; i++) { const a = i / 14 * TAU + t * .2; g.moveTo(rx, ry); g.lineTo(rx + Math.cos(a) * 1300, ry + Math.sin(a) * 1300); g.lineTo(rx + Math.cos(a + .2) * 1300, ry + Math.sin(a + .2) * 1300); }
      g.fill(); g.restore();
    }
    if (crowd) {
      g.globalAlpha = k * (.35 + .4 * party); g.drawImage(this.crowdT, 0, 452, 1920, 200); g.globalAlpha = k * (.5 + .4 * party);
      const x = (t * 30) % 1920; g.drawImage(this.boardT, x - 1920, 630, 1920, 52); g.drawImage(this.boardT, x, 630, 1920, 52); g.globalAlpha = 1;
      const f = rng(4); for (let i = 0; i < 70; i++) { const fx = f() * 1920, fy = 480 + f() * 130, per = 1.6 + f() * 3.5, q = ((t + f() * per) % per) / .13; if (q < 1) this.st.glow(fx, fy, 60, 60, '230,240,255', (.4 + .6 * party) * (1 - q)); }
    }
  },
  slab(t, { at, y, h, skew = -.06, word = .62, big = false, up = 0 }) {
    const s = t - at; if (s < 0) return;
    const g = this.st.g, inn = E.out3(span(s, 0, .18)), wd = E.in2(span(s, .18, .30)), sh = s > .3 ? Math.sin(s * 90) * 9 * (1 - span(s, .3, .6)) : 0;
    const W = big ? this.bigW : this.wordT, S = big ? this.bigT : this.slabT;
    g.save(); g.translate(960 - 2300 * (1 - inn) + sh, y + up + sh * .5); g.transform(1, Math.tan(skew), 0, 1, 0, 0);
    g.fillStyle = 'rgba(0,0,0,.45)'; g.fillRect(-1200, -h * .5 + h * .1, 2400, h * 1.08); g.drawImage(S, -1200, -h / 2, 2400, h);
    if (wd > 0) { const k = 2.4 - 1.4 * wd, H = h * word * 1.5 * 1.08, w = H * W.width / W.height; g.globalAlpha = clamp(wd * 3); g.scale(k, k); g.drawImage(W, -w / 2, -H / 2, w, H); }
    g.restore(); g.globalAlpha = 1;
  },
  flashy(a) { if (a > 0) { const g = this.st.g; g.globalAlpha = a; g.fillStyle = '#fff0c4'; g.fillRect(0, 0, 1920, 1080); g.globalAlpha = 1; } },
  // Confetti: two cannons at each moment of `shots`, then a light rain.
  bits(w, shots, seed = 5) {
    if (w <= 0) return;
    const g = this.st.g, r = rng(seed), C = ['#ffc530', '#ffe58a', '#e3242b', '#ffffff', '#2f9bff'];
    const bit = (x, y, a, i) => { g.fillStyle = C[i % 5]; const c = Math.cos(a), h = 21 * Math.abs(Math.sin(a * 1.3)) + 4; g.setTransform(this.st.cv.width / 1920 * c, .2 * c, -.2, this.st.cv.height / 1080, x * this.st.cv.width / 1920, y * this.st.cv.height / 1080); g.fillRect(-11, -h / 2, 22, h); };
    for (const at of shots) for (let i = 0; i < 90; i++) {
      const s = i % 2 ? 1 : -1, v = .35 + .65 * r(), an = (.15 + .5 * r()), sp = r(), q = w - at - i * .002; if (q <= 0 || q > 6) continue;
      const e = (1 - Math.exp(-1.9 * q)) / 1.9; bit(960 + s * (1000 - Math.sin(an) * 1900 * v * e) + Math.sin(q * 2 + i) * 14, 1040 - Math.cos(an) * 2100 * v * e + 150 * (q - e) * (.7 + .6 * sp), q * (3 + 5 * sp) + i, i);
    }
    for (let i = 0; i < 46; i++) { const x = r() * 1920, v = 120 + r() * 110, o = r() * 1200, q = w * v - o; if (q > 0) bit(x + Math.sin(w * 1.4 + i) * 22, q % 1140 - 30, w * (2 + r() * 3) + i, i); }
    g.setTransform(this.st.cv.width / 1920, 0, 0, this.st.cv.height / 1080, 0, 0);
  },
  bursts(w, first, gap, n, seed) {
    const C = ['255,205,80', '255,70,55', '90,180,255', '255,130,215'];
    this.rockets(w, first, gap, n, seed, (i, f, r) => {
      const x = 960 + (i % 2 ? 1 : -1) * (430 + r() * 440), y = 300 + r() * 170, R = 150 + r() * 90, c = C[i % 4]; if (f < 0 || f > 1.7) return;
      this.st.glow(x, y, R * 3, R * 3, c, .5 * (1 - span(f, 0, .5)));
      for (let k = 0; k < 34; k++) { const a = r() * TAU, v = .45 + .55 * r(), e = 1 - Math.exp(-2.6 * f); this.st.glow(x + Math.cos(a) * R * v * e, y + Math.sin(a) * R * v * e + 40 * f * f, 26, 26, c, 1.2 * (1 - f / 1.7)); }
    });
  },
  car(r, x, y, w, { flip = false, rot = 0, a = 1 } = {}) {
    if (!r.photo) return; const g = this.st.g, h = w * r.photo.height / r.photo.width;
    g.save(); g.globalAlpha = a; g.translate(x, y); g.rotate(rot); if (flip) g.scale(-1, 1); g.drawImage(r.photo, -w / 2, -h * .78, w, h); g.restore(); g.globalAlpha = 1;
  },
  step(x, y, w, h, trim, face, a = 1, fh = 1) {
    const g = this.st.g, r = g.createLinearGradient(0, y, 0, y + h); r.addColorStop(0, '#3a3c48'); r.addColorStop(.14, '#24262f'); r.addColorStop(1, '#14151a');
    g.globalAlpha = .55; g.drawImage(this.shadeT(), x - w * .62, y + h - 40, w * 1.24, 90); g.globalAlpha = 1;
    g.fillStyle = '#434652'; g.beginPath(); g.moveTo(x - w / 2 + 26, y - 26); g.lineTo(x + w / 2 - 26, y - 26); g.lineTo(x + w / 2, y + 2); g.lineTo(x - w / 2, y + 2); g.fill();
    g.fillStyle = r; g.fillRect(x - w / 2, y, w, h); g.fillStyle = trim; g.fillRect(x - w / 2, y + 12, w, 7);
    if (face && a > 0) { g.globalAlpha = a; const W = w - 44, H = W * face.height / face.width; g.drawImage(face, x - W / 2, y + 24 + Math.max(0, (h * fh - 30 - H) / 2), W, H); g.globalAlpha = 1; }
  },
  // A soft black spot under things.
  shadeT() { const st = this.st; if (!st.shade) { st.shade = canvas(128, 128)[0]; const q = st.shade.getContext('2d'); q.fillRect(0, 0, 128, 128); q.globalCompositeOperation = 'destination-in'; q.drawImage(st.glowT, 0, 0); } return st.shade; },
  bigs() { const T = this.st.shared; this.bigT = T.slab2 ||= this.st.art.slab2; this.bigW = T.word2 ||= this.st.art.word2; },
};
const TRIM = ['#ffc530', '#d3dbe6', '#e08a46'];

class FlatA extends PodiumA {
  init() {
    this.load(); this.drop = [4.1, 1.75, .85]; this.win = 3.55;
    this.pos = [{ x: 960, y: 660, w: 690, h: 270, s: 232, H: 102 }, { x: 392, y: 742, w: 470, h: 188, s: 192, H: 68 }, { x: 1528, y: 768, w: 470, h: 162, s: 192, H: 58 }].slice(0, this.n);
    this.pos.forEach((p, i) => { p.face = this.face(i, { w: p.s, h: p.H }); });
  }
  draw(t) {
    const st = this.st, w = t - this.win, party = E.out3(span(w, .25, 1.1)), k = E.io(span(t, 0, .7)) * (w < 0 ? 1 - .6 * E.io(span(t, 2.3, 2.8)) : 1);
    st.start(); this.back(t, { top: '#0c0a14', mid: '#3a1016', low: '#17131a', k, party });
    if (w > 0) this.bursts(w, .55, .62, 16, 3);
    this.slab(t, { at: this.win, y: 186, h: 172 });
    for (const i of [1, 2, 0]) {
      const p = this.pos[i]; if (!p) continue; const f = t - this.drop[i];
      this.step(p.x, p.y, p.w, p.h, TRIM[i], p.face, i ? span(f, .1, .4) : span(w, .75, .95));
      if (f > -.32) this.car(this.racers[i], p.x, p.y - (i ? 22 : 6) - (f < 0 ? 900 * (1 - E.in2(1 + f / .32)) : 14 * Math.exp(-6 * f) * Math.abs(Math.sin(f * 14))), i ? 470 : 660, { flip: i === 2 });
    }
    this.bits(w - .3, [0, 3.1, 6.1]); this.flashy(w > .28 ? .6 * (1 - E.out3(span(w, .28, .7))) : 0);
  }
}
class FlatB extends PodiumB {
  init() { this.load(); this.roomT = this.st.art.room; this.win = 1.35; }
  draw(t) {
    const st = this.st, g = st.g, w = t - this.win, on = t < .25 ? 0 : t < .32 ? .5 : t < .42 ? .12 : t < .5 ? .6 : t < .6 ? .3 : .62 + .38 * E.io(span(t, .6, 1.1)), rev = w > .4 && w < 3.2;
    st.start(); g.globalAlpha = .12 + .7 * on; g.drawImage(this.roomT, -30, -20, 1980, 1120); g.globalAlpha = 1;
    this.slab(t, { at: this.win, y: 182, h: 176, word: .64 });
    g.fillStyle = '#1c1d24'; g.strokeStyle = '#ffc530'; g.lineWidth = 9; g.beginPath(); g.ellipse(650, 800, 610, 196, 0, 0, TAU); g.globalAlpha = .3 + .7 * on; g.fill(); g.stroke(); g.globalAlpha = 1;
    st.glow(650, 820, 1500, 420, '255,190,70', .30 * E.out3(span(w, .25, 1)));
    this.car(this.racers[0], 650 + (rev ? Math.sin(t * 61) * 2 : 0), 850 + (rev ? Math.sin(t * 47) * 2 : 0), 1260, { a: .15 + .85 * on });
    this.bits(w - .3, [0, 3.6], 9); this.flashy(w > .28 ? .55 * (1 - E.out3(span(w, .28, .7))) : 0);
  }
}
class FlatC extends PodiumC {
  init() { this.load(); this.bigs(); this.on = [1.15, .75, .35]; this.win = 1.75; this.go = 2.45; }
  draw(t) {
    const st = this.st, g = st.g, b = t - this.go, party = E.out3(span(b, 0, .7)), P = [[960, 830, 760], [440, 700, 470], [1480, 700, 470]].slice(0, this.n);
    st.start(); this.back(t, { top: '#08060c', mid: '#210a0e', low: '#0e0b10', k: span(t, 0, .4), party, crowd: 0, ry: 420 });
    if (b > 0) this.bursts(b, .35, .66, 13, 7);
    const slab = () => this.slab(t, { at: this.win, y: lerp(560, 286, b > 0 ? E.back(span(b, 0, .5)) : 0), h: 392, skew: -.085, word: .7, big: true });
    if (b > 0) slab();
    P.forEach(([x, y, w], i) => {
      const lit = .10 + .9 * party, on = span(t, this.on[i], this.on[i] + .06);
      g.fillStyle = '#17181e'; g.strokeStyle = TRIM[i]; g.lineWidth = 6; g.globalAlpha = .3 + .7 * party; g.beginPath(); g.ellipse(x, y - 6, w * .5, w * .13, 0, 0, TAU); g.fill(); g.stroke(); g.globalAlpha = 1;
      const f = i ? 1 : b < 0 ? .5 : lerp(.5, 1, E.out3(span(b, 0, .44))); this.car(this.racers[i], x, y - (i ? 0 : 130 * (1 - f)), w * f, { a: i || b > 0 ? lit : .06 * on, flip: i === 2 });
      for (const d of [-1, 1]) { const q = (1 - .75 * party) * on; st.glow(x + d * w * .13, y - w * .13, 330, 330, '205,225,255', .9 * q); st.glow(x + d * w * .13, y - w * .13, 900, 34, '205,225,255', .5 * q); }
    });
    if (b <= 0) slab();
    this.bits(b, [0, .35, 3.6], 3); this.flashy(b > 0 ? .6 * (1 - E.out3(span(b, 0, .45))) : 0);
  }
}
class FlatD extends PodiumD {
  init() {
    this.load(); this.up = [2.05, 1.05, .55]; this.win = 1.75; this.don = 2.35; this.stop = 7.2;
    this.pos = [{ x: 960, y: 560, w: 330, h: 230, r: 96 }, { x: 610, y: 620, w: 320, h: 170, r: 78 }, { x: 1310, y: 652, w: 320, h: 138, r: 78 }].slice(0, this.n);
    this.pos.forEach((p, i) => { p.face = this.plate(640, Math.round(640 * (p.h - 30) / (p.w - 44)), 0, (g, W, H) => { fitText(g, String(i + 1), W / 2, H * (i ? .55 : .66), KAN, H * (i ? .62 : .74), 300, i ? TRIM[i] : goldFill, 'center'); if (i) fitText(g, this.racers[i].name, W / 2, H * .90, KAN, 74, W - 20, '#fff', 'center'); }); });
  }
  draw(t) {
    const st = this.st, g = st.g, w = t - this.win, party = E.out3(span(w, .25, 1)), u = t - this.don, end = E.io(span(t, this.stop - .9, this.stop + .2));
    st.start(); this.back(t, { top: '#0a0c1a', mid: '#241034', low: '#14131a', k: E.io(span(t, 0, .5)), party });
    if (w > 0) this.bursts(w, .5, .6, 18, 5);
    this.slab(t, { at: this.win, y: 172, h: 160 });
    for (const i of [1, 2, 0]) {
      const p = this.pos[i]; if (!p) continue; const f = t - this.up[i]; this.step(p.x, p.y, p.w, p.h, TRIM[i], p.face, span(f, 0, .25)); if (f < 0) continue;
      const pop = E.back(span(f, 0, .5)), R = p.r * pop, tw = Math.abs(Math.cos((1 - E.out3(span(f, 0, 1.3))) * 9)), y = p.y - 26 - p.r * pop;
      g.fillStyle = '#101116'; g.strokeStyle = TRIM[i]; g.lineWidth = 7; g.beginPath(); g.ellipse(p.x, y, Math.max(2, R * tw), R, 0, 0, TAU); g.fill(); g.stroke(); const q = R * 1.17; g.drawImage(this.racers[i].pic, p.x - q * tw, y - q, q * 2 * tw, q * 2);
      const c = E.back(span(f, .55, .95)); if (c > 0) { const z = 58 * c, T = st.art[['cup_gold', 'cup_silver', 'cup_bronze'][i]]; g.drawImage(T, p.x + p.w / 2 - 50 - z, p.y - 14 - z * 1.7, z * 2, z * 2); }
    }
    if (u > 0) {
      const inn = E.out3(span(u, 0, .75)), a = u * 5.2 * (1 - end);
      const x = 1010 + Math.cos(a) * 130 * (1 - end) - 1700 * (1 - inn), y = 985 + Math.sin(a) * 34 * (1 - end), r = rng(4);
      for (let i = 0; i < 34; i++) { const born = this.don + i * .14, age = t - born; if (age <= 0 || age > 2 || born > this.stop - .3) continue; const q = age / 2, B = (born - this.don) * 5.2; g.globalAlpha = .34 * (1 - q); g.drawImage(st.art.atlas, 256, 0, 128, 128, 1010 + Math.cos(B) * 130 - 260 + r() * 120 - 200 * q, 850 - 60 * q + r() * 60, 300 + 330 * q, 210 + 230 * q); }
      g.globalAlpha = 1; this.car(this.racers[0], x, y, 740, { flip: end < .5 && Math.sin(a) > 0, rot: Math.sin(a) * .05 * (1 - end) });
    }
    this.bits(w - .3, [0, 5.2, 8.2], 7); this.flashy(w > .28 ? .6 * (1 - E.out3(span(w, .28, .7))) : 0);
  }
}
for (const c of [FlatA, FlatB, FlatC, FlatD]) Object.assign(c.prototype, Flat);
