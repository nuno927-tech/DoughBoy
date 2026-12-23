"use strict";
// A small WebGL 1 stage for the winner's podium: the garage's own cars (the
// phone sends them as triangles), steps, lights, confetti, sparks, smoke and
// fireworks. Everything is a function of time, so any moment can be drawn.
// Used by shows.js; podium.js runs the lot.
const TAU = Math.PI * 2;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a, b, t) => a + (b - a) * t;
const span = (t, a, b) => clamp((t - a) / (b - a));
const E = {
  lin: t => t,
  io: t => t * t * (3 - 2 * t),
  out3: t => 1 - (1 - t) ** 3,
  out5: t => 1 - (1 - t) ** 5,
  in2: t => t * t,
  in3: t => t * t * t,
  back: t => 1 + 2.70158 * (t - 1) ** 3 + 1.70158 * (t - 1) ** 2,
};
function rng(a) {
  return () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const hex = h => [((h >> 16) & 255) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255];

// ---------------------------------------------------------------- maths
const V = {
  add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]],
  sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  mul: (a, k) => [a[0] * k, a[1] * k, a[2] * k],
  dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  unit: a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; },
  mix: (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)],
};
const M = {
  id: () => new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]),
  mul(a, b) {
    const o = new Float32Array(16);
    for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) {
      o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
    }
    return o;
  },
  chain: (...ms) => ms.reduce((a, b) => M.mul(a, b)),
  move: (x, y, z) => { const o = M.id(); o[12] = x; o[13] = y; o[14] = z; return o; },
  scale: (x, y = x, z = x) => { const o = M.id(); o[0] = x; o[5] = y; o[10] = z; return o; },
  rx: a => { const o = M.id(), c = Math.cos(a), s = Math.sin(a); o[5] = c; o[6] = s; o[9] = -s; o[10] = c; return o; },
  ry: a => { const o = M.id(), c = Math.cos(a), s = Math.sin(a); o[0] = c; o[2] = -s; o[8] = s; o[10] = c; return o; },
  rz: a => { const o = M.id(), c = Math.cos(a), s = Math.sin(a); o[0] = c; o[1] = s; o[4] = -s; o[5] = c; return o; },
  persp(fov, asp, n, f) {
    const t = 1 / Math.tan(fov / 2), o = new Float32Array(16);
    o[0] = t / asp; o[5] = t; o[10] = (f + n) / (n - f); o[11] = -1; o[14] = 2 * f * n / (n - f);
    return o;
  },
  look(eye, at, up = [0, 1, 0]) {
    const z = V.unit(V.sub(eye, at)), x = V.unit(V.cross(up, z)), y = V.cross(z, x);
    return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0,
      -V.dot(x, eye), -V.dot(y, eye), -V.dot(z, eye), 1]);
  },
  pt(m, p) {
    const w = m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15];
    return [(m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12]) / w,
      (m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13]) / w,
      (m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14]) / w];
  },
};
const ID = M.id();

