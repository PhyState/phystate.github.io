// 4D comparison viewer: the inline script of the supplementary page (supp_html.zip index.html), verbatim.
// Builds nothing itself: site.js writes the .cmp blocks before this runs.
const FD = 0.32, STEP = 0.16, DPR = Math.min(2, window.devicePixelRatio || 1);
const PSZ0 = 1.25 ** 2;
const PS = ds => ds.startsWith("kubric") ? 0.25 : 0.5;
const RAW = {}, DEC = {}, WAIT = {}, LUTS = {};
window.D4PUT = (k, s) => { RAW[k] = s; const w = WAIT[k] || []; delete WAIT[k]; w.forEach(f => f()); };
const dec = (s, T) => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return new T(u.buffer); };
const inflate = async s => new Uint8Array(await new Response(new Blob([dec(s, Uint8Array)]).stream().pipeThrough(new DecompressionStream("deflate"))).arrayBuffer());
async function decodeDroid(s) {
  const A = {}, TY = { uint8: Uint8Array, uint16: Uint16Array };
  for (const [k, a] of Object.entries(s.arr)) {
    const b = await inflate(a.z);
    if (a.enc !== "d12") { A[k] = new TY[a.enc](b.buffer, 0, b.byteLength / TY[a.enc].BYTES_PER_ELEMENT); continue; }
    const [T, N] = a.shape, n = T * 3 * N, acc = new Int32Array(3 * N), out = new Float32Array(T * N * 3);
    for (let f = 0; f < T; f++) for (let k3 = 0; k3 < 3; k3++) { const o = (f * 3 + k3) * N, l = s.lo[k3], e = (s.hi[k3] - s.lo[k3]) / 65535;
      for (let i = 0; i < N; i++) { const c = (acc[k3 * N + i] += ((b[o + i] | (b[n + o + i] << 8)) << 16) >> 16); out[(f * N + i) * 3 + k3] = l + ((c << 4) + 8) * e; } }
    A[k] = out;
  }
  return { ...s, arr: null, A };
}
async function decodeScene(s) {
  if (s.kind === "droid") return decodeDroid(s);
  const N = s.N, F = s.F, P = [], ext = [0, 1, 2].map(k => (s.hi[k] - s.lo[k]) / 65535);
  if (s.enc === 2) {
    const sh = 16 - s.pb, half = 1 << (sh - 1), b = await inflate(s.pos), n = F * 3 * N, acc = new Int32Array(3 * N), u = {};
    for (let f = 0; f < F; f++) { const a = new Float32Array(3 * N);
      for (let k = 0; k < 3; k++) { const o = (f * 3 + k) * N, e = ext[k], l = s.lo[k];
        for (let i = 0; i < N; i++) { const d = ((b[o + i] | (b[n + o + i] << 8)) << 16) >> 16, c = (acc[k * N + i] += d);
          a[3 * i + k] = l + ((c << sh) + half) * e; } }
      P.push(a); }
    for (const f of ["rgb", "size", "coll", "aidx", "vel", "rgbc", "sizec", "apos", "avel", "aoff"]) if (s[f]) u[f] = (await inflate(s[f])).buffer;
    return { ...s, pos: null, P, rgb: new Uint8Array(u.rgb), size: new Float32Array(u.size), coll: new Uint8Array(u.coll),
             aidx: u.aidx ? new Uint32Array(u.aidx) : null, V: u.vel ? new Float32Array(u.vel) : null, t0: s.t0 ?? s.K - 1, nc: s.nc ?? 0,
             rgbc: s.nc ? new Uint8Array(u.rgbc) : null, sizec: s.nc ? new Float32Array(u.sizec) : null,
             apos: u.apos ? new Float32Array(u.apos) : null, avel: u.avel ? new Float32Array(u.avel) : null, aoff: u.aoff ? new Uint32Array(u.aoff) : null };
  }
  const q = dec(s.pos, Uint16Array);
  for (let f = 0; f < F; f++) { const a = new Float32Array(3 * N);
    for (let i = 0; i < N; i++) for (let k = 0; k < 3; k++) a[3 * i + k] = s.lo[k] + q[(f * N + i) * 3 + k] * ext[k];
    P.push(a); }
  return { ...s, pos: null, P, rgb: dec(s.rgb, Uint8Array), size: dec(s.size, Float32Array), coll: dec(s.coll, Uint8Array),
           aidx: dec(s.aidx, Uint32Array), V: dec(s.vel, Float32Array), t0: s.t0 ?? s.K - 1, nc: s.nc ?? 0,
           rgbc: s.nc ? dec(s.rgbc, Uint8Array) : null, sizec: s.nc ? dec(s.sizec, Float32Array) : null };
}
function getModel(k) {
  if (DEC[k]) return DEC[k];
  return new Promise((res, rej) => {
    const done = err => { if (err) return rej(k); if (!DEC[k]) { DEC[k] = decodeScene(RAW[k]); RAW[k] = null; } DEC[k].then(res, rej); };
    if (RAW[k]) return done();
    if (!WAIT[k]) { WAIT[k] = []; const sc = document.createElement("script"); sc.src = `data/${k}.js`;
      sc.onerror = () => { const w = WAIT[k] || []; delete WAIT[k]; w.forEach(f => f(true)); }; document.head.appendChild(sc); }
    WAIT[k].push(done);
  });
}
function lut(ds) {
  if (!LUTS[ds]) { const L = dec(D4CFG[ds].plasma, Uint8Array), vmax = D4CFG[ds].vmax;
    LUTS[ds] = s => { const i = Math.max(0, Math.min(255, Math.round(s / vmax * 255))) * 3; return [L[i] / 255, L[i + 1] / 255, L[i + 2] / 255]; }; }
  return LUTS[ds];
}
let R = null;
const gl = () => { if (!R) { R = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); R.setPixelRatio(1); } return R; };
const SHAFT = () => new THREE.CylinderGeometry(1, 1, 1, 8).translate(0, 0.5, 0), HEAD = () => new THREE.ConeGeometry(1, 1, 12).translate(0, 0.5, 0);
const Y = new THREE.Vector3(0, 1, 0), tmpM = new THREE.Matrix4(), tmpQ = new THREE.Quaternion(), tmpC = new THREE.Color();
const camDist = (s, tg) => Math.hypot(s.cam0[0] - tg[0], s.cam0[1] - tg[1], s.cam0[2] - tg[2]);
class Panel {
  constructor(cv, s, G) {
    const C = G.C; this.cv = cv; this.cx = cv.getContext("2d"); this.s = s; this.G = G; this.plasma = lut(G.ds);
    const sc = this.scene = new THREE.Scene(); sc.background = new THREE.Color(0xffffff);
    const geo = this.geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(3 * s.N), 3));
    geo.setAttribute("color", new THREE.BufferAttribute(new Float32Array(3 * s.N), 3));
    geo.setAttribute("size", new THREE.BufferAttribute(new Float32Array(s.N), 1));
    this.mat = new THREE.ShaderMaterial({ uniforms: { uScale: { value: 1 } }, vertexColors: true,
      vertexShader: `attribute float size; uniform float uScale; varying vec3 vC;
        void main() { vC = color; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv;
          gl_PointSize = max(1.0, size * uScale / -mv.z); }`,
      fragmentShader: `varying vec3 vC; void main() { vec2 c = gl_PointCoord - 0.5; if (dot(c, c) > 0.25) discard; gl_FragColor = vec4(vC, 1.0); }` });
    const pts = new THREE.Points(geo, this.mat); pts.frustumCulled = false; sc.add(pts);
    const nA = s.aoff ? s.AMAX : s.A;
    this.shaft = new THREE.InstancedMesh(SHAFT(), new THREE.MeshBasicMaterial(), nA);
    this.head = new THREE.InstancedMesh(HEAD(), new THREE.MeshBasicMaterial(), nA);
    for (const M of [this.shaft, this.head]) { M.setColorAt(0, new THREE.Color(1, 1, 1)); M.frustumCulled = false; M.renderOrder = 2; sc.add(M); }
    this.cam = new THREE.PerspectiveCamera(2 * Math.atan(0.5 / C.focal) * 180 / Math.PI, 1, 0.01, 200); this.cam.up.set(0, 0, 1);
  }
  target() { const G = this.G, b = G.tg0 || this.s.target; return [b[0] + G.pan[0], b[1] + G.pan[1], b[2] + G.pan[2]]; }
  eye(tg) { const s = this.s, G = this.G, az0 = Math.atan2(s.cam0[1] - tg[1], s.cam0[0] - tg[0]);
    const a = az0 + G.az * Math.PI / 180, e = G.el * Math.PI / 180, d = G.dm * camDist(s, tg);
    return [tg[0] + d * Math.cos(e) * Math.cos(a), tg[1] + d * Math.cos(e) * Math.sin(a), tg[2] + d * Math.sin(e)]; }
  update() {
    const s = this.s, G = this.G, C = G.C, N = s.N, geo = this.geo;
    const f = Math.max(s.nc, Math.min(G.t, s.F - 1));
    geo.attributes.position.array.set(s.P[f]); geo.attributes.position.needsUpdate = true;
    const ctx = f < s.nc, RGB = ctx ? s.rgbc.subarray(f * N * 3, (f + 1) * N * 3) : s.rgb;
    geo.attributes.size.array.set(ctx ? s.sizec.subarray(f * N, (f + 1) * N) : s.size); geo.attributes.size.needsUpdate = true;
    const col = geo.attributes.color.array, w = G.mode === "pc" ? 0 : C.whiten;
    for (let i = 0; i < N; i++) {
      let r = RGB[3 * i] / 255, g = RGB[3 * i + 1] / 255, b = RGB[3 * i + 2] / 255;
      if (G.mode === "coll" && s.coll[f * N + i]) { const k = C.coll_tint; r = k * C.coll[0] + (1 - k) * r; g = k * C.coll[1] + (1 - k) * g; b = k * C.coll[2] + (1 - k) * b; }
      else { r = (1 - w) * r + w; g = (1 - w) * g + w; b = (1 - w) * b + w; }
      col[3 * i] = r; col[3 * i + 1] = g; col[3 * i + 2] = b;
    }
    geo.attributes.color.needsUpdate = true;
    let n = 0;
    if (G.mode === "vel") {
      const rad = 0.0022 * G.dm * camDist(s, this.target()), P = s.P[f];
      const own = !!s.aoff, j0 = own ? s.aoff[f] : 0, j1 = own ? s.aoff[f + 1] : s.A;
      for (let j = j0; j < j1; j++) {
        const A = own ? s.avel : s.V, o = own ? 3 * j : (f * s.A + j) * 3, vx = A[o], vy = A[o + 1], vz = A[o + 2], sp = Math.hypot(vx, vy, vz);
        if (sp <= C.arrow_min) continue;
        const i = own ? 0 : s.aidx[j], p = own ? new THREE.Vector3(s.apos[o], s.apos[o + 1], s.apos[o + 2]) : new THREE.Vector3(P[3 * i], P[3 * i + 1], P[3 * i + 2]);
        const L = C.arrow_len ? C.arrow_len : C.tau * sp, dir = new THREE.Vector3(vx / sp, vy / sp, vz / sp), hl = Math.min(0.4 * L, 6 * rad);
        tmpQ.setFromUnitVectors(Y, dir);
        tmpM.compose(p, tmpQ, new THREE.Vector3(rad, L - hl, rad)); this.shaft.setMatrixAt(n, tmpM);
        tmpM.compose(p.clone().addScaledVector(dir, L - hl), tmpQ, new THREE.Vector3(2.4 * rad, hl, 2.4 * rad)); this.head.setMatrixAt(n, tmpM);
        const c = this.plasma(sp); tmpC.setRGB(c[0], c[1], c[2]); this.shaft.setColorAt(n, tmpC); this.head.setColorAt(n, tmpC); n++;
      }
    }
    for (const M of [this.shaft, this.head]) { M.count = n; M.instanceMatrix.needsUpdate = true; if (M.instanceColor) M.instanceColor.needsUpdate = true; }
  }
  draw() {
    const W = this.cv.width, H = this.cv.height; if (!W || !H) return;
    const r = gl(); if (r.domElement.width !== W || r.domElement.height !== H) r.setSize(W, H, false);
    const tg = this.target(), e = this.eye(tg);
    this.cam.position.set(e[0], e[1], e[2]); this.cam.lookAt(tg[0], tg[1], tg[2]); this.cam.updateMatrixWorld();
    this.mat.uniforms.uScale.value = this.G.C.focal * H * PS(this.G.ds) * this.G.psz;
    r.render(this.scene, this.cam); this.cx.drawImage(r.domElement, 0, 0);
  }
}
const DSEG = 28, DPT = 0.0045, DKEY = { gt: "gt", ours: "dino", wan: "wan", pwl: "pwl" };
const droidMat = depth => new THREE.ShaderMaterial({ uniforms: { uScale: { value: 1 } }, vertexColors: true, depthTest: depth,
  vertexShader: `attribute float size; uniform float uScale; varying vec3 vC;
    void main() { vC = color; if (size <= 0.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); gl_PointSize = 0.0; return; }
      vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = max(1.5, size * uScale / -mv.z); }`,
  fragmentShader: `varying vec3 vC; void main() { vec2 c = gl_PointCoord - 0.5; if (dot(c, c) > 0.25) discard; gl_FragColor = vec4(vC, 1.0); }` });
