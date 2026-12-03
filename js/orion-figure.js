// orion-figure.js: Orion's one figure. The concept model sketches itself in marker, wipes to the 3D render,
// then comes apart along its axis as you scroll, with a numbered label on every part.
// (The sketch-to-3d engine in js/sketch/, on the vendored three.js r180.)
//
// - Loads only near the viewport, on screens 760 px and wider, without reduced motion. Everywhere else the
//   static exploded render with its numbers, and the numbered list, stay (tools/render-orion-sketch.py makes
//   the render with this code, so the two match).
// - 1024 px and up: the figure sticks beside the schematics; the parts come apart over a fixed stretch of
//   scroll (about half a screen), not over the column's height, so switching sheets never moves them.
//   760 to 1023 px: the figure sits above the schematics and a slider takes it apart.
// - A label, or a click on the part itself, puts the part's note in the side column. Escape closes it and
//   puts focus back. Drag, or the arrow keys on the drawing, turn it in 3D. Keyboard focus takes it apart.
// - Draws only when something changed, and never while off screen.
import { buildOrion, setExplode } from './orion-model.js';

// paper and ink from the palette (style.css): navy ink, a steel-grey shade, on the light paper sheet
export const PALETTE = { ground: '#F0F0F0', shade: '#C9D3DD', ink: '#1B3A57' };
// the view: the rocket lies across the frame, leaning up to the right, with the airframe cut away over the
// gimbal and the avionics bay so the planned parts show. TALL is the phone still: nearly upright.
const CUT = { angle: -1.57, half: 1.2, windows: [[-1, 128], [482, 648]] };
export const MODEL = { lean: -1.05, face: 0.663, cutaway: CUT };
export const MODEL_TALL = { lean: -0.3, face: 0.663, cutaway: CUT };
export const STAGE = { pal: 'orion', studio: PALETTE.ground, fit: 0.78, az: 38, el: 22, turn: 0 };

export async function registerPalette() {
  const { PALETTES } = await import('./sketch/stage.js');
  PALETTES.orion = PALETTE;
}

const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const smooth = (x) => { const k = clamp(x, 0, 1); return k * k * (3 - 2 * k); };

// The explode and its framing, shared with the stills harness (tools/harness/orion-sketch-still.html).
// apply(e) moves the parts and returns the camera's zoom and lift for that amount, so the parts slide apart
// inside the frame, sitting on the floor. anchors(w, h) projects every part's centre to CSS pixels.
export function explodeRig(THREE, st) {
  const h = st.holder, base = h.position.clone(), box = new THREE.Box3(), sph = new THREE.Sphere();
  const meshes = [];
  h.traverse((m) => { if (m.isMesh && m.userData.id) meshes.push(m); });
  const measure = (e) => {
    setExplode(h, e); h.position.copy(base); h.updateMatrixWorld(true);
    box.setFromObject(h);
    return { c: box.getCenter(new THREE.Vector3()), min: box.min.y, r: box.getBoundingSphere(sph).radius };
  };
  const a = measure(0), b = measure(1);
  const shift = new THREE.Vector3(a.c.x - b.c.x, a.min - b.min, a.c.z - b.c.z);
  const zoom1 = b.r / a.r, lift1 = b.c.y + shift.y - a.c.y;
  measure(0);
  const v = new THREE.Vector3(), cam = new THREE.Vector3();
  return {
    meshes,
    apply(e) {
      setExplode(h, e);
      h.position.copy(base).addScaledVector(shift, e);
      h.updateMatrixWorld(true);
      return { zoom: 1 + (zoom1 - 1) * e, lift: lift1 * e };
    },
    // call after the frame is drawn, so the camera is posed
    anchors(w, hgt) {
      const out = {};
      const c = st.camera, k = hgt / 2 / Math.tan((c.fov * Math.PI) / 360);
      c.getWorldPosition(cam);
      for (const m of meshes) {
        v.copy(m.userData.mid);
        m.localToWorld(v);
        const d = v.distanceTo(cam);
        const s = m.getWorldScale(new THREE.Vector3()).x;
        v.project(c);
        out[m.userData.id] = { x: ((v.x + 1) / 2) * w, y: ((1 - v.y) / 2) * hgt, r: Math.min(60, (m.userData.rad * s * k) / d) };
      }
      return out;
    },
  };
}