// ------------------------------------------------------------- shaders
const SOLID_V = `
attribute vec3 aP, aN; attribute vec4 aC; attribute vec2 aU; attribute float aM;
uniform mat4 uVP, uM, uPart; uniform vec4 uA[11]; uniform vec4 uB[11];
varying vec3 vN, vW; varying vec4 vC; varying vec2 vU; varying vec4 vA, vB; varying vec3 vK; varying float vY;
void main() {
  vec4 l = uPart * vec4(aP / 128., 1.);
  vec4 w = uM * l;
  int m = int(aM + .5);
  vA = uA[m]; vB = uB[m];
  vK = vec3(m == 8 ? 1. : 0., m == 5 ? 1. : 0., m == 6 ? 0. : 1.);
  vN = mat3(uM[0].xyz, uM[1].xyz, uM[2].xyz) * (mat3(uPart[0].xyz, uPart[1].xyz, uPart[2].xyz) * aN);
  vW = w.xyz; vC = aC; vU = aU; vY = l.y;
  gl_Position = uVP * w;
}`;
const SOLID_F = `
precision highp float;
varying vec3 vN, vW; varying vec4 vC; varying vec2 vU; varying vec4 vA, vB; varying vec3 vK; varying float vY;
uniform sampler2D uTex; uniform vec3 uEye, uKey, uKeyC, uRim, uRimC, uRim2, uRim2C, uAmb, uWarm;
uniform float uAo, uLit, uEnv, uMirror, uGlow; uniform vec4 uGleam;
float sm(float a, float b, float x) { float t = clamp((x - a) / (b - a), 0., 1.); return t * t * (3. - 2. * t); }
// What a reflected ray sees: the garage's showroom, with the podium's warm
// lights. d is how much of it one point of the screen takes in: where that is
// more than the bright line of the horizon, the line gets wider and fainter
// instead of breaking up into dots.
vec3 env(vec3 r, vec2 d) {
  vec3 low = mix(vec3(.227, .255, .314) + uWarm * .10, vec3(.055, .063, .082), sm(-.02, -.4, r.y));
  float v = .16 + .1 * (1. - r.y);
  v += .85 * (1. - sm(-d.y, .07 + d.y, r.y)) * .09 / (.09 + d.y);
  float strip = mix(sm(.55, .95, abs(cos(r.x * 6.))), .4, min(d.x * 2., 1.)) * sm(.45, .6, r.y);
  v += .95 * strip;
  v += .5 * sm(.68, .9, r.y) * (1. - sm(.2, .5, abs(r.z)));
  v = clamp(v, 0., 1.);
  vec3 c = v * vec3(.96, .98, 1.);
  c = mix(c, c * (vec3(1.) + uWarm * .22), .8);
  return mix(low, c, sm(-.02 - d.y, -.02 + d.y, r.y));
}
void main() {
  vec3 tx = texture2D(uTex, vU).rgb;
  vec3 base = vC.a < .5 ? vC.rgb : tx;
  vec3 n = normalize(vN), v = normalize(uEye - vW), l = uKey;
  float ndv = clamp(dot(n, v), 0., 1.);
  float ao = mix(1., .5 + .5 * clamp((vY - 6.) / 18., 0., 1.), uAo);
  float k = (vA.x + vA.y * max(0., dot(n, l))) * ao;
  vec3 c = base * k * uKeyC;
  float q = 1. - ndv, q3 = q * q * q;
  c += vK.z * q3 * max(0., dot(n, uRim)) * uRimC;
  c += vK.z * q * q * max(0., dot(n, uRim2)) * uRim2C;
  float g = vK.x * q * .55;
  c += (vec3(.95, .88, 1.) - c) * g;
  float fr = vB.x + (vB.y - vB.x) * q * q * q * q;
  vec3 r = reflect(-v, n), e = env(r, max(fwidth(r.xy), .001)) * uEnv;
  e = mix(e, clamp(e * base * max(vB.w, 1.), 0., 1.), step(.5, vB.w));
  c = mix(c, e, fr);
  float ndh = max(0., dot(n, normalize(l + v)));
  float s1 = pow(ndh, vA.w), s3 = s1 * s1 * s1;
  float s = vA.z * s1 + vB.z * .7 * s3 * s3;
  c += s * uKeyC;
  // A sweep of light across the car, as in the garage after fitting a part.
  if (uGleam.w > 0.) {
    float d = (dot(vW, vec3(uGleam.x, uGleam.y, 0.)) - uGleam.z) / 16.;
    c += (c * .9 + .12) * uGleam.w * exp(-d * d);
  }
  c = mix(c, base * uGlow, vK.y);
  c *= mix(uLit, max(uLit, .9), vK.y);
  float a = 1.;
  if (uMirror > 0.) { a = clamp(1. + vW.y / uMirror, 0., 1.); c *= a; }
  gl_FragColor = vec4(clamp(c, 0., 1.), 1.);
}`;
const QUAD_V = `
attribute vec3 aP; attribute vec2 aU; uniform mat4 uVP; varying vec2 vU; varying vec3 vW;
void main() { vU = aU; vW = aP; gl_Position = uVP * vec4(aP, 1.); }`;
const DECAL_F = `
precision highp float; varying vec2 vU; uniform sampler2D uTex; uniform vec4 uCol; uniform vec4 uSheen;
void main() {
  vec4 c = texture2D(uTex, vU) * uCol;
  if (uSheen.w > 0.) { float d = (vU.x + vU.y * uSheen.z - uSheen.x) / uSheen.y; c.rgb += c.a * uSheen.w * exp(-d * d) * vec3(1., .97, .88); }
  gl_FragColor = c;
}`;
const SPRITE_V = `
attribute vec3 aP; attribute vec2 aU; attribute vec4 aC; uniform mat4 uVP; varying vec2 vU; varying vec4 vC;
void main() { vU = aU; vC = aC; gl_Position = uVP * vec4(aP, 1.); }`;
const SPRITE_F = `
precision mediump float; varying vec2 vU; varying vec4 vC; uniform sampler2D uTex;
void main() { gl_FragColor = texture2D(uTex, vU).a * vC; }`;
const BACK_F = `
precision highp float; varying vec2 vU; uniform vec2 uRes; uniform vec3 uTop, uMid, uLow;
uniform vec4 uG[4]; uniform vec3 uGC[4]; uniform float uK, uHor; uniform vec4 uRay; uniform vec4 uRayC;
void main() {
  vec2 p = vec2(vU.x * uRes.x / uRes.y, vU.y);
  vec3 c = vU.y > uHor ? mix(uMid, uTop, clamp((vU.y - uHor) / (1. - uHor), 0., 1.)) : mix(uLow, uMid, clamp(vU.y / max(uHor, .001), 0., 1.));
  for (int i = 0; i < 4; i++) {
    vec2 d = (p - uG[i].xy) / vec2(uG[i].z, uG[i].w);
    float f = exp(-dot(d, d));
    c += uGC[i] * f;
  }
  if (uRayC.a > 0.) {
    vec2 d = (p - uRay.xy) * vec2(1., 1. / .72);
    float r = length(d);
    float an = atan(d.y, d.x) + uRay.z;
    float w = abs(mod(an, 6.2831853 / 14.) - 6.2831853 / 28.);
    float ray = 1. - smoothstep(.075, .10, w);
    c += uRayC.rgb * uRayC.a * ray * max(0., 1. - r / uRay.w);
  }
  gl_FragColor = vec4(c * uK, 1.);
}`;
// The backdrop is worked out small and blown up, with a little noise so the
// dark blends show no steps.
const BLOW_F = `
precision highp float; varying vec2 vU; uniform sampler2D uTex;
float h(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main() { gl_FragColor = vec4(texture2D(uTex, vU).rgb + (h(gl_FragCoord.xy) - .5) / 160., 0.); }`;
// The small scene, enlarged to the whole canvas.
const DERIV = '#extension GL_OES_standard_derivatives : enable\n';
const GROW_F = `
precision highp float; varying vec2 vU; uniform sampler2D uTex;
void main() { gl_FragColor = vec4(texture2D(uTex, vU).rgb, 1.); }`;
// A picture's fine lines on top of the enlarged scene (see Stage.end): the
// picture less its blurred copy, where nothing stands in front of it.
const FINE_V = `
attribute vec3 aP; attribute vec2 aU; uniform mat4 uVP; varying vec2 vU; varying vec4 vS;
void main() { vU = aU; gl_Position = vS = uVP * vec4(aP, 1.); }`;
const FINE_F = `
precision highp float; varying vec2 vU; varying vec4 vS; uniform sampler2D uTex, uLo, uLow; uniform vec4 uCol, uSheen;
void main() {
  vec4 l = texture2D(uLow, vS.xy / vS.w * .5 + .5), a = texture2D(uTex, vU) * uCol, b = texture2D(uLo, vU) * uCol;
  if (uSheen.w > 0.) { // the same light runs over the sharp one and the blurred one
    float q = (vU.x + vU.y * uSheen.z - uSheen.x) / uSheen.y; vec3 s = uSheen.w * exp(-q * q) * vec3(1., .97, .88);
    a.rgb = min(a.rgb + a.a * s, 1.); b.rgb = min(b.rgb + b.a * s, 1.);
  }
  vec3 g = l.rgb - b.rgb, d = clamp(g / max(1. - b.a, .25), 0., 1.); // what shows through at its edges
  g = max(g, 0.) * smoothstep(.93, 1., l.rgb); // a glow in front that is as bright as can be hides dark lines too
  gl_FragColor = vec4(l.rgb + (a.rgb - b.rgb - (a.a - b.a) * d + g) * (1. - l.a), 1.);
}`;
// Sprites that move by themselves: kind 0 a firework, 1 sparks, 2 tyre smoke.
const MOVE_V = `
attribute vec2 aP; attribute vec4 aD, aE; attribute float aF;
uniform mat4 uVP; uniform vec3 uR, uU, uEye, uO, uC1, uC2; uniform vec4 uT; uniform float uKind, uK;
varying vec2 vU; varying vec4 vC;
void main() {
  vec3 p, c, r = uR, u = uU; float a, w, h, cell = 0., add = 0.;
  if (uKind < .5) { // aD way and speed, aE second colour, trail, number
    float j = aE.y, tt = uT.x - j * .045, q = max(tt, 0.), k = clamp(q / uT.y, 0., 1.);
    p = uO + aD.xyz * uT.z * aD.w * (1. - exp(-2.6 * q)); p.y -= 46. * q * q;
    float tw = uT.x > uT.y * .55 ? .55 + .45 * sin(uT.x * 40. + aE.z * 7.) : 1.;
    a = pow(1. - k, 1.3) * tw * (1. - j * .24) * step(.0001, tt);
    c = aE.x > .55 ? uC2 : uC1; c = mix(c, vec3(1.), j > .5 ? 0. : .45 * (1. - k));
    w = h = uT.w * (1.25 - j * .2);
  } else if (uKind < 1.5) { // aD life, start, way; aE speed
    float life = aD.x, age = fract(uT.x / life + aD.y) * life, v = uT.y * aE.x, k = age / life;
    vec3 d = vec3(aD.z * uT.z * v, v, aD.w * uT.z * v);
    p = uO + d * age; p.y -= 215. * age * age; d.y -= 430. * age;
    float sp = length(d); u = d / sp; r = normalize(cross(u, uEye - p));
    c = mix(vec3(1., .97, .82), uC1, k); a = (1. - k) * 1.1; w = uT.w * .8; h = 7. + sp * .03; cell = 4.;
  } else { // aD where and which way, aE when, how long, two dice; aF a third
    float age = uT.x - aE.x, q = max(age, 0.), k = clamp(q / aE.y, 0., 1.), e = 1. - exp(-1.6 * q);
    p = vec3(aD.x + aD.z * 75. * e, 9. + 34. * e * (.5 + aF), aD.y + aD.w * 55. * e);
    float t = aE.w * 6.283 + q * (aF - .5), cs = cos(t), sn = sin(t); r = uR * cs + uU * sn; u = uU * cs - uR * sn;
    c = mix(vec3(.95, .93, .92), vec3(1., .84, .58), .35 * aE.z);
    a = .40 * pow(1. - k, 1.4) * clamp(q / .12, 0., 1.) * step(k, .999); w = h = 34. + 120. * e; cell = 2.; add = 1.;
  }
  a *= uK;
  float on = step(.002, a);
  p += (r * aP.x * w + u * aP.y * h) * .5 * on;
  vU = vec2(mod(cell, 4.) * .25 + .002 + (aP.x + 1.) * .123, floor(cell / 4.) * .5 + .004 + (1. - aP.y) * .246);
  vC = vec4(c * a, a * add);
  gl_Position = uVP * vec4(p, 1.);
}`;
const FLOOR_F = `
precision highp float; varying vec3 vW; uniform vec3 uEye; uniform vec4 uPool[4]; uniform vec3 uPoolC[4];
uniform vec3 uA, uB, uFog; uniform vec4 uF; uniform float uK;
float h(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main() {
  vec2 q = vW.xz / uF.x;
  vec2 fw = fwidth(q) * .75;
  vec2 f = fract(q * .5) * 2.;
  // A soft-edged checker.
  vec2 s = clamp((abs(f - 1.) - .5) / max(fw, vec2(.0001)) + .5, 0., 1.);
  float m = abs(s.x - s.y);
  float far = clamp(length(vW.xz) / uF.y, 0., 1.);
  float fine = clamp(1. - max(fw.x, fw.y) * 1.1, 0., 1.);
  vec3 c = mix(mix(uA, uB, .5), mix(uA, uB, m), fine);
  vec3 add = vec3(0.);
  for (int i = 0; i < 4; i++) {
    vec2 d = (vW.xz - uPool[i].xy) / uPool[i].zw;
    add += uPoolC[i] * exp(-dot(d, d)) * (.55 + .45 * m);
  }
  float fog = far * far;
  c = mix(c + add, uFog, fog);
  float v = clamp(normalize(uEye - vW).y, 0., 1.);
  float refl = uF.z + (1. - uF.z) * pow(1. - v, 4.) * .8;
  float a = mix(1. - refl, 1., fog);
  c = c * uK + (h(gl_FragCoord.xy) - .5) / 180.;
  gl_FragColor = vec4(c * a, a);
}`;
const CONF_V = `
attribute vec2 aP; attribute vec4 aR, aQ; uniform mat4 uVP; uniform vec4 uT; uniform vec3 uO, uD; uniform vec4 uS; uniform vec4 uF; uniform vec3 uC[6]; uniform vec3 uFl;
varying vec4 vC; varying float vM; varying vec2 vP;
void main() {
  float age, y0; vec3 p; vP = aP;
  float spin = aQ.z * 6.28;
  if (uT.y < .5) { // a cannon
    age = uT.x - aQ.w * uT.z;
    vec3 d = normalize(uD + uS.x * (aR.xyz * 2. - 1.));
    float sp = uS.y * (.30 + .70 * aR.w), kk = uS.z;
    float a = max(age, 0.), e = 1. - exp(-kk * a);
    p = uO + d * sp * e / kk;
    p.y -= uS.w * (.65 + .7 * aQ.x) * (a - e / kk);
    p.x += sin(a * (1.5 + 2. * aQ.y) + spin) * 5. * min(a, 3.);
    p.z += cos(a * (1.2 + 2. * aQ.x) + spin) * 5. * min(a, 3.);
  } else { // rain over a box: uO middle top, uD size, falls for ever
    float vt = uS.w * (.65 + .7 * aQ.x);
    age = uT.x - aQ.w * (uD.y / vt);
    float fall = max(age, 0.) * vt;
    p = vec3(uO.x + (aR.x - .5) * uD.x, uO.y - mod(fall, uD.y), uO.z + (aR.z - .5) * uD.z);
    p.x += sin(age * (1.2 + 1.6 * aQ.y) + spin) * 14.;
  }
  float on = step(0., age) * step(age, uT.w) * step(uF.z, p.y);
  float a1 = age * (3. + 6. * aQ.y) + spin, a2 = age * (2. + 5. * aQ.x) + spin * 1.7;
  float ca = cos(a1), sa = sin(a1), cb = cos(a2), sb = sin(a2);
  vec2 c = aP * uF.x * (.7 + .6 * aR.y) * on;
  c.x *= .62;
  vec3 o = vec3(c.x * ca, c.y * cb + c.x * sa * sb, c.x * sa * cb - c.y * sb);
  float face = abs(cb * ca);
  int i = int(floor(aR.z * 5.999));
  vec3 col = uC[0];
  if (i == 1) col = uC[1]; else if (i == 2) col = uC[2]; else if (i == 3) col = uC[3]; else if (i == 4) col = uC[4]; else if (i == 5) col = uC[5];
  float glint = pow(face, 24.) * .75;
  vC = vec4(col * (.42 + .62 * face) + glint + uFl, 1.) * uF.y * clamp((uT.w - age) * 1.2, 0., 1.);
  gl_Position = uVP * vec4(p + o, 1.);
  vM = step(uF.w, gl_Position.w); // further away than the car
}`;
const CONF_F = `
precision highp float; varying vec4 vC; varying float vM; varying vec2 vP; uniform sampler2D uLow; uniform vec3 uPix;
void main() {
  float a = vM > .5 ? 1. - texture2D(uLow, gl_FragCoord.xy * uPix.xy).a : 1.;
  vec2 e = (1. - abs(vP)) / max(fwidth(vP), vec2(.0001)); // pixels to its edge
  gl_FragColor = vC * a * mix(1., clamp(min(e.x, e.y) + .5, 0., 1.), uPix.z);
}`;

