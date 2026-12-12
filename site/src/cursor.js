// Decision Space: the 3D pointer. A small polished orb with a thin orbit ring, drawn by three.js
// in a 200 px canvas that travels with the mouse. It is an extra: main.js starts it only for a
// mouse or pen that can hover, never with reduced motion, and the page works the same without it.
//
// Accuracy comes first. A two-tone dot always marks the exact hotspot; the orb follows on a stiff
// spring and is never more than maxLag px behind, so it feels physical without hiding where a
// click lands. Clicks are never intercepted: every listener here is passive.
//
// Hover states come from the DOM itself: links, buttons, summaries and labels are found with
// closest(); data-cursor="magnetic" | "stage" | "native" and data-cursor-label="..." override.
// Text fields, text areas and selects get the system cursor back.

import {
  WebGLRenderer, Scene, OrthographicCamera, Mesh, SphereGeometry, TorusGeometry, CircleGeometry, RingGeometry,
  MeshMatcapMaterial, MeshBasicMaterial, BufferGeometry, BufferAttribute, InstancedMesh, Object3D, Color,
  SRGBColorSpace, DoubleSide, DynamicDrawUsage,
} from 'three';
import { CURSOR_PERSONALITIES } from './config.js';
import { metalMatcap } from './matcap.js';

const SIZE = 200;
const HALF = SIZE / 2;
const TRAIL = 14;
const SPARKS = 10;
const TARGETS = '[data-cursor], a[href], button, [role="button"], summary, select, input, textarea, [contenteditable=""], [contenteditable="true"], label[for]';
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const damp = (cur, target, lambda, dt) => cur + (target - cur) * (1 - Math.exp(-lambda * dt));

function kindOf(el) {
  if (!el) return 'none';
  if (el.matches(':disabled, [aria-disabled="true"]')) return 'none';
  const explicit = el.getAttribute('data-cursor');
  if (explicit) return explicit;
  if (el.matches('textarea, select, [contenteditable=""], [contenteditable="true"]')) return 'native';
  if (el.matches('input')) {
    const type = (el.getAttribute('type') || 'text').toLowerCase();
    return ['button', 'submit', 'reset', 'checkbox', 'radio', 'range', 'color', 'file', 'image'].includes(type) ? 'button' : 'native';
  }
  if (el.matches('a[href]')) return 'link';
  return 'button';
}

