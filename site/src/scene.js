// Decision Space: the 3D decision model (three.js). main.js loads it only where WebGL runs.
//
// Everything drawn stands for something the engine computed for the current work item:
//   block       a recorded decision. Settled ones (accepted) are solid; superseded ones are glass.
//   height      the decision's topic score for this work item (model.liftFor).
//   collar      the consistency bar, topic score MIN_SCORE, on the related decisions.
//   pebbles     the options a decision rejected. One rises when the work item names it; it turns
//               orange only when that makes a conflict.
//   probe       the work item, at the centre of the plan.
//   dim lines   the related decisions, five at most, each labelled with its score.
//   ring        the decision the verdict cites, in the verdict's colour.
// Labels are real buttons (made by main.js), placed over the model on every frame.

import {
  WebGLRenderer, Scene, PerspectiveCamera, Group, Mesh, BoxGeometry, CylinderGeometry, SphereGeometry, RingGeometry,
  PlaneGeometry, EdgesGeometry, LineSegments, LineLoop, Line, LineBasicMaterial, LineDashedMaterial,
  BufferGeometry, Float32BufferAttribute, Vector2, Vector3, Color, MeshStandardMaterial, MeshMatcapMaterial,
  MeshBasicMaterial, ShadowMaterial, ShaderMaterial, SpriteMaterial, Sprite, CanvasTexture, HemisphereLight,
  DirectionalLight, Raycaster, SRGBColorSpace, NeutralToneMapping, PCFShadowMap, AdditiveBlending, NormalBlending,
  DoubleSide,
} from 'three';
import { pebblePositions, collarHeight, LIFT } from './model.js';
import { metalMatcap } from './matcap.js';

const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const smooth = (t) => { const x = clamp(t, 0, 1); return x * x * (3 - 2 * x); };
// Flat UI colours (lines, rings, labels) keep their exact CSS value: no tone mapping on them.
const FLAT = { transparent: true, toneMapped: false };
const damp = (cur, target, lambda, dt) => cur + (target - cur) * (1 - Math.exp(-lambda * dt));
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

// A spring with a little overshoot: blocks and pebbles feel like they have weight.
const spring = (x) => ({ x, v: 0, t: x });
function stepSpring(s, dt, k = 150, zeta = 0.62) {
  const c = 2 * Math.sqrt(k) * zeta;
  s.v += (k * (s.t - s.x) - c * s.v) * dt;
  s.x += s.v * dt;
  if (Math.abs(s.t - s.x) < 5e-4 && Math.abs(s.v) < 5e-4) { s.x = s.t; s.v = 0; return false; }
  return true;
}