// --------------------------------------------------------------- stage
const MAT = [
  [.36, .72, .9, 70, .06, .55, 1, 0], [.5, .3, 1.2, 90, .3, .9, 0, 0], [.45, .5, .12, 12, .02, .12, 0, 0],
  [.4, .6, 1, 40, .35, .75, 0, 0], [.4, .55, .3, 25, .04, .3, 0, 0], [1, 0, 0, 1, 0, 0, 0, 0],
  [.6, .3, 0, 1, 0, 0, 0, 0], [.34, .78, 1.2, 36, .1, .6, 1, 1], [.4, .7, 1, 60, .08, .6, 1, 0],
  [.12, .2, 1.4, 90, .75, .95, 0, 1.25], [.42, .7, .07, 8, 0, .08, 0, 0],
];
const MATN = { paint: 0, glass: 1, rubber: 2, metal: 3, trim: 4, emissive: 5, chassis: 6, metallic: 7, pearl: 8, chrome: 9, matte: 10 }, GLOSSY = [0, 7, 8, 9];

const QI = [0, 1, 2, 0, 2, 3], SCREEN = new Float32Array([2 / 1920, 0, 0, 0, 0, -2 / 1080, 0, 0, 0, 0, 1, 0, -1, 1, 0, 1]);
const FULL = new Float32Array([-1, -1, 0, 0, 0, 1, -1, 0, 1, 0, 1, 1, 0, 1, 1, -1, -1, 0, 0, 0, 1, 1, 0, 1, 1, -1, 1, 0, 0, 1]);

