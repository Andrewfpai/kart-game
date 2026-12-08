/* kart-transform.js — the visual AIR / WATER transformation of the go-kart.
 *
 *   const T = KartTransform.attach(kart, color);   // kart = what buildKart(color,num) returns (or a bare Group)
 *   T.set(air, water)        // 0..1 progress of each form. Call every frame (engine ramps it over ~0.6 s).
 *   T.update(dt, speed, inp) // propeller spin, flaps follow steer/pitch, jet glow follows speed, contrails, bubbles
 *   T.fx(kind)               // one-shot: 'airIn' | 'airOut' | 'splashIn' | 'splashOut' | 'roll' | 'dash'
 *   T.dispose()
 *
 * Cheap by design: geometry + most materials are shared by every kart, static parts are merged,
 * no lights (glows are emissive/additive), and every part is hidden while its form is at 0.
 * Forward is +z, up is +y, the driver's LEFT is +x (matches buildKart).
 */
(function () {
'use strict';
if (typeof THREE === 'undefined') { console.warn('kart-transform: THREE not loaded'); return; }

const PI = Math.PI;
const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
const seg = (t, a, b) => clamp((t - a) / (b - a), 0, 1);          // sub-phase of a 0..1 animation
const smooth = t => t * t * (3 - 2 * t);
const outCubic = t => 1 - Math.pow(1 - t, 3);
const outBack = t => { if (t <= 0) return 0; if (t >= 1) return 1; const c = 1.7, u = t - 1; return 1 + (c + 1) * u * u * u + c * u * u; };
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

/* ---------- geometry helpers ---------- */
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new THREE.Vector3(), _p = new THREE.Vector3();
function mat(x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
  _q.setFromEuler(_e.set(rx, ry, rz)); return new THREE.Matrix4().compose(_p.set(x, y, z), _q, _s.set(sx, sy, sz));
}
// merge [geometry, matrix?] pairs into one non-indexed geometry (position/normal/uv)
function merge(list) {
  const parts = list.map(([g, m]) => { const n = g.index ? g.toNonIndexed() : g.clone(); if (m) n.applyMatrix4(m); g.dispose(); return n; });
  let count = 0; for (const p of parts) count += p.attributes.position.count;
  const pos = new Float32Array(count * 3), nor = new Float32Array(count * 3), uv = new Float32Array(count * 2);
  let o = 0;
  for (const p of parts) {
    const n = p.attributes.position.count;
    pos.set(p.attributes.position.array, o * 3);
    if (p.attributes.normal) nor.set(p.attributes.normal.array, o * 3);
    if (p.attributes.uv) uv.set(p.attributes.uv.array, o * 2);
    o += n; p.dispose();
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.computeBoundingSphere(); return g;
}
// flat shape (u along +z, v along +y / outward) extruded thin; returns geometry lying in the plane given by `plane`
function plate(pts, thick, bevel, plane) {
  const sh = new THREE.Shape(); sh.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) { const p = pts[i]; if (p.length === 4) sh.quadraticCurveTo(p[0], p[1], p[2], p[3]); else sh.lineTo(p[0], p[1]); }
  const g = new THREE.ExtrudeGeometry(sh, { depth: thick, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2, curveSegments: 6 });
  g.translate(0, 0, -thick / 2);
  if (plane === 'xz') g.rotateX(PI / 2);           // shape x -> x, shape y -> z   (wings, horizontal)
  else if (plane === 'zy') g.rotateY(-PI / 2);     // shape x -> z, shape y -> y   (fins, vertical)
  return g;
}
function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.needsUpdate = true; return t;
}

function pointsMat(map, additive) {
  return new THREE.ShaderMaterial({
    uniforms: { map: { value: map }, uScale: { value: 400 } },
    vertexShader: 'attribute float alpha; attribute float size; uniform float uScale; varying vec4 vC;\n' +
      'void main(){ vC = vec4(color, alpha); vec4 mv = modelViewMatrix * vec4(position, 1.0);\n' +
      ' gl_PointSize = size * uScale / max(0.2, -mv.z); gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'uniform sampler2D map; varying vec4 vC;\n' +
      'void main(){ vec4 t = texture2D(map, gl_PointCoord); float a = vC.a * t.a; if (a < 0.008) discard; gl_FragColor = vec4(vC.rgb * t.rgb, a); }',
    vertexColors: true, transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
  });
}
const _sz = new THREE.Vector2();
function pointsScale(renderer, scene, camera) {        // keep point sizes in world metres whatever the screen size
  if (camera && camera.isPerspectiveCamera) this.material.uniforms.uScale.value = renderer.getDrawingBufferSize(_sz).y * .5 * camera.projectionMatrix.elements[5];
}

/* ---------- shared resources (built once, used by every kart) ---------- */
let S = null;
function shared() {
  if (S) return S;
  const KM = typeof window.kartMats === 'function' ? window.kartMats() : null;
  const std = (color, rough, metal, o = {}) => new THREE.MeshStandardMaterial(Object.assign({ color, roughness: rough, metalness: metal }, o));
  const add = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending };

  /* textures */
  const dot = canvasTex(64, 64, (c, w) => { const g = c.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.35, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, w, w); });
  const bubble = canvasTex(64, 64, (c) => {
    const g = c.createRadialGradient(32, 32, 14, 32, 32, 30); g.addColorStop(0, 'rgba(255,255,255,0.08)'); g.addColorStop(.75, 'rgba(255,255,255,.55)'); g.addColorStop(.9, 'rgba(255,255,255,1)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g; c.beginPath(); c.arc(32, 32, 31, 0, 2 * PI); c.fill();
    c.fillStyle = 'rgba(255,255,255,.95)'; c.beginPath(); c.arc(23, 22, 5, 0, 2 * PI); c.fill();
  });
  const drop = canvasTex(32, 32, (c) => { const g = c.createRadialGradient(16, 16, 0, 16, 16, 16); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.5, 'rgba(255,255,255,.9)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 32, 32); });
  const ring = canvasTex(128, 128, (c) => { const g = c.createRadialGradient(64, 64, 30, 64, 64, 63); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(.62, 'rgba(255,255,255,.06)'); g.addColorStop(.85, 'rgba(255,255,255,1)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 128, 128); });
  const vert = (topA, botA) => canvasTex(8, 128, (c) => { const g = c.createLinearGradient(0, 0, 0, 128); g.addColorStop(0, `rgba(255,255,255,${topA})`); g.addColorStop(1, `rgba(255,255,255,${botA})`); c.fillStyle = g; c.fillRect(0, 0, 8, 128); });
  const beamTex = vert(1, 0), jetTex = vert(0, 1);           // canvas top = uv.v 1 = cone apex
  const soft = canvasTex(4, 64, (c) => { for (let y = 0; y < 64; y++) { const a = Math.pow(Math.sin(PI * (y + .5) / 64), 1.6); c.fillStyle = `rgba(255,255,255,${a})`; c.fillRect(0, y, 4, 1); } });

  const M = {
    chrome: KM ? KM.chrome : std(0xaeb4bd, .28, .9),
    dark: KM ? KM.dark : std(0x2a2d33, .5, .6),
    carbon: std(0x1b1e23, .42, .4),
    carbon2: std(0x1b1e23, .5, .4, { side: THREE.DoubleSide }),
    alloy: std(0xc7ccd3, .3, .8),
    brass: std(0xc9a25a, .26, .9),
    port: new THREE.MeshBasicMaterial({ color: 0xff2a2a }),      // red nav light, driver's left
    stbd: new THREE.MeshBasicMaterial({ color: 0x29ff6a }),      // green nav light, driver's right
    strobe: new THREE.MeshBasicMaterial({ color: 0xffffff }),
    core: new THREE.MeshBasicMaterial({ color: 0xfff0dc }),      // jet nozzle core
    lens: new THREE.MeshBasicMaterial({ color: 0xfff6e4 }),
    glass: new THREE.MeshPhysicalMaterial({ color: 0xd6efff, roughness: .03, metalness: 0, clearcoat: 1, clearcoatRoughness: .02, transparent: true, opacity: .2, depthWrite: false, envMapIntensity: 2 }),
    beam: new THREE.MeshBasicMaterial(Object.assign({ color: 0xffeccc, map: beamTex, opacity: .12, side: THREE.DoubleSide }, add)),
    bubble: pointsMat(bubble, false),     // soft particles with their own size + alpha (cheap shader, shared)
    burst: pointsMat(drop, false),        // droplets
    mist: pointsMat(dot, false),          // dust, spray mist
    spark: pointsMat(dot, true),          // glowing sparks / vapour (additive)
    trail: new THREE.MeshBasicMaterial(Object.assign({ map: soft, vertexColors: true, side: THREE.DoubleSide }, add)),
  };
  const T = { dot, ring, jetTex };

  /* ---- AIR geometry (wing-local: x = outward from the wing root, z = forward) ---- */
  const WING_TIP = 2.05;
  const wing = merge([
    [plate([[0, .55], [WING_TIP, -.04], [WING_TIP + .07, -.2, WING_TIP, -.38], [0, -.5], [0, .55]], .045, .022, 'xz')],
    [new THREE.CylinderGeometry(.055, .055, .5, 12), mat(WING_TIP + .03, 0, -.2, PI / 2)],                  // tip pod
    [new THREE.SphereGeometry(.055, 12, 8), mat(WING_TIP + .03, 0, -.45)],
    [plate([[.02, 0], [-.36, 0], [-.42, .3], [-.27, .3], [.02, 0]], .02, .012, 'zy'), mat(WING_TIP + .03, .04, -.12, 0, 0, -.18)], // winglet
    [new THREE.CylinderGeometry(.13, .12, .8, 18, 1), mat(.85, -.16, .08, PI / 2)],                         // engine nacelle
    [new THREE.BoxGeometry(.05, .12, .45), mat(.85, -.06, .05)],                                            // pylon
  ]);
  const wingMetal = merge([
    [new THREE.TorusGeometry(.125, .028, 8, 22), mat(.85, -.16, .48)],                                      // intake lip
    [new THREE.CylinderGeometry(.075, .07, .06, 16), mat(.85, -.16, .45, PI / 2)],                           // intake fan face
    [new THREE.CylinderGeometry(.12, .085, .2, 18, 1, true), mat(.85, -.16, -.42, PI / 2)],                  // exhaust nozzle
  ]);
  const wingCore = merge([[new THREE.CircleGeometry(.08, 18), mat(.85, -.16, -.5, 0, PI)]]);
  const jet = new THREE.ConeGeometry(.1, 1, 16, 1, true); jet.rotateX(-PI / 2); jet.translate(0, 0, -.5);   // apex at z -1, base at 0
  const flap = new THREE.BoxGeometry(.95, .03, .2); flap.translate(0, 0, -.1);                             // hinge at z 0
  const nav = new THREE.SphereGeometry(.05, 10, 8);
  // tail: centre fin + stabilisers (kart body space, base at the fin root)
  const tail = merge([
    [plate([[0, 0], [-.62, 0], [-.66, .62], [-.42, .62], [0, 0]], .04, .018, 'zy')],                      // vertical fin (rudder hinges at its trailing edge)
    [plate([[0, .05], [.55, -.1], [.55, -.3], [0, -.36], [0, .05]], .035, .015, 'xz'), mat(0, 0, -.28)],
    [plate([[0, .05], [-.55, -.1], [-.55, -.3], [0, -.36], [0, .05]], .035, .015, 'xz'), mat(0, 0, -.28)],
    [new THREE.BoxGeometry(.1, .16, .5), mat(0, -.06, -.36)],                                                // fin mount
  ]);
  const rudder = plate([[0, 0], [-.2, 0], [-.18, .5], [0, .5], [0, 0]], .03, .012, 'zy');

  /* ---- WATER geometry (kart body space) ---- */
  const canopy = new THREE.SphereGeometry(1, 32, 14, 0, 2 * PI, 0, PI / 2);
  const ellipse = []; for (let i = 0; i < 64; i++) { const a = i / 64 * 2 * PI; ellipse.push(V(Math.sin(a), 0, Math.cos(a))); }
  const canopyRing = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(ellipse, true), 64, .035, 8, true);
  const duct = merge([
    [new THREE.TorusGeometry(.31, .045, 10, 32)],
    [new THREE.CylinderGeometry(.31, .31, .2, 32, 1, true), mat(0, 0, 0, PI / 2)],
    [new THREE.BoxGeometry(.62, .035, .04), mat(0, 0, -.08)],                                               // stators
    [new THREE.BoxGeometry(.035, .62, .04), mat(0, 0, -.08)],
    [new THREE.CylinderGeometry(.075, .05, .22, 12), mat(0, 0, -.18, PI / 2)],                              // tail cone
    [new THREE.BoxGeometry(.07, .05, .34), mat(0, -.29, .17)],                                              // struts to the rear bumper
    [new THREE.BoxGeometry(.05, .05, .36), mat(.2, -.24, .17, -.15, 0, 0)],
    [new THREE.BoxGeometry(.05, .05, .36), mat(-.2, -.24, .17, -.15, 0, 0)],
  ]);
  const blades = []; blades.push([new THREE.SphereGeometry(.075, 14, 10), mat(0, 0, .04, 0, 0, 0, 1, 1, 1.4)]);
  for (let i = 0; i < 5; i++) { const a = i / 5 * 2 * PI; blades.push([new THREE.BoxGeometry(.12, .25, .022), new THREE.Matrix4().makeRotationZ(a).multiply(mat(0, .15, 0, 0, .6, 0))]); }
  const prop = merge(blades);
  const fin = plate([[0, 0], [-.5, 0], [-.48, .46], [-.3, .46], [0, 0]], .035, .015, 'zy');
  const lamp = merge([
    [new THREE.CylinderGeometry(.075, .085, .14, 18), mat(0, 0, 0, PI / 2)],
    [new THREE.TorusGeometry(.07, .014, 8, 20), mat(0, 0, .07)],
  ]);
  const lens = new THREE.CircleGeometry(.064, 18); lens.translate(0, 0, .072);
  const beam = new THREE.ConeGeometry(1, 1, 20, 1, true); beam.rotateX(PI / 2); beam.translate(0, 0, .5);   // apex at z 0, opens toward +z

  S = { M, T, G: { wing, wingMetal, wingCore, jet, flap, nav, tail, rudder, canopy, canopyRing, duct, prop, fin, lamp, lens, beam }, WING_TIP, paints: {} };
  return S;
}
function paintFor(kart, color) {
  const want = new THREE.Color(color === undefined ? 0xd12a2a : color).getHex();
  let found = null;
  if (kart && kart.body) kart.body.traverse(o => {
    const m = o.material; if (found || !m || Array.isArray(m)) return;
    if (m.isMeshPhysicalMaterial && m.clearcoat > .5 && !m.transparent && !m.map && m.color.getHex() === want) found = m;
  });
  if (found) return found;                                     // reuse the kart's own paint: identical look, no new material
  return S.paints[want] || (S.paints[want] = new THREE.MeshPhysicalMaterial({ color: want, roughness: .35, metalness: .05, clearcoat: 1, clearcoatRoughness: .06 }));
}
const mesh = (g, m, parent, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = true; parent.add(o); return o; };
const glowMesh = (g, m, parent) => { const o = new THREE.Mesh(g, m); o.castShadow = false; o.renderOrder = 3; parent.add(o); return o; };

/* ---------- world-space effects: particles, rings, contrails (one small set per kart) ---------- */
function makePoints(n, material) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3).fill(-1e4), 3));
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  g.setAttribute('alpha', new THREE.BufferAttribute(new Float32Array(n), 1));
  g.setAttribute('size', new THREE.BufferAttribute(new Float32Array(n), 1));
  const p = new THREE.Points(g, material); p.frustumCulled = false; p.renderOrder = 4; p.visible = false; p.onBeforeRender = pointsScale;
  return { obj: p, n, vel: new Float32Array(n * 3), life: new Float32Array(n), max: new Float32Array(n).fill(1), grav: new Float32Array(n),
           a0: new Float32Array(n), s0: new Float32Array(n), grow: new Float32Array(n), next: 0, alive: 0 };
}
// one particle: position, velocity, life (s), gravity (negative = floats up), colour, size (m), alpha, growth over its life
function emit(P, x, y, z, vx, vy, vz, life, grav, r, g, b, size = .15, alpha = 1, grow = 0) {
  const i = P.next; P.next = (P.next + 1) % P.n;
  const at = P.obj.geometry.attributes, i3 = i * 3;
  at.position.array[i3] = x; at.position.array[i3 + 1] = y; at.position.array[i3 + 2] = z;
  at.color.array[i3] = r; at.color.array[i3 + 1] = g; at.color.array[i3 + 2] = b;
  P.vel[i3] = vx; P.vel[i3 + 1] = vy; P.vel[i3 + 2] = vz;
  P.life[i] = P.max[i] = life; P.grav[i] = grav; P.a0[i] = alpha; P.s0[i] = size; P.grow[i] = grow;
  at.color.needsUpdate = true;
}
function stepPoints(P, dt, wobble, time) {
  const at = P.obj.geometry.attributes, pa = at.position.array, al = at.alpha.array, sz = at.size.array;
  let alive = 0; const drag = Math.exp(-1.6 * dt), drag2 = Math.exp(-.6 * dt);
  for (let i = 0; i < P.n; i++) {
    const i3 = i * 3;
    if (P.life[i] <= 0) { if (al[i]) { al[i] = 0; pa[i3 + 1] = -1e4; } continue; }
    alive++; P.life[i] -= dt;
    P.vel[i3 + 1] -= P.grav[i] * dt;
    if (P.grav[i] < 0) { P.vel[i3] *= drag; P.vel[i3 + 2] *= drag; P.vel[i3 + 1] = Math.min(P.vel[i3 + 1], 1.6); }   // buoyant bubbles
    else { P.vel[i3] *= drag2; P.vel[i3 + 2] *= drag2; }
    pa[i3] += P.vel[i3] * dt + (wobble ? Math.sin(time * 9 + i * 1.7) * .25 * dt : 0);
    pa[i3 + 1] += P.vel[i3 + 1] * dt;
    pa[i3 + 2] += P.vel[i3 + 2] * dt + (wobble ? Math.cos(time * 8 + i * 2.3) * .25 * dt : 0);
    const f = clamp(P.life[i] / P.max[i], 0, 1);           // 1 = just born, 0 = gone
    al[i] = P.a0[i] * Math.min(1, f * 2.2) * Math.min(1, (1 - f) * 25 + .25);
    sz[i] = P.s0[i] * (1 + P.grow[i] * (1 - f));
  }
  P.alive = alive; P.obj.visible = alive > 0;
  if (alive) { at.position.needsUpdate = true; at.alpha.needsUpdate = true; at.size.needsUpdate = true; }
}
const TRAIL_N = 26, TRAIL_AGE = 1.1;
function makeTrail() {
  const g = new THREE.BufferGeometry(), n = TRAIL_N * 2;
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  const uv = new Float32Array(n * 2); for (let i = 0; i < TRAIL_N; i++) { uv[i * 4] = i / (TRAIL_N - 1); uv[i * 4 + 1] = 0; uv[i * 4 + 2] = i / (TRAIL_N - 1); uv[i * 4 + 3] = 1; }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  const idx = []; for (let i = 0; i < TRAIL_N - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } g.setIndex(idx);
  const m = new THREE.Mesh(g, S.M.trail); m.frustumCulled = false; m.renderOrder = 4; m.visible = false;
  return { obj: m, p: new Float32Array(TRAIL_N * 3), age: new Float32Array(TRAIL_N).fill(99), str: new Float32Array(TRAIL_N), t: 0 };
}

