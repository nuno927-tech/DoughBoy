'use strict';
// Runs the winner's podium on the TV page: takes the racers and their cars,
// plays the four shows in turn with their sound, and keeps it smooth by
// drawing the scene smaller on slow TVs. index.html calls GtPodium.
const GtPodium = (() => {
  const SHOWS = [PodiumA, PodiumB, PodiumC, PodiumD], LETTER = 'ABCD';
  let hold = 17; // calm seconds after each show
  const MODELS = ['nitro', 'bolt', 'slider', 'bruiser', 'buggy', 'zippy'];
  // How the scene is drawn, best first: how wide, how much flies about, floor
  // shine. It ends up on a canvas that is `wide` (Stage.size); only the last
  // one, for the slowest TVs, is left for the TV to enlarge.
  const LEVELS = [[1920, 1, true], [1280, 1, true], [1120, .85, false], [960, .7, false], [848, .6, false], [752, .5, false], [640, .4, false], [640, .35, false]];
  const LAST = LEVELS.length - 1, SMALL = LAST - 1;
  // Milliseconds a picture: what the choice aims for, when it goes one down,
  // and when it gives up the sharp words.
  const SMOOTH = 28, SLOW = 36, SLOWEST = 48;
  let wide = 1920, top = 1, trial = [], again = true; // top: the best size it may still try
  // Every show finds its own size, because one big car is drawn quicker than
  // three. own: size and top per show; from: where a new one starts.
  let from = null; const own = [];
  let stage = null, flat = null, level = 1, tested = 0, cv, box, veil, music, changed, serial = 0, run = null;
  const cars = {}; // key -> { bytes, tex, body }

  const picture = (src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error(src)); i.src = src; });

  // Gets everything ready. 3: the cars in 3D; 1: this TV can't, so pictures.
  // changed(): it went from one to the other; lost(): in the middle of a show.
  let shelf = null, opts = {};
  async function init(o) {
    opts = o;
    cv = o.canvas; box = o.box; veil = o.veil; music = o.music; changed = o.changed;
    const names = ['atlas', 'shadow', 'disc', 'bar', 'crowd', 'board', 'slab', 'slab2', 'word', 'word2', 'one', 'pro', 'cup_gold', 'cup_silver', 'cup_bronze', 'room'], art = {};
    await Promise.all([...names.map(async (n) => { art[n] = await picture(`podium/art/${n}.webp`); }),
      ...['italic 900 80px KanitBI', '40px Audiowide', '40px Russo'].map((f) => document.fonts.load(f))]);
    shelf = art;
    if (o.flat) goFlat('asked'); else go3D(1);
    return kind();
  }
  // one: with WebGL 1 only, should the TV stumble over WebGL 2.
  function go3D(l, one = !!opts.one) {
    try { size(l); stage = new Stage(cv, shelf, { keep: !!opts.keep, one }); size(l); } catch (e) {
      stage = null; if (one) return goFlat(e.message);
      console.log('podium: WebGL 1, ' + e.message); fresh(); return go3D(l, true);
    }
    cv.addEventListener('webglcontextlost', (e) => {
      e.preventDefault(); const was = run; stop();
      // The first time it may have been too much for the TV's memory: once
      // more with a smaller canvas. After that: pictures.
      if (again) { again = false; console.log('podium: 3D went away, once more'); wide = 1280; top = Math.max(level, SMALL - 2); from = [top, top]; own.length = 0; anew(top, one); } else goFlat('3D went away');
      changed(); if (was) opts.lost();
    });
  }
  function anew(l, one) { stage = null; for (const k in cars) cars[k].body = null; fresh(); go3D(l, one); }
  // A new canvas in the place of the old one: a canvas keeps its kind for good.
  function fresh() { const c = document.createElement('canvas'); c.id = cv.id; c.width = 1280; c.height = 720; cv.replaceWith(c); cv = c; }
  const kind = () => stage ? 3 : flat ? 1 : 0;
  // Without 3D (or far too slow at it): the shows made of pictures.
  function goFlat(why) {
    console.log('podium: pictures, ' + why);
    fresh(); stage = null;
    try { flat = new FlatStage(cv, shelf); } catch (_) { flat = null; }
  }
  function size(l) {
    level = l; const [w, k, m] = LEVELS[l], full = l === LAST ? w : Math.max(w, wide);
    if (flat) return;
    if (cv.width !== full) { cv.width = full; cv.height = full * 9 / 16; }
    if (stage) { stage.size(w, w * 9 / 16); if (!run) stage.fxK = k; stage.shine = m; }
  }
  // One whole picture of a show.
  function paint(show, t) { show.draw(t); if (stage) stage.end(); }

  // ------------------------------------------------------------- the cars
  function addCar(key, packed) { try { cars[key] = { ...cars[key], bytes: inflate(packed) }; } catch (e) { console.log('podium: bad car ' + e.message); } }
  function addPaint(key, img) { cars[key] = { ...cars[key], tex: img }; }
  function body(key) {
    const c = cars[key];
    if (!stage || !c || !c.bytes || !c.tex) return null;
    if (!c.body) { try { c.body = stage.car(c.bytes, c.tex, level > 1); } catch (e) { console.log('podium: ' + e.message); delete cars[key]; return null; } }
    return c.body;
  }
  function addPhoto(key, img) { cars[key] = { ...cars[key], photo: img }; }
  const hasCar = (key) => { const c = cars[key]; return !!c && (stage ? !!(c.bytes && c.tex) : !!c.photo); };
  // The graphics chip only keeps the cars of the race that is on.
  function trim(keep) { for (const k in cars) if (cars[k].body && !keep.includes(k)) { if (stage) stage.dropCar(cars[k].body); cars[k].body = null; } }

  // Is the banner of the picture just drawn (show A) really gold?
  function golden(gl) {
    const px = new Uint8Array(4 * 64), W = cv.width, H = cv.height;
    return [[.12, .235], [.3, .195], [.86, .117]].filter(([x, y]) => {
      gl.readPixels(Math.round(x * W), Math.round((1 - y) * H), 8, 8, gl.RGBA, gl.UNSIGNED_BYTE, px);
      let r = 0, b = 0; for (let i = 0; i < 256; i += 4) { r += px[i] / 64; b += px[i + 2] / 64; } return r > 130 && r - b > 60;
    }).length > 1;
  }

  // How long one busy picture takes this TV, to choose the size. Once, with
  // the first car that comes in (in the lobby).
  function test() {
    const key = Object.keys(cars).find(hasCar);
    if (!stage || tested || run || !key) return tested;
    const pic = canvas(64, 64)[0], r = { name: '', car: '', big: '', pic, src: '', body: body(key) };
    if (!r.body) return 0;
    const s = new PodiumA(stage, { top: [r, r, r], rest: [], tag: '' }, box), gl = stage.gl, px = new Uint8Array(4);
    s.init();
    // Several pictures in a row and then one look at a pixel: that waits for
    // all of them, and leaves the two chips to work side by side as in a show.
    const time = (n) => { const t0 = performance.now(); for (let i = 0; i < n; i++) paint(s, 6 + i * .1); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); return (performance.now() - t0) / n; };
    size(1); time(2); // the first ones also build the shaders
    if (stage.two && !golden(gl)) { s.done(); console.log('podium: WebGL 1, the picture is not right'); anew(1, true); return test(); }
    tested = time(4);
    if (tested < 10) { top = 0; size(0); } else if (tested > SMOOTH) {
      const at = (l) => { size(l); time(1); return time(4); }, area = (l) => LEVELS[l][0] ** 2;
      // Is the last step, on the big canvas, a heavy one here? Then a smaller
      // canvas leaves more for the cars.
      const a = at(SMALL), b = (wide = 1280, at(SMALL)); if (a - b < 7) wide = 1920;
      // Two sizes tell what a pixel costs, and so the best one that is smooth.
      const low = wide < 1920 ? b : a, high = at(2), per = (high - low) / (area(2) - area(SMALL)); let l = 2;
      while (l < SMALL && low + per * (area(l) - area(SMALL)) > SMOOTH) l++;
      if (low > SLOWEST) l = LAST;
      size(l); top = Math.max(1, l - 2); // in a show it may turn out to be quicker
      trial = [a, b, high]; if (l === LAST) trial.push(at(LAST));
    }
    from = [level, top]; s.done();
    if (trial[3] > 90) { goFlat('too slow, ' + Math.round(trial[3]) + ' ms'); if (changed) changed(); }
    return tested;
  }

  // ------------------------------------------------------------- the sound
  let ac = null, out = null; const sounds = {}, playing = [];
  function sound(name) {
    if (!ac) { const C = window.AudioContext || window.webkitAudioContext; if (!C) return Promise.reject(new Error('no sound')); 
      ac = new C(); out = ac.createDynamicsCompressor(); // the big moments stay loud but never crackle
      out.threshold.value = -18; out.knee.value = 12; out.ratio.value = 3; out.attack.value = .004; out.release.value = .18;
      const g = ac.createGain(); g.gain.value = .88; out.connect(g); g.connect(ac.destination); // room for the music under it
    }
    return sounds[name] || (sounds[name] = fetch(`podium/snd/${name}.ogg`).then((r) => { if (!r.ok) throw new Error(name); return r.arrayBuffer(); }).then((b) => new Promise((ok, no) => ac.decodeAudioData(b, ok, no))));
  }
  // Plays name `at` seconds into the show that began at t0 (sound clock).
  function play(name, t0, at, gain, r) {
    sound(name).then((b) => {
      if (run !== r || r.t0s !== t0) return;
      const late = ac.currentTime - (t0 + at); if (late > b.duration - .1) return;
      const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = b; g.gain.value = gain; s.connect(g); g.connect(out);
      if (late > 0) { g.gain.setValueAtTime(0, ac.currentTime); g.gain.linearRampToValueAtTime(gain, ac.currentTime + .05); s.start(0, late); } else s.start(t0 + at);
      const p = { s, g }; playing.push(p); s.onended = () => { const i = playing.indexOf(p); if (i >= 0) playing.splice(i, 1); };
    }).catch((e) => console.log('podium sound: ' + (e && e.message)));
  }
  function quiet(sec = .35) { for (const { s, g } of playing.splice(0)) { try { g.gain.cancelScheduledValues(0); g.gain.setTargetAtTime(0, ac.currentTime, sec / 3); s.stop(ac.currentTime + sec); } catch (_) {} } }
  const HELLO = [[[1, 1.92, .46], [2, 1.02, .42]], [], [[1, .71, .56], [2, .31, .52]], []]; // when 2nd and 3rd touch the gas
  const model = (r) => MODELS.includes(r.model) ? r.model : 'zippy';
  // Loads the sound of the next show for the cars that may win it.
  function prepare(racers, i) {
    const names = new Set(['bed_' + LETTER[i]]);
    for (const r of racers) { names.add(LETTER[i] + '_' + model(r)); if (HELLO[i].length) names.add('blip_' + model(r)); }
    for (const n of names) sound(n).catch(() => {});
  }

  // -------------------------------------------------------------- the show
  // d: { racers: [{ name, pro, car, model, big, lab, rating, pic, src, key, place, out }] in order, tag }
  async function start(d, first, { delay = 0, onShow = () => {}, once = false, gain = 1 } = {}) {
    stop(); clearTimeout(rest); size(level);
    const r = run = { id: ++serial, d, i: first, n: 0, gain, once }, due = performance.now() + delay;
    prepare(d.racers.slice(0, 1), first);
    const top = d.racers.filter((x) => x.place && !x.out).slice(0, 3);
    if (!top.length || !kind()) { run = null; return false; }
    // Cars still on their way get a moment more.
    for (let k = 0; k < 40 && top.some((x) => x.key && !hasCar(x.key)); k++) { await new Promise((ok) => setTimeout(ok, 50)); if (run !== r) return false; }
    trim(top.map((x) => x.key));
    for (const x of top) { x.body = body(x.key); x.photo = (cars[x.key] || {}).photo; }
    if (!(stage ? top[0].body : top[0].photo)) { run = null; return false; }
    r.data = { top, rest: d.racers.filter((x) => !top.includes(x)), tag: d.tag };
    build(r);
    await new Promise((ok) => setTimeout(ok, Math.max(0, due - performance.now()))); if (run !== r) return false;
    onShow(); curtain(false); clock(r); requestAnimationFrame((t) => frame(r, t));
    return true;
  }
  // Makes a show and draws one late moment of it behind the curtain, so
  // nothing has to be made while it plays.
  function build(r) {
    if (r.show) r.show.done();
    if (stage) { if (from) [level, top] = own[r.i] || from; size(level); stage.fxK = LEVELS[level][1]; }
    const S = (stage ? SHOWS : [FlatA, FlatB, FlatC, FlatD])[r.i]; r.show = new S(stage || flat, r.data, box); r.len = S.len;
    r.show.init(); paint(r.show, S.len * .6); r.show.page(0); if (stage) stage.gl.finish(); paint(r.show, 0);
    prepare(r.data.top.slice(0, 1), r.i); for (const [p] of HELLO[r.i]) if (r.data.top[p]) sound('blip_' + model(r.data.top[p])).catch(() => {});
  }
  function clock(r) {
    let lag = 0; const g = r.gain * (r.n ? .5 : 1);
    r.t0s = 0;
    if (ac) { if (ac.state !== 'running') ac.resume().catch(() => {}); lag = Math.min(.3, ac.outputLatency || ac.baseLatency || 0); r.t0s = ac.currentTime + .03; }
    r.t0 = performance.now() + (ac ? 30 + lag * 1000 : 0); r.slow = r.seen = r.last = r.was = 0;
    if (ac) {
      play('bed_' + LETTER[r.i], r.t0s, 0, .95 * g, r); play(LETTER[r.i] + '_' + model(r.data.top[0]), r.t0s, 0, .86 * g, r);
      for (const [p, at, v] of HELLO[r.i]) if (r.data.top[p]) play('blip_' + model(r.data.top[p]), r.t0s, at, v * g, r);
    }
    loud(.3);
  }
  function loud(v) { if (music) music.volume = v; }
  const curtain = (on) => { veil.style.opacity = on ? 1 : 0; };
  function frame(r, now) {
    if (run !== r) return;
    requestAnimationFrame((t) => frame(r, t));
    if (r.wait) return;
    const t = Math.max(0, (now - r.t0) / 1000);
    // Too slow for this TV: a smaller scene. Time to spare: a sharper one, and
    // back again if that is not as smooth.
    if (r.last && t > .6) { // the first moment is never smooth
      const dt = now - r.last; r.seen++; r.slow += (Math.min(dt, 250) - r.slow) / Math.min(r.seen, 30); r.ms = r.slow;
      const turn = (l) => { size(l); own[r.i] = [level, top]; r.seen = r.slow = 0; }, late = r.seen > 40 && r.slow > (level < SMALL ? SLOW : SLOWEST);
      if (stage && level < LAST && (late || (r.was && level < SMALL && r.seen > 40 && r.slow > r.was * 1.1))) {
        top = level + 1; r.was = 0; turn(top); if (late && from) from = [Math.max(from[0], level), Math.max(from[1], level - 1)];
      } else if (stage && r.seen > 90 && r.slow < 20.5 && level > top) { r.was = Math.min(r.was || 99, r.slow); turn(level - 1); }
    }
    r.last = now;
    paint(r.show, t); r.show.page(t);
    if (t > r.len - 1.5 && music && music.volume < .7) loud(Math.min(.7, .3 + (t - r.len + 1.5) * .2));
    if (t > r.len + hold && !r.wait) {
      if (r.once) return;
      r.wait = true; curtain(true); quiet();
      setTimeout(() => { if (run !== r) return; r.i = (r.i + 1) % SHOWS.length; r.n++; build(r); r.wait = false; curtain(false); clock(r); }, 450);
    }
  }
  let rest = 0;
  function stop() {
    const r = run; run = null; quiet(); loud(.7);
    if (r && r.show) r.show.done();
    // The TV's memory is for the race now.
    clearTimeout(rest); if (r && stage) rest = setTimeout(() => { if (!run && stage) { trim([]); cv.width = cv.height = 16; stage.size(16, 16); } }, 4000);
    if (veil) curtain(true);
  }

  // For the small line of the try-out.
  function info() {
    const r = run, e = stage && stage.gl.getExtension('WEBGL_debug_renderer_info'), c = e ? String(stage.gl.getParameter(e.UNMASKED_RENDERER_WEBGL)) : '';
    return [kind() === 3 ? '3D' : 'PICTURES', r && r.ms ? Math.round(1000 / r.ms) + ' fps' : '', stage ? `${stage.w}x${stage.h} on ${cv.width}x${cv.height}` : `${cv.width}x${cv.height}`, `test ${[tested, ...trial].map((x) => Math.round(x)).join(' ')} ms`, stage ? 'WebGL ' + (stage.two ? 2 : 1) : '', (c.match(/(Mali|PowerVR|Adreno|Vivante|Immortalis|VideoCore|SwiftShader)[^,()]*/i) || [''])[0].trim(), 'sound ' + (ac ? ac.state : 'off')].filter(Boolean).join(' · ');
  }

  return { init, addCar, addPaint, addPhoto, hasCar, test, prepare, start, stop, size, info, paint: (t) => run && paint(run.show, t), get kind() { return kind(); }, set hold(v) { hold = v; },
    get on() { return !!run; }, get run() { return run; }, get level() { return level; }, get ms() { return tested; }, get stage() { return stage; }, get sound() { return ac ? ac.state : 'off'; }, get voices() { return playing.length; } };
})();