class Stage {
  // art: the ready-made pictures (podium.js loads them).
  // one: with WebGL 1 only.
  constructor(canvas, art, { keep = false, one = false } = {}) {
    this.cv = canvas; this.art = art; this.own = [];
    // WebGL 2 can smooth the edges of the small scene alone (see size), which
    // is lighter. With WebGL 1 the whole canvas is smoothed.
    const o = { premultipliedAlpha: true, preserveDrawingBuffer: keep, powerPreference: 'high-performance' };
    let gl = one ? null : canvas.getContext('webgl2', { ...o, alpha: false, antialias: false });
    this.two = !!gl;
    if (!gl) gl = canvas.getContext('webgl', { ...o, alpha: true, antialias: true });
    this.gl = gl;
    if (!gl) throw new Error('no webgl');
    if (!this.two && !gl.getExtension('OES_standard_derivatives')) throw new Error('no derivatives');
    const p = (v, f) => this.prog(v, f);
    this.solid = p(SOLID_V, DERIV + SOLID_F);
    this.decal = p(QUAD_V, DECAL_F);
    this.sprite = p(SPRITE_V, SPRITE_F);
    this.backP = p(QUAD_V, BACK_F);
    this.floorP = p(QUAD_V, DERIV + FLOOR_F);
    this.conf = p(CONF_V, DERIV + CONF_F);
    this.blow = p(QUAD_V, BLOW_F);
    this.growP = p(QUAD_V, GROW_F);
    this.fineP = p(FINE_V, FINE_F);
    this.moveP = p(MOVE_V, SPRITE_F);
    // The backdrop's small picture.
    const bt = this.backT = this.blank(480, 270);
    this.backFb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, this.backFb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, bt, 0); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    this.lowT = this.blank(1, 1); this.fine = []; this.bits = []; this.mid = [0, 0, 0]; this.ground = 0;
    this.size(canvas.width, canvas.height);
    this.fxK = 1; // less than 1 on slow TVs: fewer bits in the air
    this.quadB = gl.createBuffer();
    this.sprB = gl.createBuffer();
    this.sprI = gl.createBuffer();
    this.spr = new Float32Array(36 * 2000); this.qf = new Float32Array(30);
    this.sprN = 0;
    const ix = new Uint16Array(6 * 6000);
    for (let i = 0; i < 6000; i++) ix.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3], i * 6);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.sprI);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, ix, gl.STATIC_DRAW);
    this.white = this.tex(new ImageData(new Uint8ClampedArray([255, 255, 255, 255]), 1, 1));
    this.atlas = this.tex(art.atlas); this.shadowT = this.tex(art.shadow);
    this.makeConfetti(900); this.makeMovers();
    this.light = {
      key: V.unit([-.35, .86, .38]), keyC: [1, 1, 1], rim: V.unit([.45, .55, -.7]), rimC: [.25, .42, .62],
      rim2: V.unit([-.6, .35, -.7]), rim2C: [0, 0, 0], warm: [0, 0, 0], lit: 1, env: 1, glow: 1,
    };
    gl.enable(gl.BLEND);
    this.over();
    gl.depthFunc(gl.LEQUAL);
  }
  // ------------------------------------------------------------ the sizes
  // On a slow TV the scene is drawn small, in a corner of the canvas. end()
  // then enlarges it smoothly over the whole canvas (left to itself the TV
  // does that in hard blocks) and brings back at full sharpness what people
  // look at: the confetti and every picture that has a blurred copy (.lo).
  // The small scene only holds the blurred copy, so the fine lines are added
  // on top and a glow in front of the words stays. The small scene's alpha
  // tells where something is in front: 0 nothing, 1 a car.
  size(w, h) {
    const gl = this.gl;
    this.w = w; this.h = h; this.grow = this.two || w < this.cv.width;
    const [a, b] = this.grow ? [w, h] : [1, 1];
    if (this.lowT.w === a) return;
    gl.bindTexture(gl.TEXTURE_2D, this.lowT); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, a, b, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); this.lowT.w = a;
    if (this.two) { // the scene is drawn into sceneFb, four points to a pixel, and boiled down into lowT
      const n = Math.min(4, (gl.getInternalformatParameter(gl.RENDERBUFFER, gl.RGBA8, gl.SAMPLES) || [0])[0] || 0);
      this.sceneFb ||= gl.createFramebuffer(); this.lowFb ||= gl.createFramebuffer(); this.rbs ||= [gl.createRenderbuffer(), gl.createRenderbuffer()];
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.sceneFb);
      for (const [i, f, at] of [[0, gl.RGBA8, gl.COLOR_ATTACHMENT0], [1, gl.DEPTH_COMPONENT24, gl.DEPTH_ATTACHMENT]]) {
        gl.bindRenderbuffer(gl.RENDERBUFFER, this.rbs[i]); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, f, a, b); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, at, gl.RENDERBUFFER, this.rbs[i]);
      }
      const bad = gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE && !gl.isContextLost();
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.lowFb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.lowT, 0);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      if (bad) throw new Error('no scene buffer');
    }
  }
  blank(w, h) {
    const gl = this.gl, t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    t.w = w; return t;
  }
  // How a new pixel mixes with what is there: over it, by its alpha. In the
  // alpha itself: over() adds up what is in front, see() keeps it, open()
  // says that nothing is.
  over() { const gl = this.gl; gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); }
  see() { const gl = this.gl; gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE); }
  open() { const gl = this.gl; gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ZERO); }
  prog(vs, fs) {
    const gl = this.gl, p = gl.createProgram();
    if (this.two) { // the same words in WebGL 2's own dialect
      vs = '#version 300 es\n#define attribute in\n#define varying out\n' + vs;
      fs = '#version 300 es\nout highp vec4 oC;\n#define varying in\n#define texture2D texture\n#define gl_FragColor oC\n' + fs.replace(DERIV, '');
    }
    for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o);
      if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o) + s.slice(0, 200));
      gl.attachShader(p, o);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    const u = {}, a = {};
    for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) {
      const n = gl.getActiveUniform(p, i).name; u[n.replace('[0]', '')] = gl.getUniformLocation(p, n);
    }
    for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_ATTRIBUTES); i++) {
      const n = gl.getActiveAttrib(p, i).name; a[n] = gl.getAttribLocation(p, n);
    }
    return { p, u, a };
  }
  use(P) {
    const gl = this.gl;
    if (this.cur === P) return;
    if (this.cur) for (const k in this.cur.a) gl.disableVertexAttribArray(this.cur.a[k]);
    this.cur = P; gl.useProgram(P.p);
    for (const k in P.a) gl.enableVertexAttribArray(P.a[k]);
  }
  // What a show makes for itself goes away with it.
  mine(o) { this.own.push(o); return o; }
  free() {
    const gl = this.gl;
    for (const o of this.own) { if (o instanceof WebGLTexture) { gl.deleteTexture(o); if (o.lo) gl.deleteTexture(o.lo); } else if (o instanceof WebGLBuffer) gl.deleteBuffer(o); else { gl.deleteBuffer(o.vb); gl.deleteBuffer(o.ib); } }
    this.own = [];
  }
  // page: about how wide it is on the 1920 wide page. Then it stays sharp on
  // slow TVs too: it gets a blurred copy (see size).
  tex(src, { mip = false, premul = true, page = 0 } = {}) {
    const gl = this.gl, t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, premul);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
    const pot = n => (n & (n - 1)) === 0;
    const w = src.width || 1, h = src.height || 1;
    if (mip && pot(w) && pot(h)) {
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      const ani = gl.getExtension('EXT_texture_filter_anisotropic');
      if (ani) gl.texParameterf(gl.TEXTURE_2D, ani.TEXTURE_MAX_ANISOTROPY_EXT, 4);
    } else gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    t.w = w; t.h = h;
    if (page) { // blurred so softly that the small scene can hold it without a trace
      const at = (img, k) => { const [c, g] = canvas(Math.max(4, Math.round(w * k)), Math.max(4, Math.round(h * k))); g.imageSmoothingQuality = 'high'; g.drawImage(img, 0, 0, c.width, c.height); return c; };
      const lo = at(at(src, page / 9 / w), page / 4 / w), g = lo.getContext('2d');
      g.globalCompositeOperation = 'destination-in'; // and gone at its edges, so nothing of it is left over beside the picture
      for (const [x, y] of [[lo.width, 0], [0, lo.height]]) { const n = x + y, f = g.createLinearGradient(0, 0, x, y); for (const [i, a] of [[.5, 0], [Math.min(3, n / 2), 1], [Math.max(n - 3, n / 2), 1], [n - .5, 0]]) f.addColorStop(i / n, `rgba(0,0,0,${a})`); g.fillStyle = f; g.fillRect(0, 0, lo.width, lo.height); }
      t.lo = this.tex(lo);
    }
    return t;
  }
  camera(eye, at, fov, roll = 0) {
    const asp = this.w / this.h;
    this.eye = eye;
    this.view = M.look(eye, at, [Math.sin(roll), Math.cos(roll), 0]);
    this.proj = M.persp(fov, asp, 20, 6000);
    this.vp = M.mul(this.proj, this.view);
    const v = this.view;
    this.right = [v[0], v[4], v[8]]; this.up = [v[1], v[5], v[9]];
  }
  start() {
    const gl = this.gl; this.fine = []; this.bits = []; this.flashed = [0, 0, 0];
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.two ? this.sceneFb : null); gl.viewport(0, 0, this.w, this.h);
    gl.depthMask(true); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  }
  // The picture is done: see size().
  end() {
    const gl = this.gl;
    if (!this.grow) { // nothing of the page shows through
      gl.colorMask(false, false, false, true); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); gl.colorMask(true, true, true, true); return;
    }
    if (this.two) {
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.sceneFb); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, this.lowFb);
      gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, [gl.DEPTH_ATTACHMENT]);
      gl.blitFramebuffer(0, 0, this.w, this.h, 0, 0, this.w, this.h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
      gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, [gl.COLOR_ATTACHMENT0]);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    }
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.lowT);
    if (!this.two) gl.copyTexSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 0, 0, this.w, this.h);
    gl.viewport(0, 0, this.cv.width, this.cv.height);
    gl.depthMask(true); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.disable(gl.BLEND);
    this.full(this.growP, (g, u) => g.uniform1i(u.uTex, 0));
    if (this.fine.length) {
      const P = this.fineP; this.use(P);
      gl.uniform1i(P.u.uTex, 0); gl.uniform1i(P.u.uLo, 1); gl.uniform1i(P.u.uLow, 2);
      gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, this.lowT);
      for (const [t, c, col, screen, sheen] of this.fine) {
        gl.uniformMatrix4fv(P.u.uVP, false, screen ? this.screenM() : this.vp);
        gl.uniform4f(P.u.uCol, col[0] * col[3], col[1] * col[3], col[2] * col[3], col[3]);
        gl.uniform4fv(P.u.uSheen, sheen || [0, 1, 0, 0]);
        gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, t.lo); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t);
        this.corners(P, c);
      }
    }
    gl.enable(gl.BLEND); gl.colorMask(true, true, true, false);
    for (const b of this.bits) this.scatter(b);
    gl.colorMask(true, true, true, true);
  }
  // ------------------------------------------------------------- solids
  // verts: 12 numbers a corner (place, normal, colour, texture place, material).
  mesh(verts, index) {
    const n = verts.length / 12, b = new ArrayBuffer(n * 20), i16 = new Int16Array(b), i8 = new Int8Array(b), u8 = new Uint8Array(b);
    for (let i = 0; i < n; i++) {
      const o = i * 12, q = i * 20;
      for (let j = 0; j < 3; j++) { i16[q / 2 + j] = Math.round(verts[o + j] * 128); i8[q + 8 + j] = Math.round(verts[o + 3 + j] * 127); u8[q + 12 + j] = Math.round(clamp(verts[o + 6 + j]) * 255); }
      u8[q + 6] = verts[o + 11];
    }
    return this.mine(this.meshOf(u8, new Uint16Array(index)));
  }
  meshOf(bytes, index) {
    const gl = this.gl, vb = gl.createBuffer(), ib = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, bytes, gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, index, gl.STATIC_DRAW);
    return { vb, ib, n: index.length };
  }
  solidBegin({ mirror = 0 } = {}) {
    const gl = this.gl, P = this.solid, L = this.light;
    this.use(P);
    gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.enable(gl.CULL_FACE);
    gl.frontFace(mirror ? gl.CW : gl.CCW);
    this.mirror = mirror;
    gl.uniformMatrix4fv(P.u.uVP, false, this.vp);
    if (!this.matSet) { this.matSet = true; gl.uniform4fv(P.u.uA, MAT.flatMap(m => m.slice(0, 4))); gl.uniform4fv(P.u.uB, MAT.flatMap(m => m.slice(4))); }
    gl.uniform3fv(P.u.uEye, this.eye); gl.uniform3fv(P.u.uKey, L.key); gl.uniform3fv(P.u.uKeyC, L.keyC);
    gl.uniform3fv(P.u.uRim, L.rim); gl.uniform3fv(P.u.uRimC, L.rimC);
    gl.uniform3fv(P.u.uRim2, L.rim2); gl.uniform3fv(P.u.uRim2C, L.rim2C);
    gl.uniform3fv(P.u.uWarm, L.warm); gl.uniform1f(P.u.uEnv, L.env); gl.uniform1f(P.u.uGlow, L.glow);
    gl.uniform1f(P.u.uMirror, mirror); gl.uniform1f(P.u.uAo, 0); gl.uniform1f(P.u.uLit, L.lit);
    gl.uniform4f(P.u.uGleam, 0, 0, 0, 0);
    gl.activeTexture(gl.TEXTURE0); gl.uniform1i(P.u.uTex, 0);
  }
  drawMesh(m, model, { part = null, tex = null, ao = 0, lit = null, gleam = null } = {}) {
    const gl = this.gl, P = this.solid;
    const mm = this.mirror ? M.mul(M.scale(1, -1, 1), model) : model;
    gl.uniformMatrix4fv(P.u.uM, false, mm);
    gl.uniformMatrix4fv(P.u.uPart, false, part || ID);
    gl.uniform1f(P.u.uAo, ao);
    gl.uniform1f(P.u.uLit, lit ?? this.light.lit);
    if (gleam) gl.uniform4fv(P.u.uGleam, gleam); else gl.uniform4f(P.u.uGleam, 0, 0, 0, 0);
    gl.bindTexture(gl.TEXTURE_2D, tex || this.white);
    gl.bindBuffer(gl.ARRAY_BUFFER, m.vb);
    const a = P.a;
    gl.vertexAttribPointer(a.aP, 3, gl.SHORT, false, 20, 0); gl.vertexAttribPointer(a.aM, 1, gl.UNSIGNED_BYTE, false, 20, 6);
    gl.vertexAttribPointer(a.aN, 3, gl.BYTE, true, 20, 8); gl.vertexAttribPointer(a.aC, 4, gl.UNSIGNED_BYTE, true, 20, 12);
    gl.vertexAttribPointer(a.aU, 2, gl.UNSIGNED_SHORT, true, 20, 16);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.ib);
    gl.drawElements(gl.TRIANGLES, m.n, gl.UNSIGNED_SHORT, 0);
  }
  // A car as the phone packs it ("GTC1", see tvCarMesh in tv_podium.dart):
  // each part's name, turning point, corners (20 bytes) and triangles, byte
  // column by byte column, each byte as the step from the one before.
  // small: half the sharpness, for TVs that draw a small picture anyway.
  car(bytes, img, small) {
    const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    if (dv.getUint32(0, true) !== 0x31435447) throw new Error('not a car');
    const n = bytes[4], names = ['body', 'wing', 'wheelFN', 'wheelFF', 'wheelRN', 'wheelRF'], car = { parts: {}, lamps: [], tails: [], top: 0 }, sum = {};
    let at = 8 + n * 24;
    for (let p = 0; p < n; p++) {
      const h = 8 + p * 24, name = names[bytes[h]], nv = dv.getUint32(h + 16, true), ni = dv.getUint32(h + 20, true);
      const v = new Uint8Array(nv * 20), i16 = new Int16Array(v.buffer), ix = new Uint16Array(ni);
      for (let c = 0; c < 20; c++) for (let i = 0, q = c, x = 0; i < nv; i++, q += 20) v[q] = x = (x + bytes[at++]) & 255;
      for (let i = 0, x = 0; i < ni; i++) ix[i] = x = (x + (bytes[at + i] | bytes[at + ni + i] << 8)) & 65535;
      at += ni * 2;
      if (name === 'body') { // A window's frame is narrower than the net of the model: where paint meets glass the point between them gets the frame's dull shine, or it gleams in patches.
        const near = new Uint8Array(nv), glass = (i) => v[i * 20 + 6] === MATN.glass;
        for (let i = 0; i < ni; i += 3) if (glass(ix[i]) || glass(ix[i + 1]) || glass(ix[i + 2])) near[ix[i]] = near[ix[i + 1]] = near[ix[i + 2]] = 1;
        for (let i = 0; i < nv; i++) if (near[i] && GLOSSY.includes(v[i * 20 + 6])) v[i * 20 + 6] = MATN.trim;
      }
      for (let i = 0; i < nv; i++) car.top = Math.max(car.top, i16[i * 10 + 1] / 128); // how tall it is
      if (name === 'body') for (let i = 0; i < nv; i++) { // where its lamps are
        const o = i * 20; if (v[o + 6] !== 5) continue;
        const x = i16[o / 2] / 128, y = i16[o / 2 + 1] / 128, z = i16[o / 2 + 2] / 128, r = v[o + 12], g = v[o + 13], b = v[o + 14];
        const white = r > 230 && g > 230 && b > 178 && x > 30, red = r > 153 && g < 77 && x < -40 && y < 70 && Math.abs(z) > 8;
        if (white || red) { const s = sum[(white ? 'w' : 'r') + (z > 0 ? 1 : 0)] ??= [0, 0, 0, 0]; s[0] += x; s[1] += y; s[2] += z; s[3]++; }
      }
      car.parts[name] = { mesh: this.meshOf(v, ix), pivot: [dv.getFloat32(h + 4, true), dv.getFloat32(h + 8, true), dv.getFloat32(h + 12, true)] };
    }
    for (const k in sum) { const s = sum[k]; (k[0] === 'w' ? car.lamps : car.tails).push([s[0] / s[3], s[1] / s[3], s[2] / s[3]]); }
    const w = car.parts.wheelFN.pivot;
    car.wheelR = w[1]; car.hx = w[0] + w[1] + 8; car.hz = Math.abs(w[2]) + 6;
    // A power-of-two picture can be drawn small without shimmering.
    const W = small ? 1024 : 2048, [c, g] = canvas(W, W / 2); g.imageSmoothingQuality = 'high'; g.drawImage(img, 0, 0, W, W / 2);
    car.tex = this.tex(c, { mip: true, premul: false });
    return car;
  }
  dropCar(car) { const gl = this.gl; gl.deleteTexture(car.tex); for (const k in car.parts) { gl.deleteBuffer(car.parts[k].mesh.vb); gl.deleteBuffer(car.parts[k].mesh.ib); } }
  carMatrix(o) {
    return M.chain(M.move(o.x || 0, o.y || 0, o.z || 0), M.ry(o.yaw || 0), M.rz(o.pitch || 0), M.rx(o.roll || 0), M.scale(o.s || 1));
  }
  drawCar(car, o) {
    if (!car) return;
    const m = this.carMatrix(o);
    const body = M.chain(M.move(0, o.lift || 0, 0), M.rz(o.bPitch || 0), M.rx(o.bRoll || 0));
    for (const name in car.parts) {
      const p = car.parts[name];
      let part = body;
      if (name.startsWith('wheel')) {
        const [x, y, z] = p.pivot;
        const spin = -(o.spin || 0);
        const front = name[5] === 'F';
        part = M.chain(M.move(x, y + (o.wheelY || 0), z), M.ry(front ? (o.steer || 0) : 0), M.rz(spin), M.move(-x, -y, -z));
      }
      this.drawMesh(p.mesh, m, { part, tex: car.tex, ao: 1, lit: o.lit, gleam: o.gleam });
    }
  }
  // The soft dark patch under a car.
  // glow: the colour of the car's neon lights, if it has them.
  carShadow(car, o, a = .75, glow = null) {
    if (!car) return;
    const m = this.carMatrix({ ...o, pitch: 0, roll: 0 }), at = (dx, dz, y) => { const hx = car.hx + dx, hz = car.hz + dz; return [[-hx, y, -hz], [hx, y, -hz], [hx, y, hz], [-hx, y, hz]].map(p => M.pt(m, p)); };
    this.quad(this.shadowT, at(10, 12, .6), { col: [0, 0, 0, a], depth: true, bias: true });
    if (glow) this.quad(this.discT || (this.discT = this.tex(this.art.disc)), at(34, 40, .7), { col: [...glow, .85], depth: true, bias: true, add: true });
  }

  // -------------------------------------------------------------- quads
  // Corners: top left, top right, bottom right, bottom left.
  // soft: a picture with a blurred copy stays blurred on slow TVs.
  quad(tex, c, { col = [1, 1, 1, 1], depth = false, screen = false, add = false, bias = false, sheen = null, soft = false } = {}) {
    const gl = this.gl, P = this.decal, lo = this.grow && tex.lo;
    this.use(P);
    if (lo && !soft) { this.fine.push([tex, c, col, screen, sheen]); this.open(); } else this.see();
    gl.disable(gl.CULL_FACE); gl.depthMask(false);
    depth ? gl.enable(gl.DEPTH_TEST) : gl.disable(gl.DEPTH_TEST);
    if (bias) { gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(-2, -4); } else gl.disable(gl.POLYGON_OFFSET_FILL);
    gl.uniformMatrix4fv(P.u.uVP, false, screen ? this.screenM() : this.vp);
    const a = col[3];
    gl.uniform4f(P.u.uCol, col[0] * a, col[1] * a, col[2] * a, add ? 0 : a);
    gl.uniform4fv(P.u.uSheen, sheen || [0, 1, 0, 0]);
    gl.activeTexture(gl.TEXTURE0); gl.uniform1i(P.u.uTex, 0); gl.bindTexture(gl.TEXTURE_2D, lo || tex);
    this.corners(P, c);
    gl.disable(gl.POLYGON_OFFSET_FILL); this.over();
  }
  corners(P, c) {
    const gl = this.gl, f = this.qf; let k = 0;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.quadB);
    for (const i of QI) { const q = c[i]; f[k++] = q[0]; f[k++] = q[1]; f[k++] = q[2] || 0; f[k++] = i === 1 || i === 2 ? 1 : 0; f[k++] = i > 1 ? 1 : 0; }
    gl.bufferData(gl.ARRAY_BUFFER, f, gl.DYNAMIC_DRAW);
    gl.vertexAttribPointer(P.a.aP, 3, gl.FLOAT, false, 20, 0);
    gl.vertexAttribPointer(P.a.aU, 2, gl.FLOAT, false, 20, 12);
    gl.drawArrays(gl.TRIANGLES, 0, 6);
  }
  screenM() { return SCREEN; }
  // A picture on the page: middle, size, turn, skew.
  pic(tex, x, y, w, h, { rot = 0, skew = 0, sx = 1, sy = 1, ...o } = {}) {
    const c = Math.cos(rot), s = Math.sin(rot);
    const pt = (u, v) => { const px = u * w / 2 * sx, py = v * h / 2 * sy + px * Math.tan(skew); return [x + px * c - py * s, y + px * s + py * c]; };
    this.quad(tex, [pt(-1, -1), pt(1, -1), pt(1, 1), pt(-1, 1)], { screen: true, ...o });
  }
  full(P, set) {
    const gl = this.gl;
    this.use(P);
    gl.disable(gl.DEPTH_TEST); gl.depthMask(false); gl.disable(gl.CULL_FACE);
    gl.uniformMatrix4fv(P.u.uVP, false, ID);
    set(gl, P.u);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.quadB);
    gl.bufferData(gl.ARRAY_BUFFER, FULL, gl.DYNAMIC_DRAW);
    gl.vertexAttribPointer(P.a.aP, 3, gl.FLOAT, false, 20, 0);
    gl.vertexAttribPointer(P.a.aU, 2, gl.FLOAT, false, 20, 12);
    gl.drawArrays(gl.TRIANGLES, 0, 6);
  }
  // Begins the scene with the dark backdrop.
  back({ top, mid, low, hor = .4, glows = [], k = 1, ray = null }) {
    const gl = this.gl;
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.backFb); gl.viewport(0, 0, 480, 270); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT);
    this.full(this.backP, (gl, u) => {
      gl.uniform2f(u.uRes, 480, 270);
      gl.uniform3fv(u.uTop, top); gl.uniform3fv(u.uMid, mid); gl.uniform3fv(u.uLow, low); gl.uniform1f(u.uHor, hor);
      const g = [], c = [];
      for (let i = 0; i < 4; i++) { const q = glows[i] || [0, 0, 1, 1, 0, 0, 0]; g.push(...q.slice(0, 4)); c.push(...q.slice(4)); }
      gl.uniform4fv(u.uG, g); gl.uniform3fv(u.uGC, c); gl.uniform1f(u.uK, k);
      gl.uniform4fv(u.uRay, ray ? ray.slice(0, 4) : [0, 0, 0, 1]); gl.uniform4fv(u.uRayC, ray ? ray.slice(4) : [0, 0, 0, 0]);
    });
    this.start();
    this.full(this.blow, (g, u) => { g.activeTexture(g.TEXTURE0); g.uniform1i(u.uTex, 0); g.bindTexture(g.TEXTURE_2D, this.backT); });
  }
  floor({ a, b, fog, cell = 60, far = 1500, refl = .2, pools = [], k = 1, size = 2600, y = 0, back = -2600 }) {
    const gl = this.gl, P = this.floorP;
    this.use(P);
    gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.disable(gl.CULL_FACE);
    gl.uniformMatrix4fv(P.u.uVP, false, this.vp);
    gl.uniform3fv(P.u.uEye, this.eye); gl.uniform3fv(P.u.uA, a); gl.uniform3fv(P.u.uB, b); gl.uniform3fv(P.u.uFog, fog);
    gl.uniform4f(P.u.uF, cell, far, refl, 0); gl.uniform1f(P.u.uK, k);
    const p = [], c = [];
    for (let i = 0; i < 4; i++) { const q = pools[i] || [0, 0, 1, 1, 0, 0, 0]; p.push(...q.slice(0, 4)); c.push(...q.slice(4)); }
    gl.uniform4fv(P.u.uPool, p); gl.uniform3fv(P.u.uPoolC, c);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.quadB);
    const s = size, z1 = this.eye[2] - 25;
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-s, y, z1, 0, 0, s, y, z1, 0, 0, s, y, back, 0, 0, -s, y, z1, 0, 0, s, y, back, 0, 0, -s, y, back, 0, 0]), gl.DYNAMIC_DRAW);
    gl.vertexAttribPointer(P.a.aP, 3, gl.FLOAT, false, 20, 0);
    if (P.a.aU !== undefined) gl.vertexAttribPointer(P.a.aU, 2, gl.FLOAT, false, 20, 12);
    this.open(); gl.drawArrays(gl.TRIANGLES, 0, 6); this.over();
  }

  // ------------------------------------------------------------ sprites
  // Cells of the atlas: glow, star, smoke, dot, spark, beam.
  sp(cell, p, w, h, col, a, { rot = 0, add = true, dir = null } = {}) {
    if (a <= .002 || this.sprN >= 2000) return;
    let R = this.right, U = this.up;
    if (dir) { // long side along dir, facing the camera
      const d = V.unit(dir), side = V.unit(V.cross(d, V.sub(this.eye, p)));
      U = d; R = side;
    } else if (rot) {
      const c = Math.cos(rot), s = Math.sin(rot);
      const r = V.add(V.mul(R, c), V.mul(U, s)), u = V.add(V.mul(U, c), V.mul(R, -s)); R = r; U = u;
    }
    this.sprQuad(cell, [
      V.add(p, V.add(V.mul(R, -w / 2), V.mul(U, h / 2))), V.add(p, V.add(V.mul(R, w / 2), V.mul(U, h / 2))),
      V.add(p, V.add(V.mul(R, w / 2), V.mul(U, -h / 2))), V.add(p, V.add(V.mul(R, -w / 2), V.mul(U, -h / 2)))], col, a, add);
  }
  sprQuad(cell, c, col, a, add) {
    const o = this.sprN * 36, f = this.spr;
    const u0 = (cell % 4) / 4 + .002, v0 = (cell >> 2) / 2 + .004, u1 = u0 + .246, v1 = v0 + .492;
    const uv = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
    for (let i = 0; i < 4; i++) {
      const k = o + i * 9;
      f[k] = c[i][0]; f[k + 1] = c[i][1]; f[k + 2] = c[i][2] || 0; f[k + 3] = uv[i][0]; f[k + 4] = uv[i][1];
      f[k + 5] = col[0] * a; f[k + 6] = col[1] * a; f[k + 7] = col[2] * a; f[k + 8] = add ? 0 : a;
    }
    this.sprN++;
  }
  // A beam from p along d, len long, w0 wide at the lamp and w1 at the end.
  beam(p, d, len, w0, w1, col, a) {
    const u = V.unit(d), side = V.unit(V.cross(u, V.sub(this.eye, p))), e = V.add(p, V.mul(u, len));
    this.sprQuad(5, [V.add(p, V.mul(side, -w0 / 2)), V.add(p, V.mul(side, w0 / 2)), V.add(e, V.mul(side, w1 / 2)), V.add(e, V.mul(side, -w1 / 2))], col, a, true);
  }
  flush({ depth = true, screen = false } = {}) {
    if (!this.sprN) return;
    const gl = this.gl, P = this.sprite;
    this.use(P);
    gl.disable(gl.CULL_FACE); gl.depthMask(false);
    depth ? gl.enable(gl.DEPTH_TEST) : gl.disable(gl.DEPTH_TEST);
    gl.uniformMatrix4fv(P.u.uVP, false, screen ? this.screenM() : this.vp);
    gl.activeTexture(gl.TEXTURE0); gl.uniform1i(P.u.uTex, 0); gl.bindTexture(gl.TEXTURE_2D, this.atlas);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.sprB);
    gl.bufferData(gl.ARRAY_BUFFER, this.spr.subarray(0, this.sprN * 36), gl.DYNAMIC_DRAW);
    gl.vertexAttribPointer(P.a.aP, 3, gl.FLOAT, false, 36, 0);
    gl.vertexAttribPointer(P.a.aU, 2, gl.FLOAT, false, 36, 12);
    gl.vertexAttribPointer(P.a.aC, 4, gl.FLOAT, false, 36, 20);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.sprI);
    gl.drawElements(gl.TRIANGLES, this.sprN * 6, gl.UNSIGNED_SHORT, 0);
    this.sprN = 0;
  }

  // A ready-made run of flat sprites (9 numbers a corner, like spr).
  sprites(buf, n) {
    const gl = this.gl, P = this.sprite;
    this.use(P);
    gl.disable(gl.CULL_FACE); gl.depthMask(false); gl.enable(gl.DEPTH_TEST);
    gl.uniformMatrix4fv(P.u.uVP, false, this.vp);
    gl.activeTexture(gl.TEXTURE0); gl.uniform1i(P.u.uTex, 0); gl.bindTexture(gl.TEXTURE_2D, this.atlas);
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.vertexAttribPointer(P.a.aP, 3, gl.FLOAT, false, 36, 0); gl.vertexAttribPointer(P.a.aU, 2, gl.FLOAT, false, 36, 12); gl.vertexAttribPointer(P.a.aC, 4, gl.FLOAT, false, 36, 20);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.sprI);
    gl.drawElements(gl.TRIANGLES, n * 6, gl.UNSIGNED_SHORT, 0);
  }

  // ----------------------------------------------------------- confetti
  makeConfetti(n) {
    const gl = this.gl, r = rng(77), f = [], ix = [];
    for (let i = 0; i < n; i++) {
      const s = [r(), r(), r(), r(), r(), r(), r(), r()];
      for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) f.push(x, y, ...s);
      ix.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3);
    }
    this.confB = gl.createBuffer(); this.confI = gl.createBuffer(); this.confN = n;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.confB); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(f), gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.confI); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(ix), gl.STATIC_DRAW);
  }
  // kind 0: a cannon at o firing along d. kind 1: rain in a box of size d under o.
  confetti(o) { if (o.t > 0) { if (this.grow) this.bits.push(o); else this.scatter(o); } }
  scatter({ t, kind = 0, o, d, spread = .35, speed = 900, drag = 2.2, fall = 70, size = 4, n = 300, cols, over = .12, life = 9, k = 1 }) {
    const gl = this.gl, P = this.conf, m = this.vp, q = this.mid, late = this.grow; // late: in end(), where there is no depth
    this.use(P);
    gl.disable(gl.CULL_FACE); late ? gl.disable(gl.DEPTH_TEST) : gl.enable(gl.DEPTH_TEST); gl.depthMask(false);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.lowT); gl.uniform1i(P.u.uLow, 0); gl.uniform3f(P.u.uPix, 1 / this.cv.width, 1 / this.cv.height, this.two ? 1 : 0);
    gl.uniform3fv(P.u.uFl, late ? this.flashed : [0, 0, 0]);
    gl.uniformMatrix4fv(P.u.uVP, false, this.vp);
    gl.uniform4f(P.u.uT, t, kind, over, kind ? 1e6 : life);
    gl.uniform3fv(P.u.uO, o); gl.uniform3fv(P.u.uD, d);
    gl.uniform4f(P.u.uS, spread, speed, drag, fall); gl.uniform4f(P.u.uF, size, k, late ? this.ground : -1e6, late ? m[3] * q[0] + m[7] * q[1] + m[11] * q[2] + m[15] : 1e6);
    gl.uniform3fv(P.u.uC, cols.flat());
    gl.bindBuffer(gl.ARRAY_BUFFER, this.confB);
    gl.vertexAttribPointer(P.a.aP, 2, gl.FLOAT, false, 40, 0);
    gl.vertexAttribPointer(P.a.aR, 4, gl.FLOAT, false, 40, 8);
    gl.vertexAttribPointer(P.a.aQ, 4, gl.FLOAT, false, 40, 24);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.confI);
    gl.drawElements(gl.TRIANGLES, Math.round(Math.min(n, this.confN) * this.fxK) * 6, gl.UNSIGNED_SHORT, 0);
  }

  // ------------------------------------------------------- fire and smoke
  // Boxes of sprites that the graphics chip moves (see MOVE_V): 11 numbers a
  // corner: corner, aD, aE, aF.
  movers(rows, own = true) {
    const gl = this.gl, f = new Float32Array(rows.length * 44); let k = 0;
    for (const r of rows) for (const [x, y] of [[-1, 1], [1, 1], [1, -1], [-1, -1]]) { f[k++] = x; f[k++] = y; for (let i = 0; i < 9; i++) f[k++] = r[i] || 0; }
    const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, f, gl.STATIC_DRAW); b.n = rows.length;
    return own ? this.mine(b) : b;
  }
  makeMovers() {
    const g = rng(991), fw = [];
    this.fwN = 80;
    for (let s = 0; s < 4; s++) for (let i = 0; i < this.fwN; i++) {
      const th = Math.acos(2 * g() - 1), ph = g() * TAU, v = .72 + .28 * g(), two = g();
      for (let j = 0; j < 4; j++) fw.push([Math.sin(th) * Math.cos(ph), Math.cos(th), Math.sin(th) * Math.sin(ph), v, two, j, i, 0]);
    }
    this.fwB = this.movers(fw, false);
    const sp = [];
    for (let i = 0; i < 600; i++) sp.push([.55 + .45 * g(), g(), g() + g() - 1, g() + g() - 1, .62 + .38 * g()]);
    this.spB = this.movers(sp, false);
  }
  move(buf, kind, set, from, n, k = 1, depth = true) {
    const gl = this.gl, P = this.moveP;
    this.use(P);
    gl.disable(gl.CULL_FACE); gl.depthMask(false); depth ? gl.enable(gl.DEPTH_TEST) : gl.disable(gl.DEPTH_TEST);
    gl.uniformMatrix4fv(P.u.uVP, false, this.vp); gl.uniform3fv(P.u.uR, this.right); gl.uniform3fv(P.u.uU, this.up); gl.uniform3fv(P.u.uEye, this.eye);
    gl.uniform1f(P.u.uKind, kind); gl.uniform1f(P.u.uK, k);
    gl.activeTexture(gl.TEXTURE0); gl.uniform1i(P.u.uTex, 0); gl.bindTexture(gl.TEXTURE_2D, this.atlas);
    set(gl, P.u);
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    const o = from * 176;
    gl.vertexAttribPointer(P.a.aP, 2, gl.FLOAT, false, 44, o); gl.vertexAttribPointer(P.a.aD, 4, gl.FLOAT, false, 44, o + 8);
    gl.vertexAttribPointer(P.a.aE, 4, gl.FLOAT, false, 44, o + 24); gl.vertexAttribPointer(P.a.aF, 1, gl.FLOAT, false, 44, o + 40);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.sprI);
    gl.drawElements(gl.TRIANGLES, n * 6, gl.UNSIGNED_SHORT, 0);
  }
  // A firework: flies up from o - [0, rise, 0], bursts at t = 0.
  firework({ t, o, col, col2 = null, r = 220, seed = 1, rise = 260, size = 9, life = 1.9 }) {
    const up = .55;
    if (t < -up || t > life) return;
    if (t < 0) {
      const k = 1 + t / up; // 0..1
      for (let i = 0; i < 7; i++) {
        const q = clamp(k - i * .035), y = -rise * (1 - E.out3(q));
        this.sp(0, [o[0] + Math.sin(q * 9 + seed) * 3, o[1] + y, o[2]], 11 - i, 11 - i, [1, .85, .55], (.8 - i * .11) * (1 - k * .3));
      }
      return;
    }
    this.sp(0, o, r * 2.6, r * 2.6, col, .5 * (1 - span(t, 0, .5)));
    this.sp(0, o, r * .9, r * .9, [1, 1, 1], .9 * (1 - span(t, 0, .16)));
    const n = Math.round(this.fwN * lerp(.6, 1, this.fxK)) * 4;
    this.move(this.fwB, 0, (gl, u) => { gl.uniform3fv(u.uO, o); gl.uniform4f(u.uT, t, life, r, size); gl.uniform3fv(u.uC1, col); gl.uniform3fv(u.uC2, col2 || col); }, (seed % 4) * this.fwN * 4, n, 1, false);
  }
  // Cold sparks shooting up from o, steady while on.
  sparks({ t, on = 1, o, h = 150, w = .16, n = 130, seed = 3, col = [1, .78, .32], size = 5 }) {
    if (on <= 0) return;
    this.sp(0, [o[0], o[1] + h * .28, o[2]], h * .85, h * 1.25, col, .28 * on);
    this.sp(0, o, 46, 46, [1, .95, .8], .9 * on);
    this.move(this.spB, 1, (gl, u) => { gl.uniform3fv(u.uO, o); gl.uniform4f(u.uT, t, Math.sqrt(860 * h), w, size); gl.uniform3fv(u.uC1, col); }, (seed * 53) % 400, Math.round(n * lerp(.6, 1, this.fxK)), on);
  }
  // One puff of tyre smoke.
  puff(p, size, col, a, rot) { this.sp(2, p, size, size, col, a, { rot, add: false }); }
}