const GRID_VERT = `
varying vec2 vXZ;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vXZ = w.xz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

// An antialiased drafting grid that fades out, so the plan has no visible edge.
const GRID_FRAG = `
uniform vec3 uColor;
uniform float uAlpha;
uniform float uFade;
varying vec2 vXZ;
float gridLine(vec2 p) {
  vec2 g = abs(fract(p - 0.5) - 0.5) / fwidth(p);
  return 1.0 - min(min(g.x, g.y), 1.0);
}
void main() {
  float minor = gridLine(vXZ);
  float major = gridLine(vXZ / 5.0);
  float fade = 1.0 - smoothstep(uFade * 0.4, uFade, length(vXZ));
  float a = max(minor * 0.5, major) * uAlpha * fade;
  if (a < 0.003) discard;
  gl_FragColor = vec4(uColor, a);
  #include <colorspace_fragment>
}`;

function haloTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.35, 'rgba(255,255,255,0.35)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  const tex = new CanvasTexture(c);
  tex.colorSpace = SRGBColorSpace;
  return tex;
}

// Page colours (CSS) -> scene colours. The design system stays the single source of truth.
function sceneColours(p) {
  const c = (s) => new Color().setStyle(s);
  const ink = c(p.ink);
  const ink3 = c(p['ink-3']);
  const panel = c(p.panel);
  return {
    dark: Boolean(p.dark),
    ink, ink3,
    bg: c(p.bg),
    block: p.dark ? panel.clone().lerp(ink3, 0.28) : panel,
    pebble: ink3,
    tone: { conflict: c(p.signal), hold: c(p.hold), quiet: c(p.quiet) },
  };
}

export function createStage(opts) {
  const { canvas, host, tags, decisions, layout, config, onSelect, onHint, onLost } = opts;
  const cfg = config.stage;
  let reduced = opts.reduceMotion();
  let pal = sceneColours(opts.palette);

  // ---- Renderer, camera, light ----------------------------------------------------------
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = NeutralToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  let pixelRatio = Math.min(devicePixelRatio || 1, cfg.maxPixelRatio);
  renderer.setPixelRatio(pixelRatio);

  // Matte card and a sky light, like an architectural model under a studio lamp: no environment
  // map to build, so the model is ready sooner.
  const scene = new Scene();

  const camera = new PerspectiveCamera(cfg.fov, 1, 0.5, 150);
  const hemi = new HemisphereLight(0xffffff, 0xffffff, 1);
  const key = new DirectionalLight(0xffffff, 2.4);
  key.position.set(-7, 14, 9);
  key.castShadow = cfg.shadows;
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 2, far: 40 });
  key.shadow.camera.updateProjectionMatrix();
  key.shadow.radius = 5;
  key.shadow.bias = -0.0005;
  key.shadow.normalBias = 0.02;
  scene.add(hemi, key, key.target);

  // ---- Ground: drafting grid, shadows, the orbit line ----------------------------------
  const R = Object.values(layout)[0]?.radius || 5.2;
  const gridMat = new ShaderMaterial({
    vertexShader: GRID_VERT,
    fragmentShader: GRID_FRAG,
    uniforms: { uColor: { value: new Color() }, uAlpha: { value: 0.1 }, uFade: { value: R + 9 } },
    transparent: true,
    depthWrite: false,
    toneMapped: false,
  });
  const grid = new Mesh(new PlaneGeometry(48, 48), gridMat);
  grid.rotation.x = -Math.PI / 2;
  grid.renderOrder = -3;
  const shadowMat = new ShadowMaterial({ opacity: 0.16, depthWrite: false });
  const shadowPlane = new Mesh(new PlaneGeometry(48, 48), shadowMat);
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.002;
  shadowPlane.receiveShadow = true;
  shadowPlane.renderOrder = -2;
  const orbitGeo = new BufferGeometry().setFromPoints(
    Array.from({ length: 180 }, (_, i) => new Vector3(Math.sin((i / 180) * TAU) * R, 0.004, Math.cos((i / 180) * TAU) * R)),
  );
  const orbitMat = new LineDashedMaterial({ ...FLAT, dashSize: 0.16, gapSize: 0.14, opacity: 0.45 });
  const orbit = new LineLoop(orbitGeo, orbitMat);
  orbit.computeLineDistances();
  scene.add(grid, shadowPlane, orbit);

  // ---- Decisions: block, edges, collar, pebbles ------------------------------------------
  const boxGeo = new BoxGeometry(1, 1, 1);
  boxGeo.translate(0, 0.5, 0);
  const edgeGeo = new EdgesGeometry(boxGeo);
  const collarGeo = new BufferGeometry().setFromPoints([
    new Vector3(-0.6, 0, -0.6), new Vector3(0.6, 0, -0.6), new Vector3(0.6, 0, 0.6), new Vector3(-0.6, 0, 0.6),
  ]);
  const pebbleGeo = new CylinderGeometry(0.13, 0.13, 0.08, 32);
  pebbleGeo.translate(0, 0.04, 0);
  const stemGeo = new BufferGeometry().setFromPoints([new Vector3(0, 0, 0), new Vector3(0, 1, 0)]);

  const blocks = decisions.map((d) => {
    const spot = layout[d.id];
    const settled = d.status === 'accepted' || d.status === 'unknown';
    const group = new Group();
    group.position.set(spot.x, 0, spot.z);
    group.rotation.y = spot.angle;
    const body = new Group();
    const mat = new MeshStandardMaterial({
      roughness: settled ? 0.86 : 0.3, metalness: 0,
      transparent: !settled, opacity: settled ? 1 : 0.16, depthWrite: settled,
    });
    const mesh = new Mesh(boxGeo, mat);
    mesh.castShadow = settled;
    mesh.receiveShadow = true;
    mesh.userData.id = d.id;
    const edgeMat = settled
      ? new LineBasicMaterial({ ...FLAT, opacity: 0.3 })
      : new LineDashedMaterial({ ...FLAT, opacity: 0.55, dashSize: 0.07, gapSize: 0.05 });
    const edges = new LineSegments(edgeGeo, edgeMat);
    if (!settled) edges.computeLineDistances();
    body.add(mesh, edges);
    const collar = new LineLoop(collarGeo, new LineBasicMaterial({ ...FLAT, opacity: 0 }));
    collar.position.y = collarHeight();
    group.add(body, collar);
    scene.add(group);
    const pebbles = pebblePositions(spot, d.rejectedOptions.length).map((p, j) => {
      const pmat = new MeshStandardMaterial({ roughness: 0.5, metalness: 0, emissive: new Color(0) });
      const m = new Mesh(pebbleGeo, pmat);
      m.position.set(p.x, 0, p.z);
      m.castShadow = true;
      m.userData.id = d.id;
      const stem = new Line(stemGeo, new LineBasicMaterial({ ...FLAT, opacity: 0 }));
      stem.position.set(p.x, 0, p.z);
      stem.scale.y = 0.001;
      scene.add(m, stem);
      return { option: d.rejectedOptions[j], mesh: m, mat: pmat, stem, y: spring(0), glow: 0, glowT: 0, kind: 'none' };
    });
    return {
      id: d.id, d, spot, settled, group, body, mesh, mat, edges, edgeMat, collar, pebbles,
      h: spring(LIFT.base), edgeO: 0.3, edgeOT: 0.3, collarO: 0, collarOT: 0, rank: -1, cited: false, hot: false,
    };
  });
  const blockById = new Map(blocks.map((b) => [b.id, b]));
  const pickables = blocks.map((b) => b.mesh);

  // ---- The work item: a probe at the centre ------------------------------------------------
  const metals = { dark: metalMatcap(true), light: metalMatcap(false) };
  const probeMat = new MeshMatcapMaterial({ matcap: metals.dark, toneMapped: false });
  const probe = new Mesh(new SphereGeometry(0.21, 48, 24), probeMat);
  probe.castShadow = true;
  const probeStem = new Line(stemGeo, new LineBasicMaterial({ ...FLAT, opacity: 0.5 }));
  const probeRing = new Mesh(new RingGeometry(0.34, 0.36, 72), new MeshBasicMaterial({ ...FLAT, opacity: 0.6, depthWrite: false, side: DoubleSide }));
  probeRing.rotation.x = -Math.PI / 2;
  probeRing.position.y = 0.005;
  scene.add(probe, probeStem, probeRing);
  const probeY = spring(1.15);

  // The scan: a ring that sweeps out from the work item when a check runs.
  const ripple = new Mesh(new RingGeometry(0.985, 1, 160), new MeshBasicMaterial({ ...FLAT, opacity: 0, depthWrite: false, side: DoubleSide }));
  ripple.rotation.x = -Math.PI / 2;
  ripple.position.y = 0.006;
  ripple.visible = false;
  scene.add(ripple);

  // The cited decision's ring, and a one-off pulse for a conflict.
  const ringGeo = new RingGeometry(0.9, 0.95, 120);
  const cited = new Mesh(ringGeo, new MeshBasicMaterial({ ...FLAT, opacity: 0, depthWrite: false, side: DoubleSide }));
  cited.rotation.x = -Math.PI / 2;
  cited.position.y = 0.007;
  const pulse = new Mesh(ringGeo, new MeshBasicMaterial({ ...FLAT, opacity: 0, depthWrite: false, side: DoubleSide }));
  pulse.rotation.x = -Math.PI / 2;
  pulse.position.y = 0.007;
  pulse.visible = false;
  scene.add(cited, pulse);
  const citedScale = spring(1);
  let citedO = 0;
  let citedOT = 0;
  let lastCitedId = null;

  const halo = new Sprite(new SpriteMaterial({ ...FLAT, map: haloTexture(), depthWrite: false, opacity: 0 }));
  halo.scale.setScalar(1.3);
  scene.add(halo);
  let haloO = 0;
  let haloOT = 0;
  let haloPebble = null;

  // Dimension lines from the work item to the related decisions: a line with a tick at each end.
  const dimGeo = new BufferGeometry();
  dimGeo.setAttribute('position', new Float32BufferAttribute([0, 0, 0, 1, 0, 0, 0, 0, -0.11, 0, 0, 0.11, 1, 0, -0.11, 1, 0, 0.11], 3));
  const dims = Array.from({ length: 5 }, () => {
    const mat = new LineBasicMaterial({ ...FLAT, opacity: 0 });
    const obj = new LineSegments(dimGeo, mat);
    obj.position.y = 0.012;
    obj.scale.x = 0.0001;
    scene.add(obj);
    const mark = document.createElement('span');
    mark.className = 'mark';
    mark.setAttribute('aria-hidden', 'true');
    tags.append(mark);
    return { obj, mat, mark, id: null, len: 1, dir: new Vector2(1, 0), grow: 0, growT: 0, op: 0, opT: 0 };
  });
  const optionMarks = Array.from({ length: 4 }, () => {
    const el = document.createElement('span');
    el.className = 'mark opt';
    el.setAttribute('aria-hidden', 'true');
    el.style.opacity = '0';
    tags.append(el);
    return { el, pebble: null };
  });
  const tagEls = new Map([...tags.querySelectorAll('.tag')].map((t) => [t.dataset.id, t]));

  // Where each label's words sit around its anchor point. An observer keeps this current, so
  // placing labels every frame never forces a layout.
  const boxes = new Map();
  const sizer = new ResizeObserver((entries) => {
    for (const { target: el } of entries) {
      const w = el.offsetWidth;
      const h = el.offsetHeight;
      if (!el.classList.contains('tag')) {
        const opt = el.classList.contains('opt'); // option marks hang above their point
        boxes.set(el, { l: -w / 2, r: w / 2, t: opt ? -h : -h / 2, b: opt ? 0 : h / 2 });
        continue;
      }
      // A label is a 44px touch target with a stem under the words: only the words count.
      let l = 0, r = 0, t = Infinity, b = -Infinity;
      for (const s of el.children) {
        if (!s.offsetHeight) continue; // a hidden title
        l = Math.min(l, -s.offsetWidth / 2);
        r = Math.max(r, s.offsetWidth / 2);
        t = Math.min(t, s.offsetTop - h);
        b = Math.max(b, s.offsetTop + s.offsetHeight - h);
      }
      boxes.set(el, { l, r, t, b });
    }
    wake(); // place the labels again with the new sizes, even when the model is at rest
  });
  for (const el of [...tagEls.values(), ...dims.map((d) => d.mark), ...optionMarks.map((o) => o.el)]) sizer.observe(el);
  const crowded = new Set();
  const taken = [];

  // ---- Colours ---------------------------------------------------------------------------
  function paint() {
    const dark = pal.dark;
    // The sky light does all the fill. On the dark card its ground half is lifted, or the toe of
    // the tone curve crushes the shaded sides of the blocks to black.
    hemi.color.set(0xffffff);
    hemi.groundColor.copy(pal.bg);
    if (dark) hemi.groundColor.lerp(hemi.color, 0.5);
    hemi.intensity = dark ? 2.4 : 2;
    key.intensity = dark ? 2.4 : 2.6;
    shadowMat.opacity = dark ? 0.42 : 0.15;
    gridMat.uniforms.uColor.value.copy(pal.ink);
    gridMat.uniforms.uAlpha.value = dark ? 0.075 : 0.1;
    orbitMat.color.copy(pal.ink3);
    for (const b of blocks) {
      b.mat.color.copy(pal.block);
      b.collar.material.color.copy(pal.ink3);
      for (const p of b.pebbles) p.stem.material.color.copy(pal.ink3);
    }
    probeMat.matcap = dark ? metals.light : metals.dark;
    probeStem.material.color.copy(pal.ink);
    probeRing.material.color.copy(pal.ink);
    ripple.material.color.copy(pal.ink);
    halo.material.blending = dark ? AdditiveBlending : NormalBlending;
    recolour();
  }

  // Colours that depend on the current check and selection.
  function recolour() {
    const tone = state ? pal.tone[state.tone] : pal.tone.quiet;
    for (const b of blocks) {
      const c = b.cited ? tone : pal.ink;
      b.edgeMat.color.copy(c);
      for (const p of b.pebbles) {
        if (p.kind === 'conflict') {
          p.mat.color.copy(pal.tone.conflict);
          p.mat.emissive.copy(pal.tone.conflict).multiplyScalar(pal.dark ? 0.9 : 0.55);
          p.stem.material.color.copy(pal.tone.conflict);
        } else {
          p.mat.color.copy(p.kind === 'named' ? pal.ink : pal.pebble);
          p.mat.emissive.setRGB(0, 0, 0);
          p.stem.material.color.copy(pal.ink3);
        }
      }
    }
    for (const dm of dims) dm.mat.color.copy(dm.id && dm.id === state?.citedId ? tone : pal.ink3);
    cited.material.color.copy(tone);
    pulse.material.color.copy(tone);
    halo.material.color.copy(pal.tone.conflict);
  }

  // ---- State, timing and the render loop --------------------------------------------------
  let state = null;
  let selectedId = null;
  let hoveredId = null;
  let clock = 0;
  let raf = 0;
  let last = 0;
  let visible = true;
  let disposed = false;
  let frames = 0;
  const timeline = [];
  const tweens = new Set();
  const BASE_AZ = -0.16; // a little off square, so the blocks read as solids
  const PLAN_EL = 1.5; // looking almost straight down, as the plan drawing does
  const view = { az: BASE_AZ, el: cfg.elevation, distK: 1 };
  const aim = { az: BASE_AZ, el: cfg.elevation, distK: 1 };
  const cam = { az: BASE_AZ, el: cfg.elevation }; // as last rendered, for the labels
  const user = { az: 0, el: 0, vAz: 0, vEl: 0 };
  const perf = { sum: 0, n: 0, level: 0 };
  let fitDist = 20;
  let fitShift = 0; // px, see shiftAt()
  let compiled = false;
  let size = { w: 1, h: 1 };
  let drag = null;

  function later(sec, fn) { timeline.push({ at: clock + sec, fn }); wake(); }
  function tween(dur, step, done) { tweens.add({ t: 0, dur, step, done }); wake(); }

  function wake() {
    if (!raf && visible && !disposed) {
      last = performance.now();
      raf = requestAnimationFrame(frame);
    }
  }

  function frame(now) {
    raf = 0;
    const dt = Math.min((now - last) / 1000, 1 / 30);
    last = now;
    clock += dt;
    const busy = tick(dt);
    const drifting = config.motion.idleDrift && !reduced && perf.level < 3;
    frames += 1;
    if (busy || !drifting || frames % 2 === 0) {
      render();
      if (busy) measure(dt);
    }
    if ((busy || drifting) && visible && !disposed) raf = requestAnimationFrame(frame);
  }

  // Slow device: drop resolution first, then shadows, then the idle sway.
  function measure(dt) {
    perf.sum += dt * 1000;
    perf.n += 1;
    if (perf.n < 45) return;
    const avg = perf.sum / perf.n;
    perf.sum = 0;
    perf.n = 0;
    if (avg <= cfg.slowFrameMs || perf.level >= 3) return;
    perf.level += 1;
    if (perf.level === 1 && pixelRatio > 1) { pixelRatio = 1; renderer.setPixelRatio(1); resize(); }
    else if (perf.level <= 2) { perf.level = 2; key.castShadow = false; shadowPlane.visible = false; }
  }

  function tick(dt) {
    let busy = false;
    for (let i = timeline.length - 1; i >= 0; i--) {
      if (timeline[i].at <= clock) { const { fn } = timeline[i]; timeline.splice(i, 1); fn(); }
    }
    if (timeline.length) busy = true;
    for (const tw of tweens) {
      tw.t += dt;
      const k = Math.min(tw.t / tw.dur, 1);
      tw.step(k);
      if (k >= 1) { tweens.delete(tw); tw.done?.(); } else busy = true;
    }
    for (const b of blocks) {
      if (stepSpring(b.h, dt)) busy = true;
      b.body.scale.y = Math.max(b.h.x, 0.001);
      b.edgeO = damp(b.edgeO, b.edgeOT, 9, dt);
      b.collarO = damp(b.collarO, b.collarOT, 7, dt);
      if (Math.abs(b.edgeO - b.edgeOT) > 0.004 || Math.abs(b.collarO - b.collarOT) > 0.004) busy = true;
      b.edgeMat.opacity = b.edgeO;
      b.collar.material.opacity = b.collarO;
      b.collar.visible = b.collarO > 0.01;
      for (const p of b.pebbles) {
        if (stepSpring(p.y, dt, 120, 0.5)) busy = true;
        p.glow = damp(p.glow, p.glowT, 6, dt);
        p.mesh.position.y = p.y.x;
        p.stem.scale.y = Math.max(p.y.x, 0.001);
        p.stem.material.opacity = Math.min(p.y.x * 2, 0.8);
      }
    }
    if (stepSpring(probeY, dt, 90, 0.45)) busy = true;
    probe.position.y = probeY.x;
    probeStem.scale.y = probeY.x;
    for (const dm of dims) {
      dm.grow = damp(dm.grow, dm.growT, 7, dt);
      dm.op = damp(dm.op, dm.opT, 8, dt);
      if (Math.abs(dm.grow - dm.growT) > 0.003 || Math.abs(dm.op - dm.opT) > 0.003) busy = true;
      dm.obj.scale.x = Math.max(dm.len * dm.grow, 0.0001);
      dm.mat.opacity = dm.op;
      dm.obj.visible = dm.op > 0.01;
    }
    if (stepSpring(citedScale, dt, 120, 0.55)) busy = true;
    citedO = damp(citedO, citedOT, 7, dt);
    haloO = damp(haloO, haloOT, 5, dt);
    if (Math.abs(citedO - citedOT) > 0.003 || Math.abs(haloO - haloOT) > 0.003) busy = true;
    cited.scale.setScalar(citedScale.x);
    cited.material.opacity = citedO;
    cited.visible = citedO > 0.01;
    halo.material.opacity = haloO * (pal.dark ? 0.85 : 0.5);
    halo.visible = haloO > 0.01;
    if (haloPebble) halo.position.set(haloPebble.mesh.position.x, haloPebble.y.x + 0.05, haloPebble.mesh.position.z);

    // Camera: aim (where the story wants it) + the visitor's drag, with inertia.
    view.az = damp(view.az, aim.az, 2.4, dt);
    view.el = damp(view.el, aim.el, 2.4, dt);
    view.distK = damp(view.distK, aim.distK, 2.4, dt);
    if (Math.abs(view.az - aim.az) > 1e-3 || Math.abs(view.el - aim.el) > 1e-3 || Math.abs(view.distK - aim.distK) > 1e-3) busy = true;
    if (!drag) {
      user.az += user.vAz * dt;
      user.el += user.vEl * dt;
      user.vAz *= Math.exp(-3.5 * dt);
      user.vEl *= Math.exp(-3.5 * dt);
      if (Math.abs(user.vAz) > 1e-3 || Math.abs(user.vEl) > 1e-3) busy = true;
    } else busy = true;
    user.el = clamp(user.el, -0.3, 0.55);
    return busy;
  }

  const tmp = new Vector3();
  const look = new Vector3(0, 0.75, 0);

  function placeCamera(az, el, d) {
    camera.position.set(Math.sin(az) * Math.cos(el) * d, look.y + Math.sin(el) * d, Math.cos(az) * Math.cos(el) * d);
    camera.lookAt(look);
  }

  // How far the model sits from the view's centre: none looking straight down (where the plan
  // drawing hands over), all of fitShift at the working angle.
  const shiftAt = (el) => fitShift * (1 - smooth((el - 0.85) / 0.6));

  function render() {
    if (!compiled) return; // the plan drawing stays up until the shaders are ready
    const sway = config.motion.idleDrift && !reduced && perf.level < 3 ? Math.sin(clock * 0.21) * 0.05 : 0;
    const az = view.az + user.az + sway;
    const el = clamp(view.el + user.el, 0.22, PLAN_EL);
    cam.az = az;
    cam.el = el;
    placeCamera(az, el, fitDist * view.distK);
    camera.setViewOffset(size.w, size.h, 0, shiftAt(el), size.w, size.h);
    renderer.render(scene, camera);
    placeLabels();
  }

  function project(x, y, z) {
    tmp.set(x, y, z).project(camera);
    return { x: (tmp.x + 1) * 0.5 * size.w, y: (1 - tmp.y) * 0.5 * size.h, z: tmp.z };
  }

  // A label's words on screen, optionally grown by pad pixels on every side.
  function rectOf(el, x, y, pad = 0) {
    const bx = boxes.get(el);
    return bx && { l: x + bx.l - pad, r: x + bx.r + pad, t: y + bx.t - pad, b: y + bx.b + pad };
  }
  const overlapsTaken = (q) => taken.some((o) => q.l < o.r && q.r > o.l && q.t < o.b && q.b > o.t);

  // Who keeps their place when words collide: the answer, then whatever the reader points at,
  // has selected or has focused, then the named options, then the related decisions, then their
  // scores (the evidence list repeats them), then the rest. Only the last three ever step back.
  const RANK = { cited: 5, pointed: 4, option: 3, related: 2, score: 1, other: 0 };
  function labelRank(el) {
    if (el.classList.contains('cited')) return RANK.cited;
    if (el.classList.contains('hot') || el.getAttribute('aria-pressed') === 'true' || el === document.activeElement) return RANK.pointed;
    return el.classList.contains('rel') ? RANK.related : RANK.other;
  }

  function placeLabels() {
    // Seen from above, a label sits past the block's far edge, where the plan drawing puts it;
    // seen from the side, it sits on top of the block.
    const k = smooth((cam.el - 0.85) / 0.6) * 0.55;
    const bx = -Math.sin(cam.az) * k;
    const bz = -Math.cos(cam.az) * k;
    taken.length = 0;
    const queue = [];
    for (const b of blocks) {
      const el = tagEls.get(b.id);
      if (!el) continue;
      const p = project(b.spot.x + bx, b.h.x + 0.3, b.spot.z + bz);
      el.style.transform = `translate3d(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px, 0) translate(-50%, -100%)`;
      el.style.zIndex = String(Math.round((1 - p.z) * 10000));
      queue.push({ el, x: p.x, y: p.y, z: p.z, rank: labelRank(el), o: 1 });
    }
    for (const dm of dims) {
      if (!dm.id || dm.grow < 0.55) { dm.mark.style.opacity = '0'; continue; }
      const r = 0.42 + dm.len * dm.grow * 0.4; // short of halfway, clear of the decision's own label
      const p = project(dm.dir.x * r, 0.02, dm.dir.y * r);
      dm.mark.style.transform = `translate3d(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px, 0) translate(-50%, -50%)`;
      const o = clamp((dm.grow - 0.55) * 3, 0, 1) * Math.min(dm.op * 1.4, 1);
      queue.push({ el: dm.mark, x: p.x, y: p.y, z: p.z, rank: RANK.score, o });
    }
    for (const om of optionMarks) {
      if (!om.pebble) { om.el.style.opacity = '0'; continue; }
      const pb = om.pebble;
      const p = project(pb.mesh.position.x, pb.y.x + 0.32, pb.mesh.position.z);
      om.el.style.transform = `translate3d(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px, 0) translate(-50%, -100%)`;
      queue.push({ el: om.el, x: p.x, y: p.y, z: p.z, rank: RANK.option, o: clamp(pb.y.x * 3, 0, 1) });
    }
    // Whatever would land on something that ranks higher steps back until there is room; nearer
    // wins a tie. Coming back needs a few pixels to spare, so nothing flickers at the edge while
    // the model turns. Marks still fading in neither claim room nor step back.
    queue.sort((a, b) => b.rank - a.rank || a.z - b.z);
    for (const q of queue) {
      const was = crowded.has(q.el);
      const r = q.o > 0.4 ? rectOf(q.el, q.x, q.y, was ? 6 : 0) : null;
      const hide = Boolean(r) && q.rank <= RANK.related && overlapsTaken(r);
      if (r && !hide) taken.push(was ? rectOf(q.el, q.x, q.y) : r);
      if (hide !== was) {
        q.el.classList.toggle('crowded', hide);
        if (hide) crowded.add(q.el); else crowded.delete(q.el);
      }
      if (q.el.classList.contains('mark')) q.el.style.opacity = String(hide ? 0 : q.o);
    }
    if (!tags.classList.contains('ready')) tags.classList.add('ready');
  }

  // ---- Applying a check --------------------------------------------------------------------
  function itemsById() { return new Map(state.items.map((i) => [i.id, i])); }

  function applyLifts(stagger) {
    const items = itemsById();
    const anyRelated = state.items.some((i) => i.rank >= 0);
    for (const b of blocks) {
      const it = items.get(b.id);
      b.rank = it.rank;
      b.cited = it.cited;
      const go = () => {
        b.h.t = it.lift;
        b.collarOT = it.rank >= 0 ? 0.8 : 0;
      };
      if (stagger && it.rank >= 0) later(it.rank * stagger, go); else go();
      b.edgeOT = edgeTarget(b, anyRelated);
    }
  }

  function edgeTarget(b, anyRelated = state?.items.some((i) => i.rank >= 0)) {
    if (b.id === selectedId || b.cited) return 1;
    if (b.id === hoveredId) return 0.95;
    if (b.rank >= 0) return 0.8;
    return anyRelated ? 0.22 : 0.34;
  }

  function applyLines(stagger) {
    const related = state.items.filter((i) => i.rank >= 0).sort((a, b) => a.rank - b.rank);
    dims.forEach((dm, i) => {
      const it = related[i];
      if (!it) { dm.growT = 0; dm.opT = 0; dm.id = null; return; }
      const spot = layout[it.id];
      dm.id = it.id;
      dm.dir.set(Math.sin(spot.angle), Math.cos(spot.angle));
      dm.len = spot.radius - 0.62 - 0.42;
      dm.obj.position.set(dm.dir.x * 0.42, 0.012, dm.dir.y * 0.42);
      dm.obj.rotation.y = Math.atan2(-dm.dir.y, dm.dir.x);
      dm.mark.textContent = String(it.score);
      const show = () => { dm.growT = 1; dm.opT = it.cited ? 1 : 0.62; };
      if (stagger) later(i * stagger, show); else show();
    });
    recolour();
  }

  function applyCited({ pulseIt = false } = {}) {
    const items = itemsById();
    const conflict = state.tone === 'conflict';
    let used = 0;
    haloPebble = null;
    haloOT = 0;
    for (const om of optionMarks) om.pebble = null;
    for (const b of blocks) {
      const it = items.get(b.id);
      for (const p of b.pebbles) {
        const named = it.hits.includes(p.option);
        p.kind = named ? (conflict && it.cited ? 'conflict' : 'named') : 'none';
        p.y.t = p.kind === 'conflict' ? 0.58 : p.kind === 'named' ? 0.26 : 0;
        p.glowT = p.kind === 'conflict' ? 1 : 0;
        if (named && used < optionMarks.length) {
          const om = optionMarks[used++];
          om.pebble = p;
          om.el.textContent = p.kind === 'conflict' ? `Rejected: ${p.option}` : p.option;
          om.el.classList.toggle('plain', p.kind !== 'conflict');
        }
        if (p.kind === 'conflict' && !haloPebble) { haloPebble = p; haloOT = 1; }
      }
    }
    const target = state.citedId ? blockById.get(state.citedId) : null;
    if (target) {
      cited.position.set(target.spot.x, 0.007, target.spot.z);
      pulse.position.copy(cited.position);
      citedOT = state.tone === 'quiet' ? 0.6 : 1;
      if (target.id !== lastCitedId || pulseIt) citedScale.x = Math.min(citedScale.x, 0.72);
      citedScale.t = 1;
      if (pulseIt && conflict && !reduced) {
        tween(1.1, (k) => { pulse.scale.setScalar(1 + k * 1.6); pulse.material.opacity = (1 - k) * 0.7; pulse.visible = k < 1; });
      }
    } else {
      citedOT = 0;
    }
    lastCitedId = target ? target.id : null;
    for (const b of blocks) b.edgeOT = edgeTarget(b);
    recolour();
  }

  function aimCamera() {
    const focus = selectedId || state?.citedId;
    const base = BASE_AZ;
    if (focus) {
      const a = layout[focus].angle;
      aim.az = base + clamp(wrap(a - base - user.az) * (selectedId ? 0.45 : 0.3), -0.7, 0.7);
    } else {
      aim.az = base;
    }
    aim.distK = 1; // fit() leaves no room to push in
    aim.el = cfg.elevation;
  }

  function snapAll() {
    for (const b of blocks) {
      b.h.x = b.h.t; b.h.v = 0;
      b.edgeO = b.edgeOT; b.collarO = b.collarOT;
      for (const p of b.pebbles) { p.y.x = p.y.t; p.y.v = 0; p.glow = p.glowT; }
    }
    for (const dm of dims) { dm.grow = dm.growT; dm.op = dm.opT; }
    probeY.x = probeY.t; probeY.v = 0;
    citedScale.x = citedScale.t; citedScale.v = 0;
    citedO = citedOT; haloO = haloOT;
    Object.assign(view, aim);
  }

  function clearTimeline() { timeline.length = 0; }

  // The full check: t0 delays it when it follows the intro.
  function sequence(t0 = 0) {
    // Clear the previous answer first.
    for (const b of blocks) {
      if (t0 === 0) b.h.t = LIFT.base;
      b.collarOT = 0;
      b.cited = false;
      b.rank = -1;
      b.edgeOT = edgeTarget(b, false);
      for (const p of b.pebbles) { p.y.t = 0; p.glowT = 0; p.kind = 'none'; }
    }
    for (const dm of dims) { dm.growT = 0; dm.opT = 0; }
    for (const om of optionMarks) om.pebble = null;
    citedOT = 0;
    haloOT = 0;
    lastCitedId = null;
    recolour();
    tags.classList.add('pending'); // labels show ids only until the answer lands
    // The work item drops onto the plan, the scan sweeps out, related decisions rise.
    later(t0 + 0.15, () => { probeY.x = 3.4; probeY.v = 0; probeY.t = 1.15; });
    later(t0 + 0.5, () => tween(0.95, (k) => {
      const e = 1 - (1 - k) ** 3;
      ripple.scale.setScalar(0.3 + e * (R + 1.7));
      ripple.material.opacity = (1 - k) * 0.42;
      ripple.visible = k < 1;
    }));
    later(t0 + 0.78, () => applyLifts(0.07));
    later(t0 + 1.0, () => applyLines(0.07));
    later(t0 + 1.3, () => { applyCited({ pulseIt: true }); tags.classList.remove('pending'); });
    later(t0 + 1.35, () => aimCamera());
  }

  // How far the camera must be, looking down, for the model to match the plan drawing's scale,
  // so the drawing hands over to the model without a jump.
  function planDistK() {
    const svg = host.querySelector('.plan-svg');
    const vb = svg?.viewBox?.baseVal;
    const r = svg?.getBoundingClientRect();
    if (!vb?.width || !r?.width || !r.height) return 1.15;
    const perUnit = Math.min(r.width / vb.width, r.height / vb.height);
    const toGround = size.h / 2 / (perUnit * Math.tan((cfg.fov * Math.PI) / 360));
    return clamp((toGround - look.y / Math.sin(PLAN_EL)) / fitDist, 0.7, 2);
  }

  // The plan drawing becomes the model: same view from above, then the camera tilts down.
  function intro() {
    for (const b of blocks) { b.h.x = 0.012; b.h.t = 0.012; b.h.v = 0; b.edgeO = 0.5; }
    Object.assign(view, { az: 0, el: PLAN_EL, distK: planDistK() });
    Object.assign(aim, view);
    probeY.x = 3.4;
    probeY.t = 3.4;
    later(0.2, () => { aim.az = BASE_AZ; aim.el = cfg.elevation; aim.distK = 1; });
    blocks.forEach((b, i) => later(0.35 + i * 0.045, () => { b.h.t = LIFT.base; }));
    sequence(1.15);
  }

  function update(next, { cinematic = false, intro: withIntro = false } = {}) {
    state = next;
    selectedId = null;
    clearTimeline();
    for (const t of tagEls.values()) t.classList.remove('hot');
    if (reduced) {
      applyLifts(0); applyLines(0); applyCited(); aimCamera(); snapAll();
      probeY.t = 1.15;
      probeY.x = 1.15;
      tags.classList.remove('pending');
      wake();
      return;
    }
    if (withIntro) intro();
    else if (cinematic) sequence();
    else {
      probeY.t = 1.15;
      applyLifts(0); applyLines(0); applyCited(); aimCamera();
      tags.classList.remove('pending');
    }
    wake();
  }

  function select(id) {
    selectedId = id || null;
    for (const b of blocks) b.edgeOT = edgeTarget(b);
    aimCamera();
    if (reduced) snapAll();
    wake();
  }

  // ---- Pointer: hover, click to inspect, drag to turn ----------------------------------------
  const ray = new Raycaster();
  const ndc = new Vector2();

  function pick(clientX, clientY) {
    const r = canvas.getBoundingClientRect();
    ndc.set(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
    scene.updateMatrixWorld();
    ray.setFromCamera(ndc, camera);
    const hit = ray.intersectObjects(pickables, false)[0];
    return hit ? hit.object.userData.id : null;
  }

  function setHover(id) {
    if (id === hoveredId) return;
    if (hoveredId) tagEls.get(hoveredId)?.classList.remove('hot');
    hoveredId = id;
    if (id) tagEls.get(id)?.classList.add('hot');
    for (const b of blocks) b.edgeOT = edgeTarget(b);
    onHint?.(id ? `Inspect ${id}` : 'Drag to turn');
    wake();
  }

  const onTag = (e) => e.target instanceof Element && e.target.closest('.tag');

  function down(e) {
    if (onTag(e) || e.button > 0) return;
    drag = { x: e.clientX, y: e.clientY, lx: e.clientX, ly: e.clientY, t: performance.now(), moved: false, id: e.pointerId };
    user.vAz = 0;
    user.vEl = 0;
    wake();
  }

  function move(e) {
    if (drag && e.pointerId === drag.id) {
      const dx = e.clientX - drag.lx;
      const dy = e.clientY - drag.ly;
      if (!drag.moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 4) {
        drag.moved = true;
        host.setPointerCapture?.(e.pointerId);
      }
      if (drag.moved) {
        const now = performance.now();
        const dtm = Math.max((now - drag.t) / 1000, 1 / 240);
        user.az -= dx * 0.0062;
        user.el += dy * 0.0032;
        user.vAz = (-dx * 0.0062) / dtm;
        user.vEl = (dy * 0.0032) / dtm;
        drag.t = now;
      }
      drag.lx = e.clientX;
      drag.ly = e.clientY;
      wake();
      return;
    }
    if (e.pointerType === 'mouse' || e.pointerType === 'pen') {
      setHover(onTag(e) ? null : pick(e.clientX, e.clientY));
    }
  }

  function up(e) {
    if (!drag || e.pointerId !== drag.id) return;
    const wasDrag = drag.moved;
    drag = null;
    if (wasDrag) { wake(); return; }
    const id = pick(e.clientX, e.clientY);
    if (id) onSelect?.(id);
    else if (selectedId) onSelect?.(null);
  }

  function leave() { setHover(null); onHint?.(null); }
  function cancel() { drag = null; }

  host.addEventListener('pointerdown', down);
  host.addEventListener('pointermove', move);
  host.addEventListener('pointerup', up);
  host.addEventListener('pointercancel', cancel);
  host.addEventListener('pointerleave', leave);

  // ---- Size, visibility, context loss ------------------------------------------------------
  function resize() {
    const r = host.getBoundingClientRect();
    size = { w: Math.max(r.width, 1), h: Math.max(r.height, 1) };
    renderer.setSize(size.w, size.h, false);
    camera.aspect = size.w / size.h;
    fit();
    render();
  }

  // Frame the model in the space between the caption and the legend: measure where the ring, its
  // pebbles and a raised block with its label land on screen, then move the camera until they fit
  // (the margins are in pixels, so a few rounds settle it) and centre them in that space.
  const FIT_POINTS = [];
  for (let i = 0; i < 32; i++) {
    const a = (i / 32) * Math.PI * 2;
    FIT_POINTS.push({ x: Math.cos(a) * (R + 1.25), y: 0.1, z: Math.sin(a) * (R + 1.25), side: 8, top: 8 });
    FIT_POINTS.push({ x: Math.cos(a) * R, y: 2.2, z: Math.sin(a) * R, side: 40, top: 50 });
  }
  function fit() {
    const meta = host.querySelector('.stage-meta');
    const hint = host.querySelector('.stage-hint');
    const top = meta ? meta.offsetTop + meta.offsetHeight + 8 : 60;
    const bottom = size.h - (hint && hint.offsetParent ? size.h - hint.offsetTop + 6 : 40);
    camera.clearViewOffset();
    let d = fitDist;
    for (let round = 0; round < 6; round++) {
      placeCamera(BASE_AZ, cfg.elevation, d);
      camera.updateMatrixWorld();
      let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
      for (const p of FIT_POINTS) {
        const q = project(p.x, p.y, p.z);
        x0 = Math.min(x0, q.x - p.side); x1 = Math.max(x1, q.x + p.side);
        y0 = Math.min(y0, q.y - p.top); y1 = Math.max(y1, q.y + 8);
      }
      const k = Math.min(size.w / (x1 - x0), (bottom - top) / (y1 - y0));
      fitShift = (y0 + y1) / 2 - (top + bottom) / 2;
      if (Math.abs(k - 1) < 0.004) break;
      d = clamp(d / k, 8, 120);
    }
    fitDist = d;
  }
  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(host);

  const io = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting && !document.hidden;
    if (visible) wake();
  });
  io.observe(host);
  const onVisibility = () => { visible = !document.hidden; if (visible) wake(); };
  document.addEventListener('visibilitychange', onVisibility);

  const onContextLost = (e) => { e.preventDefault(); cancelAnimationFrame(raf); raf = 0; onLost?.(); };
  canvas.addEventListener('webglcontextlost', onContextLost);

  paint();
  resize();
  // Shaders compile in parallel where the browser allows it, instead of stalling the first frame.
  const ready = renderer.compileAsync(scene, camera)
    .catch(() => {})
    .then(() => { compiled = true; render(); });

  return {
    ready,
    update,
    select,
    setTheme(palette) { pal = sceneColours(palette); paint(); wake(); },
    setReducedMotion(on) { reduced = on; if (on) { snapAll(); } wake(); },
    nudge(dir) { user.vAz += dir * 1.6; wake(); },
    get quality() { return { level: perf.level, pixelRatio, shadows: key.castShadow }; },
    destroy() {
      disposed = true;
      cancelAnimationFrame(raf);
      resizeObserver.disconnect();
      sizer.disconnect();
      for (const el of crowded) el.classList.remove('crowded'); // the plan drawing shows every label
      io.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
      canvas.removeEventListener('webglcontextlost', onContextLost);
      host.removeEventListener('pointerdown', down);
      host.removeEventListener('pointermove', move);
      host.removeEventListener('pointerup', up);
      host.removeEventListener('pointercancel', cancel);
      host.removeEventListener('pointerleave', leave);
      for (const dm of dims) dm.mark.remove();
      for (const om of optionMarks) om.el.remove();
      scene.traverse((o) => {
        o.geometry?.dispose();
        const mats = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
        for (const m of mats) { m.map?.dispose(); m.dispose(); }
      });
      metals.dark.dispose();
      metals.light.dispose();
      renderer.dispose();
    },
  };
}