// Where the part labels go, shared with the stills (their numbers): two lanes parallel to the rocket, one
// either side, parts alternating; along each lane the labels keep their parts' order and step apart until
// they clear each other. A: anchors (px), order: part ids nose first, size(id) -> [w, h], SW x SH: the frame.
// Returns [{ id, x, y, w, h, ax, ay }], x and y the label's top left.
export function layoutLabels(A, order, size, SW, SH, { gap = 26, pad = 6 } = {}) {
  let ux = A.nose.x - A.motor.x, uy = A.nose.y - A.motor.y;
  const ul = Math.hypot(ux, uy) || 1; ux /= ul; uy /= ul;
  let nx = uy, ny = -ux;                      // perpendicular, pointing up the screen (or right if upright)
  if (ny > 0.05 || (Math.abs(ny) <= 0.05 && nx < 0)) { nx = -nx; ny = -ny; }
  const L = order.map((id, k) => {
    const a = A[id], [w, h] = size(id);
    const side = k % 2 === 0 ? 1 : -1;
    const d = Math.min(a.r, 40) + gap + Math.abs(nx) * w / 2 + Math.abs(ny) * h / 2;
    const cx = a.x + nx * side * d, cy = a.y + ny * side * d;
    return { id, w, h, side, ax: a.x, ay: a.y, cx, cy, t: cx * ux + cy * uy };
  });
  for (const side of [1, -1]) {
    const lane = L.filter((p) => p.side === side).sort((p, q) => p.t - q.t);
    const hit = (p, q) => Math.abs(p.cx - q.cx) < (p.w + q.w) / 2 + pad && Math.abs(p.cy - q.cy) < (p.h + q.h) / 2 + pad - 1;
    for (let i = 1; i < lane.length; i++) {
      for (let g = 0; g < 160 && lane.slice(0, i).some((q) => hit(lane[i], q)); g++) { lane[i].cx += ux * 3; lane[i].cy += uy * 3; }
    }
    // pull the lane back toward the middle if it now runs long at one end
    const drift = lane.reduce((s2, p) => s2 + (p.cx * ux + p.cy * uy) - (p.ax * ux + p.ay * uy), 0) / Math.max(1, lane.length);
    for (const p of lane) { p.cx -= ux * drift * 0.5; p.cy -= uy * drift * 0.5; }
  }
  return L.map((p) => ({ id: p.id, w: p.w, h: p.h, ax: p.ax, ay: p.ay,
    x: clamp(p.cx - p.w / 2, pad, SW - p.w - pad), y: clamp(p.cy - p.h / 2, pad, SH - p.h - pad) }));
}