export function startCursor({ personality = 'product', palette, webgl = true }) {
  const P = CURSOR_PERSONALITIES[personality] || CURSOR_PERSONALITIES.product;
  const root = document.documentElement;

  // ---- DOM: a zero-size anchor that moves with the orb --------------------------------
  const box = document.createElement('div');
  box.className = 'cur';
  box.setAttribute('aria-hidden', 'true');
  const label = document.createElement('span');
  label.className = 'cur-label';
  box.append(label);
  document.body.append(box);

  // ---- Renderer: WebGL if possible, a CSS orb if not -------------------------------------
  let gl = null;
  if (webgl) {
    try {
      gl = makeGL();
    } catch {
      gl = null;
    }
  }
  const cssOrb = gl ? null : Object.assign(document.createElement('div'), { className: 'cur-css' });
  const cssRing = gl ? null : Object.assign(document.createElement('div'), { className: 'cur-ring' });
  if (!gl) box.prepend(cssOrb, cssRing);

  function makeGL() {
    const canvas = document.createElement('canvas');
    const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power', premultipliedAlpha: true });
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
    renderer.setSize(SIZE, SIZE, false);
    renderer.setClearColor(0x000000, 0);
    renderer.outputColorSpace = SRGBColorSpace;
    box.prepend(canvas);

    const scene = new Scene();
    const camera = new OrthographicCamera(-HALF, HALF, HALF, -HALF, -400, 400);
    camera.position.z = 100;

    const metals = { dark: metalMatcap(true), light: metalMatcap(false) };
    const metal = () => new MeshMatcapMaterial({ matcap: metals.dark, toneMapped: false });
    const orb = new Mesh(new SphereGeometry(1, 48, 32), metal());
    const ring = new Mesh(new TorusGeometry(1, 0.06, 12, 120), metal());
    const flat = (opts) => new MeshBasicMaterial({ transparent: true, toneMapped: false, depthTest: false, depthWrite: false, ...opts });
    const dotOuter = new Mesh(new CircleGeometry(2.7, 32), flat({}));
    const dotInner = new Mesh(new CircleGeometry(1.35, 24), flat({}));
    dotOuter.renderOrder = 10;
    dotInner.renderOrder = 11;
    const ripple = new Mesh(new RingGeometry(0.88, 1, 72), flat({ opacity: 0, side: DoubleSide }));
    ripple.renderOrder = 5;

    // A tapered ribbon behind the orb, from its last positions. Bounded: no allocation per frame.
    const trailGeo = new BufferGeometry();
    const trailPos = new BufferAttribute(new Float32Array(TRAIL * 2 * 3), 3).setUsage(DynamicDrawUsage);
    const trailCol = new BufferAttribute(new Float32Array(TRAIL * 2 * 4), 4).setUsage(DynamicDrawUsage);
    trailGeo.setAttribute('position', trailPos);
    trailGeo.setAttribute('color', trailCol);
    const index = [];
    for (let i = 0; i < TRAIL - 1; i++) index.push(2 * i, 2 * i + 1, 2 * i + 2, 2 * i + 1, 2 * i + 3, 2 * i + 2);
    trailGeo.setIndex(index);
    const trail = new Mesh(trailGeo, flat({ vertexColors: true }));
    trail.frustumCulled = false;
    trail.renderOrder = 1;

    const sparks = new InstancedMesh(new SphereGeometry(1, 10, 8), flat({}), SPARKS);
    sparks.frustumCulled = false;
    sparks.renderOrder = 6;
    scene.add(trail, ring, orb, ripple, sparks, dotOuter, dotInner);
    renderer.compileAsync(scene, camera).catch(() => {}); // ready before the first move, without a stall
    return { canvas, renderer, scene, camera, metals, orb, ring, dotOuter, dotInner, ripple, trail, trailPos, trailCol, sparks };
  }

  // ---- Colours from the page --------------------------------------------------------------
  // The orb is dark metal on the light theme and light metal on the dark one; over a surface
  // close to its own tone (the dark Check button, say) it switches to the other, to stay visible.
  const ink = new Color();
  const bg = new Color();
  let darkTheme = false;
  let bodyLum = 0.2;
  function setTheme(p) {
    ink.setStyle(p.ink);
    bg.setStyle(p.bg);
    darkTheme = Boolean(p.dark);
    bodyLum = darkTheme ? 0.88 : 0.17;
    if (target) setTarget(target, true);
    if (!gl) return;
    gl.dotOuter.material.color.copy(bg);
    gl.dotInner.material.color.copy(ink);
    gl.ripple.material.color.copy(ink);
    gl.sparks.material.color.copy(ink);
    wake();
  }

  // ---- State -------------------------------------------------------------------------------
  const ptr = { x: -999, y: -999, seen: false };
  const orb = { x: -999, y: -999, vx: 0, vy: 0 };
  const tilt = { x: 0, y: 0, vx: 0, vy: 0 };
  const hist = Array.from({ length: TRAIL }, () => ({ x: 0, y: 0 }));
  const sparks = Array.from({ length: SPARKS }, () => ({ x: 0, y: 0, vx: 0, vy: 0, life: 0 }));
  const dummy = new Object3D();
  let ripple = { x: 0, y: 0, t: 1 };
  let morph = 0;
  let morphT = 0;
  let flip = 0;
  let flipT = 0;
  let hidden = 1;
  let hiddenT = 1;
  let press = 0;
  let pressT = 0;
  let speedSm = 0;
  let target = null;
  let kind = 'none';
  let hint = null;
  let magnet = null;
  let active = false;
  let raf = 0;
  let last = 0;
  setTheme(palette); // after the state above: it wakes the frame loop

  function wake() {
    if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); }
  }

  function activate(on) {
    if (on === active) return;
    active = on;
    root.classList.toggle('cursor-on', on);
    box.classList.toggle('on', on);
    if (!on) { releaseMagnet(); box.style.opacity = '0'; }
  }

  function labelText() {
    if (kind === 'stage') return hint;
    if (kind === 'native' || kind === 'none') return null;
    return target?.getAttribute('data-cursor-label') || null;
  }

  function refreshLabel() {
    const text = labelText();
    if (text) label.textContent = text;
    label.classList.toggle('on', Boolean(text));
  }

  // Lightness (0..1) and alpha of a computed colour. Browsers report rgb() for plain colours, but
  // color(srgb), oklab() or lab() for mixed ones and for colours caught mid-transition.
  function tone(c) {
    const m = c.match(/^([a-z]+)\(([^)]+)\)/);
    if (!m) return null;
    const v = m[2].replace(/^srgb\s+/, '').split(/[\s,/]+/).filter(Boolean);
    const num = (s, scale = 1) => (s.endsWith('%') ? parseFloat(s) / 100 : parseFloat(s) / scale);
    const a = v[3] === undefined ? 1 : num(v[3]);
    const luma = (r, g, b) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
    switch (m[1]) {
      case 'rgb': case 'rgba': return { l: luma(num(v[0], 255), num(v[1], 255), num(v[2], 255)), a };
      case 'color': return m[2].startsWith('srgb') ? { l: luma(num(v[0]), num(v[1]), num(v[2])), a } : null;
      case 'oklab': case 'oklch': return { l: num(v[0]), a };
      case 'lab': case 'lch': return { l: num(v[0], 100), a };
      default: return null;
    }
  }

  // Lightness of the first opaque background at or above el; null for the page itself.
  function surfaceLum(el) {
    for (let n = el; n && n !== document.body; n = n.parentElement) {
      const t = tone(getComputedStyle(n).backgroundColor);
      if (t && t.a >= 0.5) return t.l;
    }
    return null;
  }

  function updateFlip() {
    const lum = target ? surfaceLum(target) : null;
    flipT = lum !== null && Math.abs(lum - bodyLum) < 0.35 ? 1 : 0;
    box.classList.toggle('on-dark', flipT === 1 && bodyLum < 0.5);
    box.classList.toggle('on-light', flipT === 1 && bodyLum >= 0.5);
    wake();
  }
  // Again once hover and press transitions have finished (a pressed chip turns dark, say).
  let flipTimer = 0;
  function updateFlipSoon() { clearTimeout(flipTimer); flipTimer = setTimeout(updateFlip, 240); }

  function setTarget(el, force = false) {
    if (el === target && !force) return;
    releaseMagnet();
    target = el;
    kind = kindOf(el);
    updateFlip();
    updateFlipSoon();
    hiddenT = kind === 'native' ? 1 : 0;
    morphT = ['button', 'link', 'magnetic', 'inspect'].includes(kind) || (kind === 'stage' && hint?.startsWith('Inspect')) ? 1 : 0;
    if (kind === 'magnetic' && P.magnet > 0) magnet = el;
    refreshLabel();
    wake();
  }

  function releaseMagnet() {
    if (magnet) magnet.style.translate = '';
    magnet = null;
  }

  // ---- Input (all passive: nothing is prevented or stopped) --------------------------------
  function onMove(e) {
    if (e.pointerType === 'touch') { activate(false); return; }
    ptr.x = e.clientX;
    ptr.y = e.clientY;
    if (!ptr.seen) {
      ptr.seen = true;
      orb.x = ptr.x;
      orb.y = ptr.y;
      for (const h of hist) { h.x = ptr.x; h.y = ptr.y; }
    }
    activate(true);
    if (kind !== 'native') hiddenT = 0;
    if (magnet) {
      const r = magnet.getBoundingClientRect();
      const dx = ptr.x - (r.left + r.width / 2);
      const dy = ptr.y - (r.top + r.height / 2);
      magnet.style.translate = `${clamp(dx * P.magnet, -P.magnetMax, P.magnetMax).toFixed(2)}px ${clamp(dy * P.magnet, -P.magnetMax, P.magnetMax).toFixed(2)}px`;
    }
    wake();
  }

  function onOver(e) {
    if (e.pointerType === 'touch') return;
    setTarget(e.target instanceof Element ? e.target.closest(TARGETS) : null);
  }

  function onOut(e) {
    if (!e.relatedTarget) { hiddenT = 1; releaseMagnet(); wake(); }
  }

  function onDown(e) {
    if (e.pointerType === 'touch') { activate(false); return; }
    pressT = 1;
    if (P.burst) burst(e.clientX, e.clientY);
    wake();
  }

  function onUp() { pressT = 0; updateFlipSoon(); wake(); }

  function burst(x, y) {
    ripple = { x, y, t: 0 };
    sparks.forEach((s, i) => {
      const a = (i / SPARKS) * Math.PI * 2 + Math.random() * 0.4;
      const v = 150 + Math.random() * 90;
      Object.assign(s, { x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 1 });
    });
  }

  // Scrolling moves content under a still pointer: look again on the next frame.
  let scrollPending = false;
  function onScroll() {
    if (scrollPending || !ptr.seen) return;
    scrollPending = true;
    requestAnimationFrame(() => {
      scrollPending = false;
      const el = document.elementFromPoint(ptr.x, ptr.y);
      setTarget(el ? el.closest(TARGETS) : null);
    });
  }

  function onHint(e) {
    hint = e.detail?.label || null;
    if (kind === 'stage') {
      morphT = hint?.startsWith('Inspect') ? 1 : 0;
      refreshLabel();
      wake();
    }
  }

  function onVisibility() { if (document.hidden) { cancelAnimationFrame(raf); raf = 0; } }
  function onBlur() { hiddenT = 1; wake(); }

  const opts = { passive: true };
  addEventListener('pointermove', onMove, opts);
  addEventListener('pointerover', onOver, opts);
  addEventListener('pointerout', onOut, opts);
  addEventListener('pointerdown', onDown, opts);
  addEventListener('pointerup', onUp, opts);
  addEventListener('scroll', onScroll, { passive: true, capture: true });
  addEventListener('axiom:cursor', onHint);
  addEventListener('blur', onBlur);
  document.addEventListener('visibilitychange', onVisibility);

  // ---- Frame -------------------------------------------------------------------------------
  function frame(now) {
    raf = 0;
    const dt = clamp((now - last) / 1000, 1 / 240, 1 / 30);
    last = now;

    // Follow: a stiff spring toward the pointer, pulled slightly toward a magnetic target.
    let tx = ptr.x;
    let ty = ptr.y;
    if (magnet) {
      const r = magnet.getBoundingClientRect();
      tx += (r.left + r.width / 2 - tx) * 0.3;
      ty += (r.top + r.height / 2 - ty) * 0.3;
    }
    const c = 2 * Math.sqrt(P.stiffness) * P.damping;
    orb.vx += (P.stiffness * (tx - orb.x) - c * orb.vx) * dt;
    orb.vy += (P.stiffness * (ty - orb.y) - c * orb.vy) * dt;
    orb.x += orb.vx * dt;
    orb.y += orb.vy * dt;
    const lagX = orb.x - ptr.x;
    const lagY = orb.y - ptr.y;
    const lag = Math.hypot(lagX, lagY);
    if (lag > P.maxLag) { orb.x = ptr.x + (lagX / lag) * P.maxLag; orb.y = ptr.y + (lagY / lag) * P.maxLag; }
    const speed = Math.hypot(orb.vx, orb.vy);
    speedSm = damp(speedSm, speed, 10, dt);

    morph = damp(morph, morphT, 16, dt);
    flip = damp(flip, flipT, 14, dt);
    hidden = damp(hidden, hiddenT, 18, dt);
    press = damp(press, pressT, 24, dt);

    // The orbit ring leans into the motion, then settles.
    const k = 220;
    const z = 2 * Math.sqrt(k) * 0.45;
    tilt.vx += (k * (clamp(orb.vy * 0.0016, -0.7, 0.7) - tilt.x) - z * tilt.vx) * dt;
    tilt.vy += (k * (clamp(orb.vx * 0.0016, -0.7, 0.7) - tilt.y) - z * tilt.vy) * dt;
    tilt.x += tilt.vx * dt;
    tilt.y += tilt.vy * dt;

    for (let i = TRAIL - 1; i > 0; i--) { hist[i].x = hist[i - 1].x; hist[i].y = hist[i - 1].y; }
    hist[0].x = orb.x;
    hist[0].y = orb.y;
    ripple.t = Math.min(ripple.t + dt / 0.45, 1);
    let sparksAlive = false;
    for (const s of sparks) {
      if (s.life <= 0) continue;
      s.life -= dt / 0.5;
      s.vx *= Math.exp(-5 * dt);
      s.vy *= Math.exp(-5 * dt);
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      if (s.life > 0) sparksAlive = true;
    }

    box.style.transform = `translate3d(${orb.x.toFixed(2)}px, ${orb.y.toFixed(2)}px, 0)`;
    box.style.opacity = active ? (1 - hidden).toFixed(3) : '0';
    label.style.left = `${(P.ring + (P.hoverRing - P.ring) * morph + 9).toFixed(1)}px`;
    if (gl) drawGL(dt);
    else drawCSS();

    const settling = lag > 0.05 || speed > 0.5 || Math.abs(morph - morphT) > 0.004 || Math.abs(flip - flipT) > 0.004 || Math.abs(hidden - hiddenT) > 0.004
      || Math.abs(press - pressT) > 0.004 || Math.abs(tilt.vx) + Math.abs(tilt.vy) > 0.002 || ripple.t < 1 || sparksAlive || speedSm > 1;
    if (settling && !document.hidden) raf = requestAnimationFrame(frame);
  }

  function drawGL() {
    const { orb: mOrb, ring, dotOuter, dotInner, trail, trailPos, trailCol, sparks: mSparks, ripple: mRipple } = gl;
    const lightMetal = darkTheme !== flip > 0.5;
    const metal = lightMetal ? gl.metals.light : gl.metals.dark;
    if (mOrb.material.matcap !== metal) { mOrb.material.matcap = metal; ring.material.matcap = metal; }
    // Orb: squashes along its motion like a drop, shrinks into a hover dot, dips when pressed.
    const stretch = 1 + Math.min(speedSm * 0.0007, 0.34) * (1 - morph);
    const r = P.orb * (1 - 0.55 * morph) * (1 - 0.18 * press);
    mOrb.scale.set(r * stretch, r / Math.sqrt(stretch), r);
    mOrb.rotation.z = -Math.atan2(orb.vy, orb.vx);
    // Ring: a tilted orbit at rest, a flat focus ring over something clickable.
    const rr = (P.ring + (P.hoverRing - P.ring) * morph) * (1 - 0.12 * press);
    ring.scale.setScalar(rr);
    ring.rotation.set((1.2 + tilt.x) * (1 - morph), tilt.y * (1 - morph), 0);
    // The hotspot dot sits exactly on the pointer, wherever the orb is.
    dotOuter.position.set(ptr.x - orb.x, -(ptr.y - orb.y), 0);
    dotInner.position.copy(dotOuter.position);
    // Trail: tapered, fading with speed, relative to the orb.
    const amount = P.trail * clamp((speedSm - 60) / 900, 0, 1);
    trail.visible = amount > 0.01;
    if (trail.visible) {
      const pos = trailPos.array;
      const col = trailCol.array;
      for (let i = 0; i < TRAIL; i++) {
        const a = hist[i];
        const b = hist[Math.min(i + 1, TRAIL - 1)];
        const p = hist[Math.max(i - 1, 0)];
        let nx = -(b.y - p.y);
        let ny = b.x - p.x;
        const len = Math.hypot(nx, ny) || 1;
        nx /= len;
        ny /= len;
        const w = P.orb * 0.8 * (1 - i / TRAIL);
        const x = a.x - orb.x;
        const y = -(a.y - orb.y);
        const pi = i * 6;
        pos[pi] = x + nx * w; pos[pi + 1] = y - ny * w; pos[pi + 2] = -1;
        pos[pi + 3] = x - nx * w; pos[pi + 4] = y + ny * w; pos[pi + 5] = -1;
        const alpha = amount * 0.32 * (1 - i / TRAIL) ** 1.6;
        const ci = i * 8;
        col[ci] = col[ci + 4] = ink.r;
        col[ci + 1] = col[ci + 5] = ink.g;
        col[ci + 2] = col[ci + 6] = ink.b;
        col[ci + 3] = col[ci + 7] = alpha;
      }
      trailPos.needsUpdate = true;
      trailCol.needsUpdate = true;
    }
    // Click: a ring and a few sparks, positioned where the click happened.
    mRipple.visible = ripple.t < 1;
    if (mRipple.visible) {
      mRipple.position.set(ripple.x - orb.x, -(ripple.y - orb.y), 0);
      mRipple.scale.setScalar(P.orb + ripple.t * 26);
      mRipple.material.opacity = (1 - ripple.t) * 0.5;
    }
    let n = 0;
    for (const s of sparks) {
      if (s.life <= 0) continue;
      dummy.position.set(s.x - orb.x, -(s.y - orb.y), 2);
      dummy.scale.setScalar(1.7 * s.life);
      dummy.updateMatrix();
      mSparks.setMatrixAt(n++, dummy.matrix);
    }
    mSparks.count = n;
    mSparks.instanceMatrix.needsUpdate = true;
    mSparks.material.opacity = 0.75;
    gl.renderer.render(gl.scene, gl.camera);
  }

  function drawCSS() {
    const s = (1 - 0.55 * morph) * (1 - 0.18 * press);
    cssOrb.style.transform = `scale(${s.toFixed(3)})`;
    cssRing.style.opacity = String(morph);
    cssRing.style.scale = String(0.6 + 0.4 * morph);
  }

  return {
    setTheme,
    destroy() {
      cancelAnimationFrame(raf);
      clearTimeout(flipTimer);
      removeEventListener('pointermove', onMove, opts);
      removeEventListener('pointerover', onOver, opts);
      removeEventListener('pointerout', onOut, opts);
      removeEventListener('pointerdown', onDown, opts);
      removeEventListener('pointerup', onUp, opts);
      removeEventListener('scroll', onScroll, { capture: true });
      removeEventListener('axiom:cursor', onHint);
      removeEventListener('blur', onBlur);
      document.removeEventListener('visibilitychange', onVisibility);
      activate(false);
      if (gl) {
        gl.scene.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); });
        gl.metals.dark.dispose();
        gl.metals.light.dispose();
        gl.renderer.dispose();
      }
      box.remove();
    },
  };
}