// Unpacks zlib data (the phone's cars): the usual inflate, nothing else.
function inflate(src) {
  let pos = 2, bits = 0, nb = 0, out = new Uint8Array(Math.max(1 << 16, src.length * 10)), n = 0;
  const need = (k) => { if (n + k > out.length) { const o = new Uint8Array(Math.max(out.length * 2, n + k)); o.set(out); out = o; } };
  const take = (k) => { while (nb < k) { if (pos >= src.length) throw new Error('cut short'); bits |= src[pos++] << nb; nb += 8; } const v = bits & ((1 << k) - 1); bits >>>= k; nb -= k; return v; };
  const tree = (len) => { const cnt = new Uint16Array(16), first = new Uint16Array(17), sym = new Uint16Array(len.length); for (const l of len) cnt[l]++; cnt[0] = 0; for (let i = 1; i < 16; i++) first[i + 1] = first[i] + cnt[i]; const o = first.slice(); len.forEach((l, s) => { if (l) sym[o[l]++] = s; }); return { cnt, sym }; };
  const read = (t) => { let code = 0, first = 0, idx = 0; for (let l = 1; l < 16; l++) { if (!nb) { if (pos >= src.length) throw new Error('cut short'); bits = src[pos++]; nb = 8; } code |= bits & 1; bits >>>= 1; nb--; const c = t.cnt[l]; if (code - c < first) return t.sym[idx + code - first]; idx += c; first = (first + c) << 1; code <<= 1; } throw new Error('bad code'); };
  const LB = [3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258], LX = [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0];
  const DB = [1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537, 2049, 3073, 4097, 6145, 8193, 12289, 16385, 24577], DX = [0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13, 13];
  let last = 0;
  while (!last) {
    last = take(1); const kind = take(2);
    if (kind === 0) {
      bits = nb = 0; const len = src[pos] | src[pos + 1] << 8; pos += 4; if (pos + len > src.length) throw new Error('cut short');
      need(len); out.set(src.subarray(pos, pos + len), n); n += len; pos += len; continue;
    }
    if (kind === 3) throw new Error('bad block');
    let lt, dt;
    if (kind === 1) { const l = new Array(288); for (let i = 0; i < 288; i++) l[i] = i < 144 ? 8 : i < 256 ? 9 : i < 280 ? 7 : 8; lt = tree(l); dt = tree(new Array(30).fill(5)); } else {
      const hl = take(5) + 257, hd = take(5) + 1, hc = take(4) + 4, cl = new Array(19).fill(0), ord = [16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15];
      for (let i = 0; i < hc; i++) cl[ord[i]] = take(3);
      const ct = tree(cl), l = [];
      while (l.length < hl + hd) { const s = read(ct); if (s < 16) l.push(s); else { const v = s === 16 ? l[l.length - 1] : 0; let k = s === 16 ? 3 + take(2) : s === 17 ? 3 + take(3) : 11 + take(7); while (k--) l.push(v); } }
      lt = tree(l.slice(0, hl)); dt = tree(l.slice(hl, hl + hd));
    }
    for (;;) {
      const s = read(lt);
      if (s < 256) { need(1); out[n++] = s; continue; }
      if (s === 256) break;
      const len = LB[s - 257] + take(LX[s - 257]), ds = read(dt), dist = DB[ds] + take(DX[ds]); need(len);
      for (let i = 0; i < len; i++, n++) out[n] = out[n - dist];
    }
  }
  return out.subarray(0, n);
}