/* ---------- attach ---------- */
function attach(kart, color) {
  const R = shared(), M = R.M, G = R.G;
  if (kart && kart.isObject3D) kart = { root: kart, body: kart, wheels: [] };
  const root = kart.root, body = kart.body || root, wheels = kart.wheels || [];
  const paint = paintFor(kart, color);
  const own = [];                                        // per-kart materials/geometries to dispose

  /* ===== AIR ===== */
  const air = new THREE.Group(); air.name = 'kt-air'; air.visible = false; body.add(air);
  const jetMat = new THREE.MeshBasicMaterial({ color: 0x7cc8ff, map: R.T.jetTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, opacity: .6 }); own.push(jetMat);
  const wingsArr = [];
  for (const s of [1, -1]) {                             // s=+1: driver's left (+x)
    const piv = new THREE.Group(); piv.position.set(s * .76, .5, .02); air.add(piv);
    const w = new THREE.Group(); w.scale.x = s; piv.add(w);   // mirror the right wing
    mesh(G.wing, paint, w); mesh(G.wingMetal, M.chrome, w); glowMesh(G.wingCore, M.core, w);
    const flapPiv = new THREE.Group(); flapPiv.position.set(1.43, 0, -.4); w.add(flapPiv); mesh(G.flap, M.alloy, flapPiv);
    const navL = mesh(G.nav, s > 0 ? M.port : M.stbd, w, R.WING_TIP + .03, 0, .06); navL.castShadow = false;
    const jet = glowMesh(G.jet, jetMat, w); jet.position.set(.85, -.16, -.5);
    const tip = new THREE.Object3D(); tip.position.set(R.WING_TIP + .03, 0, -.45); w.add(tip);
    wingsArr.push({ s, piv, w, flapPiv, navL, jet, tip });
  }
  const tailPiv = new THREE.Group(); tailPiv.position.set(0, .66, -1.08); air.add(tailPiv);
  mesh(G.tail, paint, tailPiv);
  const rudPiv = new THREE.Group(); rudPiv.position.set(0, .06, -.62); tailPiv.add(rudPiv); mesh(G.rudder, M.alloy, rudPiv);
  const strobe = mesh(G.nav, M.strobe, tailPiv, 0, .64, -.56); strobe.scale.setScalar(.8); strobe.castShadow = false;

  /* ===== WATER ===== */
  const water = new THREE.Group(); water.name = 'kt-water'; water.visible = false; body.add(water);
  const canPiv = new THREE.Group(); canPiv.position.set(0, .4, -1.62); water.add(canPiv);    // hinge at the canopy's rear edge
  const can = new THREE.Group(); can.position.set(0, 0, 1.12); canPiv.add(can);
  const glass = mesh(G.canopy, M.glass, can); glass.scale.set(.62, .92, 1.12); glass.castShadow = false; glass.renderOrder = 2;
  const cring = mesh(G.canopyRing, M.chrome, can); cring.scale.set(.62, 1, 1.12);
  const ductPiv = new THREE.Group(); ductPiv.position.set(0, .5, -1.86); water.add(ductPiv);
  mesh(G.duct, M.carbon2, ductPiv);
  const prop = mesh(G.prop, M.brass, ductPiv);
  const fins = [];
  for (const s of [1, -1]) {
    const p = new THREE.Group(); p.position.set(s * .5, .5, -1.5); p.rotation.z = -s * .62; water.add(p);  // canted outward like a fish tail
    mesh(G.fin, paint, p); fins.push({ s, p });
  }
  const lamps = [];
  for (const s of [1, -1]) {
    const p = new THREE.Group(); p.position.set(s * .2, .33, 1.38); p.rotation.x = .06; water.add(p);
    mesh(G.lamp, M.chrome, p); const l = glowMesh(G.lens, M.lens, p);
    const b = glowMesh(G.beam, M.beam, p); b.position.z = .08; b.renderOrder = 5;
    lamps.push({ p, l, b });
  }

  /* ===== wheels: remember the rest pose so the tuck is exact and reversible ===== */
  const wh = wheels.map(w => ({ w, x: w.piv.position.x, y: w.piv.position.y, z: w.piv.position.z, rz: w.piv.rotation.z, sc: w.piv.scale.x }));

  /* ===== world-space fx (lazy: added to the scene on first update) ===== */
  let fxRoot = null, bubbles = null, burst = null, mist = null, spark = null, trails = null; const rings = [];
  function ensureFx() {
    let top = root; while (top.parent) top = top.parent;
    if (top === root) return false;                    // not in a scene yet
    if (fxRoot) { if (fxRoot.parent !== top) top.add(fxRoot); return true; }   // the scene was rebuilt: follow the kart
    fxRoot = new THREE.Group(); fxRoot.name = 'kt-fx'; top.add(fxRoot);
    bubbles = makePoints(64, M.bubble); burst = makePoints(80, M.burst); mist = makePoints(48, M.mist); spark = makePoints(64, M.spark);
    fxRoot.add(bubbles.obj, burst.obj, mist.obj, spark.obj);
    trails = [makeTrail(), makeTrail()]; fxRoot.add(trails[0].obj, trails[1].obj);
    for (let i = 0; i < 3; i++) {
      const m = new THREE.MeshBasicMaterial({ map: R.T.ring, color: 0xffffff, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, opacity: 0 });
      const o = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m); o.visible = false; o.renderOrder = 4; o.frustumCulled = false; fxRoot.add(o);
      rings.push({ o, t: 0, dur: 1, r0: 1, r1: 2, a: 1 });
    }
    return true;
  }

  /* ===== state ===== */
  let idle = true, A = 0, W = 0, time = Math.random() * 10, flapP = 0, flapR = 0, finP = 0, lastSpeed = 0, boostGlow = 0;
  const lastPos = V(), vel = V(), tmp = V(), tmp2 = V(), fwd = V(), up = V(0, 1, 0), side = V(); let havePos = false;

  function set(a, w) {
    A = clamp(+a || 0, 0, 1); W = clamp(+w || 0, 0, 1);
    // wheels fold flat under the body (hover discs) in either form
    const tk = smooth(seg(Math.max(A, W), 0, .5));
    for (const h of wh) {
      h.w.piv.position.set(h.x * (1 - .16 * tk), h.y + (.24 - h.y) * tk, h.z);
      h.w.piv.rotation.z = h.rz + (h.x > 0 ? -1 : 1) * PI / 2 * tk;
      h.w.piv.scale.setScalar(h.sc * (1 - .2 * tk));
    }
    // AIR
    air.visible = A > .001;
    if (air.visible) {
      const ew = outBack(seg(A, .12, .82)), ws = .25 + .75 * Math.min(1, ew);
      for (const g of wingsArr) {
        g.piv.rotation.set(0, g.s * 1.45 * (1 - ew), g.s * .07 * ew);
        g.piv.scale.set(ws, Math.max(.3, ws), ws);
        g.navL.visible = A > .8;
      }
      const et = outBack(seg(A, .3, .92));
      tailPiv.scale.set(1, Math.max(.001, et), Math.max(.2, Math.min(1.05, et)));
      strobe.visible = A > .85;
    }
    // WATER
    water.visible = W > .001;
    if (water.visible) {
      const ec = outBack(seg(W, .18, 1));
      canPiv.rotation.x = -1.35 * (1 - ec);          // swings over the driver from behind, then seals
      can.scale.setScalar(.35 + .65 * ec);
      const ed = outBack(seg(W, .3, .85));
      ductPiv.position.z = -1.5 - .36 * ed; ductPiv.scale.setScalar(Math.max(.001, ed));
      const ef = outBack(seg(W, .1, .65));
      for (const f of fins) f.p.scale.set(1, Math.max(.001, ef), Math.max(.15, ef));
      const el = smooth(seg(W, .45, 1));
      for (const l of lamps) { l.p.scale.setScalar(.4 + .6 * outCubic(seg(W, .2, .6))); l.b.visible = el > .02; l.b.scale.set(.85 * el + .05, .7 * el + .05, 6.5 * el); }
    }
  }

  function update(dt, speed, inp) {
    dt = Math.min(dt || 0, .1); speed = speed || 0; inp = inp || {};
    time += dt;
    const sp = clamp(Math.abs(speed) / 40, 0, 1);
    // world motion of the kart (particles inherit some of it)
    body.getWorldPosition(tmp);
    if (havePos && dt > 0) vel.copy(tmp).sub(lastPos).divideScalar(dt); if (vel.lengthSq() > 3600) vel.setLength(60);
    lastPos.copy(tmp); havePos = true;
    const steer = clamp(inp.steer || 0, -1, 1);
    const pitch = clamp(inp.pitch != null ? inp.pitch : (inp.up || inp.down) ? (inp.up ? 1 : 0) - (inp.down ? 1 : 0) : (inp.throttle || 0) * .5, -1, 1);
    const k = 1 - Math.exp(-9 * dt);
    flapP += (pitch - flapP) * k; flapR += (steer - flapR) * k; finP += (pitch - finP) * k;
    boostGlow += ((inp.boost ? 1 : 0) - boostGlow) * (1 - Math.exp(-6 * dt));

    if (air.visible) {
      for (const g of wingsArr) g.flapPiv.rotation.x = .38 * (flapP + g.s * flapR);
      rudPiv.rotation.y = -.42 * flapR;
      const ea = smooth(seg(A, .35, 1)), fl = 1 + .07 * Math.sin(time * 47) + .05 * Math.sin(time * 31);
      const L = (.35 + 1.5 * sp + .9 * boostGlow) * fl * ea;
      for (const g of wingsArr) { g.jet.scale.set(1 + .35 * sp, 1 + .35 * sp, Math.max(.01, L)); g.jet.visible = L > .02; }
      shared().M.strobe.color.setScalar((time * 1.15) % 1 < .07 ? 1 : .12);
    }
    if (water.visible) {
      prop.rotation.z += dt * (5 + Math.abs(speed) * 1.3) * (speed < 0 ? -1 : 1);
      for (const f of fins) f.p.rotation.x = -.25 * finP;
    }
    lastSpeed = speed;

    if (!A && !W && idle) return;                        // normal kart, nothing in flight: no work at all
    if (!ensureFx()) return;
    // bubbles from the propeller (and a few from the hull) while submerged
    if (W > .6) {
      const rate = (W - .6) / .4 * (5 + Math.abs(speed) * 1.1);
      let n = rate * dt + Math.random(); n = Math.floor(n);
      if (n > 0) {
        ductPiv.getWorldPosition(tmp2); body.getWorldDirection(fwd);
        for (let i = 0; i < n; i++) {
          const hull = Math.random() < .25, r = hull ? .6 : .25;
          const x = (hull ? tmp.x : tmp2.x) + (Math.random() - .5) * r, y = (hull ? tmp.y + .5 : tmp2.y) + (Math.random() - .5) * r, z = (hull ? tmp.z : tmp2.z) + (Math.random() - .5) * r;
          const b = .55 + Math.random() * .4;
          emit(bubbles, x, y, z, -fwd.x * 1.5 + vel.x * .15 + (Math.random() - .5), .3 + Math.random() * .5, -fwd.z * 1.5 + vel.z * .15 + (Math.random() - .5), 1 + Math.random() * .9, -2.2, b * .85, b * .95, b, .09 + Math.random() * .1, .8, .4);
        }
      }
    }
    stepPoints(bubbles, dt, true, time); stepPoints(burst, dt, false, time); stepPoints(mist, dt, false, time); stepPoints(spark, dt, false, time);
    // contrails from the wing tips when flying fast
    const str = A > .9 ? clamp((Math.abs(speed) - 10) / 22, 0, 1) * (A - .9) * 10 : 0;
    for (let t = 0; t < 2; t++) stepTrail(trails[t], wingsArr[t].tip, dt, str);
    idle = !bubbles.alive && !burst.alive && !mist.alive && !spark.alive && !trails[0].obj.visible && !trails[1].obj.visible && !rings.some(r => r.o.visible);
    // rings
    for (const r of rings) {
      if (!r.o.visible) continue;
      r.t += dt; const f = r.t / r.dur;
      if (f >= 1) { r.o.visible = false; continue; }
      r.o.scale.setScalar(r.r0 + (r.r1 - r.r0) * outCubic(f)); r.o.material.opacity = r.a * (1 - f) * (1 - f);
    }
  }
  function stepTrail(T, tip, dt, str) {
    for (let i = 0; i < TRAIL_N; i++) T.age[i] += dt;
    tip.getWorldPosition(tmp2);
    T.t += dt;
    if (str > .01) {
      if (T.t > .03 || T.age[1] > TRAIL_AGE) {                  // shift and lay a new sample
        T.t = 0; T.p.copyWithin(3, 0, (TRAIL_N - 1) * 3); T.age.copyWithin(1, 0, TRAIL_N - 1); T.str.copyWithin(1, 0, TRAIL_N - 1);
        if (T.age[1] > TRAIL_AGE) { for (let i = 1; i < TRAIL_N; i++) { T.p[i * 3] = tmp2.x; T.p[i * 3 + 1] = tmp2.y; T.p[i * 3 + 2] = tmp2.z; } }
      }
      T.p[0] = tmp2.x; T.p[1] = tmp2.y; T.p[2] = tmp2.z; T.age[0] = 0; T.str[0] = str;   // the head stays glued to the wing tip
    }
    let any = false;
    const pa = T.obj.geometry.attributes.position.array, ca = T.obj.geometry.attributes.color.array;
    for (let i = 0; i < TRAIL_N; i++) {
      const j = Math.min(i + 1, TRAIL_N - 1), h = Math.max(i - 1, 0);
      side.set(T.p[h * 3] - T.p[j * 3], T.p[h * 3 + 1] - T.p[j * 3 + 1], T.p[h * 3 + 2] - T.p[j * 3 + 2]).cross(up);
      if (side.lengthSq() < 1e-8) side.set(1, 0, 0); side.normalize();
      const f = clamp(1 - T.age[i] / TRAIL_AGE, 0, 1), wdt = .03 + .32 * (1 - f) + .02 * i;
      const c = f * f * T.str[i] * .55 * Math.min(1, i * .5);
      if (c > .002) any = true;
      const a = i * 6;
      pa[a] = T.p[i * 3] + side.x * wdt; pa[a + 1] = T.p[i * 3 + 1] + side.y * wdt; pa[a + 2] = T.p[i * 3 + 2] + side.z * wdt;
      pa[a + 3] = T.p[i * 3] - side.x * wdt; pa[a + 4] = T.p[i * 3 + 1] - side.y * wdt; pa[a + 5] = T.p[i * 3 + 2] - side.z * wdt;
      ca[a] = ca[a + 3] = c * .92; ca[a + 1] = ca[a + 4] = c * .96; ca[a + 2] = ca[a + 5] = c;
    }
    T.obj.visible = any;
    if (any) { T.obj.geometry.attributes.position.needsUpdate = true; T.obj.geometry.attributes.color.needsUpdate = true; }
  }

  function ring(x, y, z, vertical, r0, r1, dur, color, a) {
    const r = rings.find(q => !q.o.visible) || rings[0];
    r.o.position.set(x, y, z);
    if (vertical) { body.getWorldQuaternion(r.o.quaternion); } else r.o.rotation.set(-PI / 2, 0, 0);
    r.o.material.color.set(color); r.t = 0; r.dur = dur; r.r0 = r0; r.r1 = r1; r.a = a; r.o.scale.setScalar(r0); r.o.material.opacity = a; r.o.visible = true;
  }
  const rnd = (a) => (Math.random() - .5) * 2 * a;
  function fx(kind) {
    if (!ensureFx()) return; idle = false;
    body.getWorldPosition(tmp); body.getWorldDirection(fwd);
    const x = tmp.x, y = tmp.y, z = tmp.z;
    if (kind === 'splashIn' || kind === 'splashOut') {
      const out = kind === 'splashOut';
      for (let i = 0; i < 46; i++) {
        const a = Math.random() * 2 * PI, s = 1.5 + Math.random() * 3.5, c = .7 + Math.random() * .3;
        emit(burst, x + Math.cos(a) * .7, y + .25, z + Math.sin(a) * .9, Math.cos(a) * s + vel.x * (out ? .5 : .2), (out ? 2.5 : 3.5) + Math.random() * 4.5, Math.sin(a) * s + vel.z * (out ? .5 : .2), .7 + Math.random() * .6, 11, c * .86, c * .94, c, .06 + Math.random() * .08, .95, 0);
      }
      for (let i = 0; i < 16; i++) { const a = Math.random() * 2 * PI, s = 1 + Math.random() * 2; emit(mist, x + Math.cos(a) * .9, y + .3, z + Math.sin(a) * 1.1, Math.cos(a) * s + vel.x * .3, 1.5 + Math.random() * 2, Math.sin(a) * s + vel.z * .3, .8 + Math.random() * .5, 2.5, .9, .95, 1, .5, .38, 2); }
      ring(x, y + .15, z, false, .8, out ? 3.6 : 4.6, .9, 0xcfeeff, .9);
      if (!out) for (let i = 0; i < 24; i++) emit(bubbles, x + rnd(.9), y + rnd(.4), z + rnd(1.1), rnd(.8), -.6 - Math.random(), rnd(.8), 1.2 + Math.random(), -2.4, .85, .95, 1, .1 + Math.random() * .12, .9, .3);
    } else if (kind === 'airIn') {
      ring(x - fwd.x * .6, y + .5, z - fwd.z * .6, true, .6, 3.2, .5, 0xdff3ff, .6);
      for (let i = 0; i < 30; i++) { const a = Math.random() * 2 * PI, s = 2 + Math.random() * 3; emit(spark, x + rnd(.5), y + .5 + rnd(.3), z + rnd(.5), Math.cos(a) * s + vel.x * .6, Math.sin(a) * s * .6 + 1, rnd(1) + vel.z * .6 - fwd.z * 2, .5 + Math.random() * .4, 2, .85, .93, 1, .2, .7, 1.5); }
    } else if (kind === 'airOut') {
      ring(x, y + .08, z, false, .6, 3.2, .7, 0xd8cfc0, .55);
      for (let i = 0; i < 34; i++) { const a = Math.random() * 2 * PI, s = 2 + Math.random() * 3; emit(mist, x + Math.cos(a) * .8, y + .15, z + Math.sin(a) * .8, Math.cos(a) * s + vel.x * .3, .4 + Math.random() * 1.4, Math.sin(a) * s + vel.z * .3, .7 + Math.random() * .6, .8, .72, .67, .6, .45 + Math.random() * .3, .55, 2.2); }
    } else if (kind === 'roll') {
      for (const g of wingsArr) {
        g.tip.getWorldPosition(tmp2);
        for (let i = 0; i < 14; i++) emit(spark, tmp2.x + rnd(.15), tmp2.y + rnd(.15), tmp2.z + rnd(.15), vel.x * .7 + rnd(1.5), rnd(1.5), vel.z * .7 + rnd(1.5), .35 + Math.random() * .35, 0, .9, .95, 1, .14, .9, 1);
      }
      ring(x, y + .5, z, true, .8, 2.6, .4, 0xffffff, .45);
    } else if (kind === 'dash') {
      if (W >= A) {
        ring(x - fwd.x * 1.6, y + .5, z - fwd.z * 1.6, true, .5, 2.8, .6, 0x9fe4ff, .8);
        ductPiv.getWorldPosition(tmp2);
        for (let i = 0; i < 30; i++) emit(bubbles, tmp2.x + rnd(.4), tmp2.y + rnd(.4), tmp2.z + rnd(.4), -fwd.x * (3 + Math.random() * 4) + rnd(1), rnd(1), -fwd.z * (3 + Math.random() * 4) + rnd(1), .9 + Math.random() * .8, -2.4, .85, .95, 1, .1 + Math.random() * .1, .9, .4);
      } else {
        ring(x - fwd.x * 1.2, y + .5, z - fwd.z * 1.2, true, .5, 3.2, .45, 0xffe2b8, .9);
        for (const g of wingsArr) { g.jet.getWorldPosition(tmp2); for (let i = 0; i < 12; i++) emit(spark, tmp2.x + rnd(.1), tmp2.y + rnd(.1), tmp2.z + rnd(.1), -fwd.x * (4 + Math.random() * 5) + rnd(1), rnd(1), -fwd.z * (4 + Math.random() * 5) + rnd(1), .3 + Math.random() * .3, 0, 1, .75, .45, .16, 1, .5); }
        boostGlow = 1.6;
      }
    }
  }

  function dispose() {
    set(0, 0);                                           // put the wheels back exactly
    body.remove(air); body.remove(water);
    if (fxRoot) {
      if (fxRoot.parent) fxRoot.parent.remove(fxRoot);
      bubbles.obj.geometry.dispose(); burst.obj.geometry.dispose(); mist.obj.geometry.dispose(); spark.obj.geometry.dispose();
      for (const t of trails) t.obj.geometry.dispose();
      for (const r of rings) { r.o.geometry.dispose(); r.o.material.dispose(); }
    }
    for (const o of own) o.dispose();
    fxRoot = null;
  }

  set(0, 0);
  return {
    set, update, fx, dispose,
    get air() { return A; }, get water() { return W; },
    parts: { air, water },
  };
}

window.KartTransform = { attach, version: 1 };
})();