export async function initOrionFigure(root) {
  const mqLive = matchMedia('(min-width: 760px) and (prefers-reduced-motion: no-preference)');
  const mqPin = matchMedia('(min-width: 1024px) and (prefers-reduced-motion: no-preference)');
  if (!mqLive.matches) return null;

  const fig = root.querySelector('[data-orion-fig]');
  const stage = fig.querySelector('[data-or-stage]');
  const labelsEl = fig.querySelector('[data-ox-labels]');
  const hint = fig.querySelector('[data-or-hint]');
  const range = fig.querySelector('[data-ox-range]');
  const replay = fig.querySelector('[data-or-replay]');
  const slot = root.querySelector('[data-ox-slot]');
  const card = slot.querySelector('[data-ox-card]');
  const idle = slot.querySelector('[data-ox-idle]');

  await registerPalette();
  const [THREE, { createStage }, data] = await Promise.all([
    import('three'),
    import('./sketch/stage.js'),
    fetch(fig.dataset.mesh).then((r) => { if (!r.ok) throw new Error(`mesh ${r.status}`); return r.json(); }),
  ]);
  if (!mqLive.matches) return null;

  const canvas = document.createElement('canvas');
  canvas.className = 'or-canvas';
  canvas.tabIndex = 0;
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', stage.dataset.label);
  stage.insertBefore(canvas, labelsEl);
  const cw = () => Math.max(1, stage.clientWidth), ch = () => Math.max(1, stage.clientHeight);
  let st;
  try {
    st = await createStage({ canvas, object: (T) => buildOrion(T, data, MODEL), width: cw(), height: ch(), pixelRatio: Math.min(devicePixelRatio || 1, 2), opts: STAGE });
  } catch (err) {
    canvas.remove();
    console.warn('orion figure: no WebGL, keeping the still', err);
    return null;
  }
  const rig = explodeRig(THREE, st);
  const D = st.duration;

  // the parts, top of the rocket first, from the list in the markup
  const info = new Map([...root.querySelectorAll('[data-ox-parts] .ox-part')].map((li) => [li.dataset.part, {
    no: li.querySelector('.ox-no').textContent,
    name: li.querySelector('.ox-name').textContent,
    planned: li.hasAttribute('data-planned'),
    blurb: li.querySelector('.ox-blurb').textContent,
    labelHtml: li.querySelector('.ox-label').innerHTML,
  }]));
  const order = [...info.keys()];
  const byId = new Map(rig.meshes.map((m) => [m.userData.id, m]));

  const S = { t: 0, started: false, e: 0, target: mqPin.matches ? 0 : 1, spin: 0, tilt: 0, hover: null, open: null, kbd: false, visible: false, drag: null };
  let dirty = true, raf = 0, last = 0, gone = false, opener = null;
  const introDone = () => S.t >= D;

  /* ---------- labels ---------- */
  const buttons = order.map((id) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'ox-label ox-btn';
    b.dataset.part = id;
    b.innerHTML = `<i class="ox-line" aria-hidden="true"></i>${info.get(id).labelHtml}`;
    b.setAttribute('aria-expanded', 'false');
    b.setAttribute('aria-controls', 'ox-card');
    b.addEventListener('click', () => (S.open === id ? closeCard() : openCard(id, b)));
    for (const [ev, v] of [['pointerenter', id], ['focus', id], ['pointerleave', null], ['blur', null]]) b.addEventListener(ev, () => setHover(v));
    labelsEl.append(b);
    return b;
  });
  const btn = (id) => buttons[order.indexOf(id)];

  function setHover(id) {
    if (S.hover === id) return;
    S.hover = id;
    dirty = true; wake();
  }
  function tint() {
    for (const m of rig.meshes) {
      const on = introDone() && (m.userData.id === S.hover || m.userData.id === S.open);
      m.material.emissive.setHex(on ? 0x4A6E8D : 0x000000);
      m.material.emissiveIntensity = on ? 0.55 : 1;
    }
  }

  /* ---------- the note, in the side column ---------- */
  function openCard(id, from) {
    const p = info.get(id);
    S.open = id;
    card.querySelector('[data-ox-card-no]').textContent = p.no;
    const tag = card.querySelector('[data-ox-card-tag]');
    tag.textContent = p.planned ? 'planned' : 'in CAD';
    tag.className = p.planned ? 'is-planned' : '';
    card.querySelector('[data-ox-card-name]').textContent = p.name;
    card.querySelector('[data-ox-card-text]').textContent = p.blurb;
    card.hidden = false; idle.hidden = true;
    slot.classList.add('is-open');
    buttons.forEach((b) => b.setAttribute('aria-expanded', String(b.dataset.part === id)));
    opener = from || null;
    finishIntro();
    // stacked layout: the note sits under the figure, so bring it into view
    if (!mqPin.matches) {
      const r = slot.getBoundingClientRect();
      if (r.bottom > innerHeight || r.top < 0) slot.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
    dirty = true; wake();
  }
  function closeCard() {
    if (S.open === null) return;
    card.hidden = true; idle.hidden = false;
    slot.classList.remove('is-open');
    buttons.forEach((b) => b.setAttribute('aria-expanded', 'false'));
    S.open = null;
    opener = null;
    dirty = true; wake();
  }
  card.querySelector('[data-ox-close]').addEventListener('click', () => { const o = opener; closeCard(); (o || canvas).focus(); });
  root.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && S.open !== null) { const o = opener; closeCard(); (o || canvas).focus(); e.preventDefault(); }
  });

  /* ---------- labels: either side of the rocket, pushed apart, with a leader to each part ---------- */
  function placeLabels(A) {
    const show = clamp((S.e - 0.15) / 0.35, 0, 1);
    const on = show > 0.02 || S.open !== null || S.kbd;
    labelsEl.style.opacity = String(Math.max(show, S.open !== null || S.kbd ? 1 : 0));
    labelsEl.classList.toggle('is-off', !on);
    if (!on) return;
    const L = layoutLabels(A, order, (id) => { const b = btn(id); return [b.offsetWidth || 120, b.offsetHeight || 30]; }, stage.clientWidth, stage.clientHeight);
    for (const p of L) {
      const { x, y } = p, b = btn(p.id);
      const lx = clamp(p.ax, x + 8, x + p.w - 8), ly = clamp(p.ay, y, y + p.h);
      const len = Math.hypot(p.ax - lx, p.ay - ly), ang = Math.atan2(p.ay - ly, p.ax - lx);
      b.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
      b.style.setProperty('--lx', `${(lx - x).toFixed(1)}px`);
      b.style.setProperty('--ly', `${(ly - y).toFixed(1)}px`);
      b.style.setProperty('--len', `${Math.max(0, len - 3).toFixed(1)}px`);
      b.style.setProperty('--ang', `${ang.toFixed(3)}rad`);
      b.classList.toggle('is-hot', S.hover === p.id || S.open === p.id);
    }
  }

  function draw() {
    tint();
    const view = rig.apply(introDone() ? S.e : 0);
    st.frame(S.t, { spin: S.spin, tilt: S.tilt, ...view });
    if (introDone()) placeLabels(rig.anchors(stage.clientWidth, stage.clientHeight));
    else labelsEl.classList.add('is-off');
  }

  /* ---------- loop ---------- */
  function scrollTarget() {
    // from just before the figure starts to stick, over about half a screen of scroll
    const top = parseFloat(getComputedStyle(fig).top) || 0;
    const past = top - root.getBoundingClientRect().top;
    return smooth((past + innerHeight * 0.12) / (innerHeight * 0.5));
  }
  function finishIntro() { if (!introDone()) { S.t = D; S.started = true; dirty = true; } }
  function tick(now) {
    const dt = Math.min(0.05, (now - (last || now)) / 1000);
    last = now;
    if (mqPin.matches) S.target = S.kbd ? 1 : scrollTarget();
    if (S.started && !introDone()) { S.t = Math.min(D, S.t + dt * (mqPin.matches && S.target > 0.05 ? 2.5 : 1)); dirty = true; }
    if (introDone()) {
      const d = S.target - S.e;
      if (Math.abs(d) > 0.0005) { S.e += d * Math.min(1, dt * 8); dirty = true; } else if (S.e !== S.target) { S.e = S.target; dirty = true; }
    }
    if (dirty && S.visible) { draw(); dirty = false; }
    const busy = S.started && !introDone();
    raf = !gone && S.visible && document.visibilityState === 'visible' && (busy || dirty || Math.abs(S.target - S.e) > 0.0005) ? requestAnimationFrame(tick) : 0;
  }
  const wake = () => { if (!raf && !gone && S.visible && document.visibilityState === 'visible') { last = 0; raf = requestAnimationFrame(tick); } };

  /* ---------- input ---------- */
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  const pick = (e) => {
    if (!introDone()) return null;
    const b = canvas.getBoundingClientRect();
    ndc.set(((e.clientX - b.left) / b.width) * 2 - 1, -((e.clientY - b.top) / b.height) * 2 + 1);
    ray.setFromCamera(ndc, st.camera);
    return ray.intersectObjects(rig.meshes, false)[0]?.object.userData.id ?? null;
  };
  canvas.addEventListener('pointerdown', (e) => { S.drag = { x: e.clientX, y: e.clientY, moved: 0 }; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', (e) => {
    if (S.drag) {
      const dx = e.clientX - S.drag.x, dy = e.clientY - S.drag.y;
      S.drag.x = e.clientX; S.drag.y = e.clientY; S.drag.moved += Math.abs(dx) + Math.abs(dy);
      if (S.drag.moved < 5) return;   // a click, so far
      finishIntro();
      S.spin -= (dx / cw()) * 200;
      S.tilt = clamp(S.tilt + dy * 0.25, -16, 40);
      canvas.style.cursor = 'grabbing';
      dirty = true; wake();
    } else if (e.pointerType === 'mouse') {
      const id = pick(e);
      canvas.style.cursor = id ? 'pointer' : 'grab';
      setHover(id);
    }
  });
  canvas.addEventListener('pointerup', (e) => {
    if (!S.drag) return;
    const click = S.drag.moved < 5;
    S.drag = null;
    canvas.style.cursor = '';
    if (!click) return;
    const id = pick(e);
    if (id) openCard(id, btn(id)); else closeCard();
  });
  canvas.addEventListener('pointercancel', () => { S.drag = null; });
  canvas.addEventListener('pointerleave', () => { if (!S.drag) setHover(null); });
  canvas.addEventListener('keydown', (e) => {
    const k = e.key;
    if (k === 'ArrowLeft' || k === 'ArrowRight') S.spin += k === 'ArrowLeft' ? 12 : -12;
    else if (k === 'ArrowUp' || k === 'ArrowDown') S.tilt = clamp(S.tilt + (k === 'ArrowUp' ? 8 : -8), -16, 40);
    else return;
    e.preventDefault(); finishIntro(); dirty = true; wake();
  });
  // keyboard users get the parts apart and the labels reachable as soon as focus enters the figure
  stage.addEventListener('focusin', (e) => {
    if (S.kbd || !e.target.matches(':focus-visible')) return;
    S.kbd = true; finishIntro();
    if (!mqPin.matches) S.target = 1;
    labelsEl.classList.remove('is-off'); dirty = true; wake();
  });
  stage.addEventListener('focusout', (e) => { if (!stage.contains(e.relatedTarget)) { S.kbd = false; dirty = true; wake(); } });
  range.addEventListener('input', () => { S.target = Number(range.value) / 100; wake(); });
  replay.addEventListener('click', () => {
    closeCard();
    Object.assign(S, { t: 0, started: true, e: 0, spin: 0, tilt: 0, hover: null });
    rig.apply(0);
    dirty = true; wake();
  });

  function mode() {
    const pin = mqPin.matches;
    root.classList.toggle('is-pinned', pin);
    hint.textContent = pin ? 'Scroll to take it apart · drag to turn · pick a part' : 'Slide to take it apart · drag to turn · pick a part';
    range.closest('label').hidden = pin;
    if (!pin) S.target = Number(range.value) / 100;
    dirty = true; wake();
  }
  function teardown() {
    gone = true;
    cancelAnimationFrame(raf);
    closeCard();
    root.classList.remove('is-live', 'is-pinned');
    slot.hidden = true; replay.hidden = true;
    labelsEl.textContent = '';
    st.renderer.dispose();
    canvas.remove();
  }

  new IntersectionObserver((es) => { S.visible = es[es.length - 1].isIntersecting; if (S.visible) { dirty = true; wake(); } }).observe(stage);
  new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting) && !S.started) { S.started = true; wake(); } }, { threshold: 0.4 }).observe(stage);
  document.addEventListener('visibilitychange', wake);
  addEventListener('scroll', wake, { passive: true });
  new ResizeObserver(() => { st.resize(cw(), ch()); dirty = true; wake(); }).observe(stage);
  mqPin.addEventListener('change', mode);
  // reduced motion switched on, or narrowed to a phone: back to the still and the list
  mqLive.addEventListener('change', () => { if (!mqLive.matches && !gone) teardown(); });

  root.classList.add('is-live');
  slot.hidden = false;
  replay.hidden = false;
  mode();
  root.figure = {
    state: () => ({ intro: +(S.t / D).toFixed(2), explode: +S.e.toFixed(3), target: +S.target.toFixed(3), open: S.open, hover: S.hover, spin: +S.spin.toFixed(1), tilt: +S.tilt.toFixed(1), W: cw(), H: ch() }),
    finish: () => { finishIntro(); wake(); },
  };
  return root.figure;
}