function droidPts(n, depth) { const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(3 * n), 3)); g.setAttribute("color", new THREE.BufferAttribute(new Float32Array(3 * n), 3));
  g.setAttribute("size", new THREE.BufferAttribute(new Float32Array(n), 1)); const p = new THREE.Points(g, droidMat(depth)); p.frustumCulled = false; return p; }
class DroidPanel {
  constructor(cv, s, m, G) {
    this.cv = cv; this.cx = cv.getContext("2d"); this.s = s; this.G = G; const k = this.k = DKEY[m], A = s.A, Ng = s.Ng;
    this.src = k === "gt" ? A.gt_bg_pos : A["bg_" + k]; this.ev = A["eval_" + k];
    const sc = this.scene = new THREE.Scene(); sc.background = new THREE.Color(0xffffff);
    this.bg = droidPts(Ng, true); this.tr = droidPts(s.Nt * (s.T - 1) * DSEG, false); this.td = droidPts(s.Nt, false); this.rb = droidPts(s.Nr, false);
    const bc = this.bg.geometry.attributes.color.array; for (let i = 0; i < 3 * Ng; i++) bc[i] = A.gt_rgb0[i] / 255;
    const rc = this.rb.geometry.attributes.color.array; for (let i = 0; i < s.Nr; i++) { rc[3 * i] = 1; rc[3 * i + 1] = 0.30; rc[3 * i + 2] = 0.65; }
    this.rb.geometry.attributes.size.array.fill(1.2 * DPT);
    this.tr.renderOrder = 5; this.td.renderOrder = 6; this.rb.renderOrder = 4; [this.bg, this.rb, this.tr, this.td].forEach(x => sc.add(x));
    this.cam = new THREE.PerspectiveCamera(2 * Math.atan(0.5 / G.C.focal) * 180 / Math.PI, 1, 0.01, 50); this.cam.up.set(0, 0, 1);
  }
  update() {
    const s = this.s, A = s.A, Ng = s.Ng, Ne = s.Ne, k = this.k, t = Math.min(this.G.t, s.T - 1), src = this.src, ok = A.gt_bg_ok;
    const bp = this.bg.geometry.attributes.position.array, bs = this.bg.geometry.attributes.size.array;
    for (let j = 0; j < Ng; j++) { const o = (t * Ng + j) * 3, show = ok[j];
      bp[3 * j] = src[o]; bp[3 * j + 1] = src[o + 1]; bp[3 * j + 2] = src[o + 2]; bs[j] = show ? DPT : 0; }
    const ev = this.ev;
    const tp = this.tr.geometry.attributes.position.array, tc = this.tr.geometry.attributes.color.array, ts = this.tr.geometry.attributes.size.array;
    const dp = this.td.geometry.attributes.position.array, dc = this.td.geometry.attributes.color.array, dz = this.td.geometry.attributes.size.array;
    ts.fill(0); let n = 0;
    for (let q = 0; q < s.Nt; q++) { const j = A.trk_idx[q], r = A.trk_rgb[3 * q] / 255, gg = A.trk_rgb[3 * q + 1] / 255, b = A.trk_rgb[3 * q + 2] / 255;
      for (let f = 1; f <= t; f++) { const a = ((f - 1) * Ne + j) * 3, c = (f * Ne + j) * 3;
        for (let u = 0; u < DSEG; u++, n++) { const w = u / DSEG; for (let d = 0; d < 3; d++) tp[3 * n + d] = ev[a + d] * (1 - w) + ev[c + d] * w;
          tc[3 * n] = r; tc[3 * n + 1] = gg; tc[3 * n + 2] = b; ts[n] = 0.45 * DPT; } }
      const e = (t * Ne + j) * 3; for (let d = 0; d < 3; d++) dp[3 * q + d] = ev[e + d]; dc[3 * q] = r; dc[3 * q + 1] = gg; dc[3 * q + 2] = b; dz[q] = 2.2 * DPT; }
    this.rb.geometry.attributes.position.array.set(A.robot.subarray(t * s.Nr * 3, (t + 1) * s.Nr * 3));
    for (const P of [this.bg, this.tr, this.td, this.rb]) for (const at of Object.values(P.geometry.attributes)) at.needsUpdate = true;
  }
  draw() {
    const W = this.cv.width, H = this.cv.height; if (!W || !H) return;
    const r = gl(); if (r.domElement.width !== W || r.domElement.height !== H) r.setSize(W, H, false);
    const tg = this.target(), e = this.eye(tg);
    this.cam.position.set(e[0], e[1], e[2]); this.cam.lookAt(tg[0], tg[1], tg[2]); this.cam.updateMatrixWorld();
    for (const P of [this.bg, this.tr, this.td, this.rb]) P.material.uniforms.uScale.value = this.G.C.focal * H * this.G.psz;
    this.tr.visible = this.td.visible = !!this.G.t3;
    r.render(this.scene, this.cam); this.cx.drawImage(r.domElement, 0, 0);
  }
}
DroidPanel.prototype.target = Panel.prototype.target; DroidPanel.prototype.eye = Panel.prototype.eye;
function requestDraw(G) {
  if (G.raf) return;
  G.raf = requestAnimationFrame(() => { G.raf = 0; for (const p of G.panels) { p.update(); p.draw(); } });
}
function resetView(G) {
  const p = G.panels[0], s = p.s, st = G.C.start, base = G.tg0 || s.target;
  G.pan = [0, 1, 2].map(k => st.tg[k] - base[k]);
  const tg = p.target(), c = st.eye, d = Math.hypot(c[0] - tg[0], c[1] - tg[1], c[2] - tg[2]);
  G.az = (Math.atan2(c[1] - tg[1], c[0] - tg[0]) - Math.atan2(s.cam0[1] - tg[1], s.cam0[0] - tg[0])) * 180 / Math.PI;
  G.el = Math.asin((c[2] - tg[2]) / d) * 180 / Math.PI;
  G.dm = d / camDist(s, tg); G.psz = PSZ0;
}
function initBlock(B) {
  if (B.dataset.ready) return; B.dataset.ready = 1;
  const ds = B.dataset.ds, K = +B.dataset.k, T = +B.dataset.t;
  const G = { B, ds, K, T, C: D4CFG[ds] || { focal: 1.3 }, t: K - 1, mode: "pc", psz: PSZ0, panels: [], pan: [0, 0, 0], az: 0, el: 35, dm: 1, tg0: null, armed: false, timer: null, raf: 0, held: false };
  const V = [...B.querySelectorAll("video")], fr = B.querySelector(".fr"), lbl = B.querySelector(".flbl"), trk = B.querySelector(".trk"), btn = B.querySelector(".play");
  const src = v => (trk.checked && v.dataset.trk) ? v.dataset.trk : v.dataset.rgb;
  const seekVideos = () => V.forEach(v => { if (v.readyState >= 1) v.currentTime = (G.t + 0.5) * FD; });
  const loadVideos = () => V.forEach(v => { const s = src(v); if (v.getAttribute("src") === s) return; v.preload = "auto"; v.src = s;
    v.addEventListener("loadedmetadata", () => { v.currentTime = (G.t + 0.5) * FD; }, { once: true }); });
  const setT = t => { G.t = t; fr.value = t; seekVideos(); requestDraw(G);
    lbl.innerHTML = `frame <span class="mono">${String(t).padStart(2, "0")}/${T - 1}</span> <span class="${t < K ? "in" : "pr"}">${t < K ? "input" : "predicted"}</span>`; };
  loadVideos(); setT(0);
  fr.addEventListener("input", () => { stop(); G.held = true; setT(+fr.value); });
  trk.addEventListener("change", loadVideos);
  const t3 = B.querySelector(".trk3"); if (t3) t3.addEventListener("change", () => { G.t3 = t3.checked; requestDraw(G); });
  const stop = () => { if (G.timer) { clearInterval(G.timer); G.timer = null; btn.textContent = "▶ Play"; btn.setAttribute("aria-pressed", "false"); } };
  const start = () => { if (G.timer) return; btn.textContent = "❚❚ Pause"; btn.setAttribute("aria-pressed", "true");
    if (G.t >= T - 1) setT(0); G.timer = setInterval(() => setT((G.t + 1) % T), (ds.startsWith("droid") ? 2 : 1) * STEP * 1000); };
  btn.onclick = () => { if (G.timer) { stop(); G.held = true; } else { G.held = false; start(); } };
  new IntersectionObserver(es => es.forEach(e => { if (!e.isIntersecting) stop(); else if (!G.held) start(); })).observe(B);
  B.querySelectorAll(".lay button").forEach(b => b.onclick = () => { G.mode = b.dataset.mode;
    B.querySelectorAll(".lay button").forEach(x => x.setAttribute("aria-pressed", x === b)); requestDraw(G); });
  B.querySelector(".reset").onclick = () => { if (G.panels.length) { resetView(G); requestDraw(G); } };
  const zoom = k => { G.dm = Math.max(0.1, G.dm * k); requestDraw(G); };
  B.querySelector(".zin").onclick = () => zoom(1 / 1.15); B.querySelector(".zout").onclick = () => zoom(1.15);
  const psz = k => { G.psz = Math.max(0.2, Math.min(5, G.psz * k)); requestDraw(G); };
  B.querySelector(".pup").onclick = () => psz(1.25); B.querySelector(".pdn").onclick = () => psz(1 / 1.25);
  const cvs = [...B.querySelectorAll("canvas.p4d")];
  const droid = ds.startsWith("droid");
  Promise.all(cvs.map(cv => getModel(droid ? `${ds}/clip` : `${ds}/${cv.dataset.m}`))).then(ss => {
    if (droid) G.C = { ...G.C, start: ss[0].start };
    G.panels = cvs.map((cv, i) => droid ? new DroidPanel(cv, ss[i], cv.dataset.m, G) : new Panel(cv, ss[i], G));
    const c0 = ss[0].cam0;
    if (ss.every(s => camDist(s, c0) < 1e-3)) G.tg0 = ss[0].target.slice();
    resetView(G);
    cvs.forEach((cv, i) => { cv.closest(".p4w").classList.add("ok"); bindPointer(G, cv, G.panels[i]);
      new ResizeObserver(() => { const w = Math.round(cv.clientWidth * DPR); if (w && cv.width !== w) { cv.width = cv.height = w; requestDraw(G); } }).observe(cv); });
    requestDraw(G);
  }).catch(k => cvs.forEach(cv => { cv.closest(".p4w").querySelector(".ld").textContent = "could not load the 4D data"; }));
  B.querySelectorAll(".mgrid").forEach(g => g.addEventListener("pointerleave", () => { G.armed = false; B.classList.remove("armed"); }));
}
function bindPointer(G, cv, p) {
  let drag = null;
  cv.addEventListener("contextmenu", e => e.preventDefault());
  cv.addEventListener("pointerdown", e => { drag = { x: e.clientX, y: e.clientY, pan: e.shiftKey || e.button === 2 }; cv.setPointerCapture(e.pointerId);
    G.armed = true; G.B.classList.add("armed"); });
  cv.addEventListener("pointerup", () => { drag = null; });
  cv.addEventListener("pointercancel", () => { drag = null; });
  cv.addEventListener("pointermove", e => {
    if (!drag) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY;
    if (drag.pan) {
      const tg = p.target(), d = G.dm * camDist(p.s, tg), k = d / cv.clientWidth / G.C.focal;
      const r = new THREE.Vector3().setFromMatrixColumn(p.cam.matrixWorld, 0), u = new THREE.Vector3().setFromMatrixColumn(p.cam.matrixWorld, 1);
      for (let i = 0; i < 3; i++) G.pan[i] += (-dx * r.getComponent(i) + dy * u.getComponent(i)) * k;
      G.dm = d / camDist(p.s, p.target());
    } else { G.az -= dx * 0.3; G.el = Math.max(-5, Math.min(89, G.el + dy * 0.3)); }
    requestDraw(G);
  });
  cv.addEventListener("wheel", e => { if (!G.armed) return; e.preventDefault(); G.dm = Math.max(0.1, G.dm * Math.pow(1.1, Math.sign(e.deltaY))); requestDraw(G); },
    { passive: false });
}
const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { initBlock(e.target); io.unobserve(e.target); } }), { rootMargin: "600px 0px" });
document.querySelectorAll(".cmp").forEach(b => io.observe(b));
document.querySelectorAll(".ropes").forEach(R => { const d = R.closest("details"), V = [...R.querySelectorAll("video")]; let vis = false;
  const go = () => V.forEach(v => { if (d.open && vis) { v.preload = "auto"; v.play().catch(() => {}); } else v.pause(); });
  d.addEventListener("toggle", () => { if (d.open) V.forEach(v => { v.currentTime = 0; }); go(); });
  new IntersectionObserver(es => { vis = es[0].isIntersecting; go(); }).observe(R); });
const openHash = () => { const el = location.hash && document.getElementById(location.hash.slice(1)); if (el) { let d = el.closest("details"); while (d) { d.open = true; d = d.parentElement.closest("details"); } } };
addEventListener("hashchange", openHash); openHash();