function loadImg(src) {
  return new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error(src)); i.src = src; });
}
function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }
// ---------------------------------------------------------- stage parts
// A block with round corners, a bevel and a lit edge: the podium's steps.
function block({ w, d, h, r = 14, bevel = 4, col = 0x15161B, top = 0x1B1C22, trim = 0xFFC530, trimY = 9, trimH = 3.2, mat = MATN.paint, topMat = MATN.metallic, seg = 7 }) {
  const ring = (inset, y) => {
    const out = [], rr = Math.max(.5, r - inset), x = w / 2 - inset, z = d / 2 - inset;
    for (const [sx, sz, a0] of [[1, 1, 0], [-1, 1, Math.PI / 2], [-1, -1, Math.PI], [1, -1, Math.PI * 1.5]]) {
      for (let i = 0; i <= seg; i++) {
        const a = a0 + i / seg * Math.PI / 2;
        out.push([sx * (x - rr) + Math.cos(a) * rr, y, sz * (z - rr) + Math.sin(a) * rr, Math.cos(a), Math.sin(a)]);
      }
    }
    return out;
  };
  const v = [], ix = [];
  const c3 = h => hex(h);
  const band = (r0, r1, n0, n1, colr, m) => {
    const o = v.length / 12, n = r0.length;
    for (const [q, nn] of [[r0, n0], [r1, n1]]) for (const p of q) {
      const s = nn[0]; v.push(p[0], p[1], p[2], p[3] * s, nn[1], p[4] * s, ...colr, -1, 0, m);
    }
    for (let i = 0; i < n; i++) { const j = (i + 1) % n; ix.push(o + i, o + n + i, o + n + j, o + i, o + n + j, o + j); }
  };
  const S = Math.SQRT1_2;
  band(ring(0, 0), ring(0, h - bevel), [1, 0], [1, 0], c3(col), mat);
  band(ring(0, h - bevel), ring(bevel, h), [1, .15], [.3, 1], c3(col), mat);
  // The lit strip stands a little proud of the side.
  if (trimH > 0) {
    const y0 = h - trimY - trimH, y1 = h - trimY;
    band(ring(-.8, y0), ring(-.8, y1), [1, 0], [1, 0], c3(trim), MATN.emissive);
    band(ring(0, y0), ring(-.8, y0), [0, -1], [0, -1], c3(trim), MATN.emissive);
    band(ring(-.8, y1), ring(0, y1), [0, 1], [0, 1], c3(trim), MATN.emissive);
  }
  // Top.
  const tr = ring(bevel, h), o = v.length / 12;
  v.push(0, h, 0, 0, 1, 0, ...c3(top), -1, 0, topMat);
  for (const p of tr) v.push(p[0], h, p[2], 0, 1, 0, ...c3(top), -1, 0, topMat);
  for (let i = 0; i < tr.length; i++) ix.push(o, o + 1 + (i + 1) % tr.length, o + 1 + i);
  return [new Float32Array(v), ix];
}
// A disc with a lit rim: the garage's turntable. A medal when it stands up.
function disc({ r, h, col = 0x24252B, rim = 0xFFC530, rimH = 2.4, seg = 72, mat = MATN.metallic, sideMat = MATN.metal, rimMat = MATN.emissive }) {
  const v = [], ix = [], c = hex(col), e = hex(rim);
  const ring = (rad, y, nx, ny, colr, m) => { const o = v.length / 12; for (let i = 0; i <= seg; i++) { const a = i / seg * TAU, x = Math.cos(a), z = Math.sin(a); v.push(x * rad, y, z * rad, x * nx, ny, z * nx, ...colr, -1, 0, m); } return o; };
  const strip = (a, b) => { for (let i = 0; i < seg; i++) ix.push(a + i, b + i, b + i + 1, a + i, b + i + 1, a + i + 1); };
  strip(ring(r, 0, 1, 0, c, sideMat), ring(r, h - rimH, 1, 0, c, sideMat));
  strip(ring(r, h - rimH, 1, 0, e, rimMat), ring(r, h, 1, 0, e, rimMat));
  strip(ring(r, h, 0, 1, e, rimMat), ring(r - rimH * .8, h, 0, 1, e, rimMat));
  const o = v.length / 12;
  v.push(0, h, 0, 0, 1, 0, ...c, -1, 0, mat);
  for (let i = 0; i <= seg; i++) { const a = i / seg * TAU, x = Math.cos(a), z = Math.sin(a), q = r - rimH * .8; v.push(x * q, h, z * q, 0, 1, 0, ...c, -1, 0, mat); }
  for (let i = 0; i < seg; i++) ix.push(o, o + 2 + i, o + 1 + i);
  return [new Float32Array(v), ix];
}
