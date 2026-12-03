// orion-explode.js: Orion's exploded view. The concept model (assets/mesh/orion-concept.json) drawn live by
// the opening's renderer (js/orion-core.js) as a dithered print, in navy ink on the paper sheet. No WebGL.
//
// - Desktop (1024 px and up, motion allowed): the stage is sticky inside a tall track; scrolling through the
//   track moves the parts apart along the axis. Tablets (760 to 1023 px): a slider does the same.
// - Every part has a numbered label button; a label, or a click on the part itself, opens a short note.
//   Escape closes it and puts focus back. Drag, or arrow keys on the canvas, turn the model.
// - Phones, reduced motion and no JavaScript keep the static stills and the numbered list in the markup.
// - Draws only when something changed, and never while off screen.
import { prepareMesh, createOrion, extent } from './orion-core.js';

const POSE = { yaw: 0.6, pitch: 0.28, tilt: -1.47 };   // matches the stills (tools/render-orion-frame.mjs, paper)
const LIGHT = [-0.55, -0.8, 0.45];
const INK = '#1B3A57', PAPER = '#F0F0F0';
const PX = 2;                                          // CSS px per canvas pixel: the print's dot size

export async function initOrionExplode(root) {
  const mqLive = matchMedia('(min-width: 760px) and (prefers-reduced-motion: no-preference)');
  const mqPin = matchMedia('(min-width: 1024px) and (prefers-reduced-motion: no-preference)');
  if (!mqLive.matches) return null;

  const stage = root.querySelector('[data-ox-stage]');
  const track = root.querySelector('[data-ox-track]');
  const canvas = root.querySelector('[data-ox-canvas]');
  const labelsEl = root.querySelector('[data-ox-labels]');
  const card = root.querySelector('[data-ox-card]');
  const hud = root.querySelector('[data-ox-hud]');
  const range = root.querySelector('[data-ox-range]');
  const hint = root.querySelector('[data-ox-hint]');
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const json = await (await fetch(root.dataset.mesh)).json();
  const parts = prepareMesh(json, { spin: false });
  const full = extent(parts, 1);

  // the list in the markup, top of the rocket first: number, name, tag and note for each part
  const info = new Map([...root.querySelectorAll('[data-ox-parts] .ox-part')].map((li) => [li.dataset.part, {
    no: li.querySelector('.ox-no').textContent,
    name: li.querySelector('.ox-name').textContent,
    planned: li.hasAttribute('data-planned'),
    blurb: li.querySelector('.ox-blurb').textContent,
    labelHtml: li.querySelector('.ox-label').innerHTML,
  }]));

  const S = {
    yaw: POSE.yaw, pitch: POSE.pitch, explode: mqPin.matches ? 0 : 1, target: mqPin.matches ? 0 : 1,
    hover: -1, open: -1, drag: null, visible: false,
  };
  let r = null, img = null, W = 0, H = 0, dirty = true, raf = 0, opener = null, lastAnchors = null;

  /* ---------- labels: one button per part, in list order ---------- */
  const order = [...info.keys()];
  const idx = new Map(parts.map((p, i) => [p.id, i]));
  const buttons = order.map((id) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'ox-label ox-btn';
    b.dataset.part = id;
    b.innerHTML = `<i class="ox-line" aria-hidden="true"></i>${info.get(id).labelHtml}`;
    b.setAttribute('aria-expanded', 'false');
    b.setAttribute('aria-controls', 'ox-card');
    b.addEventListener('click', () => (S.open === idx.get(id) ? closeCard() : openCard(idx.get(id), b)));
    b.addEventListener('pointerenter', () => { S.hover = idx.get(id); dirty = true; wake(); });
    b.addEventListener('pointerleave', () => { S.hover = -1; dirty = true; wake(); });
    b.addEventListener('focus', () => { S.hover = idx.get(id); dirty = true; wake(); });
    b.addEventListener('blur', () => { S.hover = -1; dirty = true; wake(); });
    labelsEl.append(b);
    return b;
  });
  const btnFor = (pi) => buttons[order.indexOf(parts[pi].id)];

  /* ---------- the note ---------- */
  function openCard(pi, from) {
    const p = info.get(parts[pi].id);
    S.open = pi;
    card.querySelector('[data-ox-card-no]').textContent = p.no;
    card.querySelector('[data-ox-card-tag]').textContent = p.planned ? 'planned' : 'in CAD';
    card.querySelector('[data-ox-card-tag]').className = p.planned ? 'is-planned' : '';
    card.querySelector('[data-ox-card-name]').textContent = p.name;
    card.querySelector('[data-ox-card-text]').textContent = p.blurb;
    // keep the note clear of the part: it sits on the other side of the stage
    const a = lastAnchors?.[pi];
    card.classList.toggle('is-right', !!a && a.x < W / 2);
    card.hidden = false;
    buttons.forEach((b) => b.setAttribute('aria-expanded', String(b === btnFor(pi))));
    opener = from || null;
    dirty = true; wake();
  }
  function closeCard() {
    if (S.open < 0) return;
    card.hidden = true;
    buttons.forEach((b) => b.setAttribute('aria-expanded', 'false'));
    S.open = -1;
    if (opener && document.activeElement && card.contains(document.activeElement)) opener.focus();
    opener = null;
    dirty = true; wake();
  }
  card.querySelector('[data-ox-close]').addEventListener('click', () => { const o = opener; closeCard(); (o || canvas).focus(); });
  root.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && S.open >= 0) { const o = opener; closeCard(); (o || canvas).focus(); e.preventDefault(); }
  });

  /* ---------- size and layout ---------- */
  function resize() {
    const rect = stage.getBoundingClientRect();
    W = Math.max(60, Math.round(rect.width / PX)); H = Math.max(60, Math.round(rect.height / PX));
    canvas.width = W; canvas.height = H;
    r = createOrion(parts, W, H);
    img = ctx.createImageData(W, H);
    dirty = true;
  }
  // one scale for every explode amount, so the parts slide apart instead of the view zooming
  const layout = () => ({ cx: W * 0.5, cy: H * 0.46, ppm: Math.min((W * 0.94) / (0.99 * full.span + 40), (H * 0.42) / 120) });

  function placeLabels(anchors) {
    const show = Math.max(0, Math.min(1, (S.explode - 0.2) / 0.35));
    labelsEl.style.opacity = String(Math.max(show, S.open >= 0 ? 1 : 0));
    labelsEl.classList.toggle('is-off', show < 0.02 && S.open < 0);
    const SW = stage.clientWidth, SH = stage.clientHeight;
    // four rows: near above, near below, far above, far below; each row pushes its labels apart sideways
    const rows = [[], [], [], []];
    order.forEach((id, k) => {
      const pi = idx.get(id), a = anchors[pi], b = buttons[k];
      const w = b.offsetWidth || 120, h = b.offsetHeight || 28;
      const row = k % 4, up = row % 2 === 0, far = row >= 2;
      const gap = a.r * PX + 26 + (far ? h + 12 : 0);
      rows[row].push({ b, w, h, up, ax: a.x * PX, ay: a.y * PX, x: a.x * PX - w / 2, y: up ? a.y * PX - gap - h : a.y * PX + gap, pi });
    });
    for (const row of rows) {
      row.sort((p, q) => p.x - q.x);
      for (let k = 1; k < row.length; k++) row[k].x = Math.max(row[k].x, row[k - 1].x + row[k - 1].w + 8);
      for (let k = row.length - 1; k >= 0; k--) {
        row[k].x = Math.min(row[k].x, (k + 1 < row.length ? row[k + 1].x - 8 : SW - 6) - row[k].w);
        row[k].x = Math.max(6, row[k].x);
      }
    }
    // labels from different rows can still meet (off-axis parts sit higher or lower): move the later one
    // further from the rocket until it is clear
    const all = rows.flat();
    for (let pass = 0; pass < 4; pass++) {
      for (let i = 0; i < all.length; i++) for (let j = 0; j < i; j++) {
        const p = all[i], q = all[j];
        if (p.x < q.x + q.w + 4 && q.x < p.x + p.w + 4 && p.y < q.y + q.h + 4 && q.y < p.y + p.h + 4) {
          p.y = p.up ? Math.min(p.y, q.y - p.h - 6) : Math.max(p.y, q.y + q.h + 6);
        }
      }
    }
    {
      for (const p of all) {
        p.y = Math.max(6, Math.min(SH - p.h - 6, p.y));
        // leader from the label's near edge to the part
        const lx = Math.max(p.x + 10, Math.min(p.x + p.w - 10, p.ax)), ly = p.up ? p.y + p.h : p.y;
        const len = Math.hypot(p.ax - lx, p.ay - ly), ang = Math.atan2(p.ay - ly, p.ax - lx);
        p.b.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px)`;
        p.b.style.setProperty('--lx', `${(lx - p.x).toFixed(1)}px`);
        p.b.style.setProperty('--ly', `${(ly - p.y).toFixed(1)}px`);
        p.b.style.setProperty('--len', `${Math.max(0, len - 3).toFixed(1)}px`);
        p.b.style.setProperty('--ang', `${ang.toFixed(3)}rad`);
        p.b.classList.toggle('is-hot', S.hover === p.pi || S.open === p.pi);
      }
    }
  }

  function draw() {
    const { cx, cy, ppm } = layout();
    const out = r.render({ yaw: S.yaw, pitch: S.pitch, tilt: POSE.tilt, explode: S.explode, light: LIGHT, mode: 'pixels', scan: 1,
      hover: S.hover >= 0 ? S.hover : S.open, centerX: cx, centerY: cy, pxPerMm: ppm, ink: INK, body: PAPER, dark: false, inkFloor: 0.2 });
    img.data.set(out.rgba);
    ctx.putImageData(img, 0, 0);
    lastAnchors = out.anchors;
    placeLabels(out.anchors);
  }

  /* ---------- loop ---------- */
  let last = 0;
  function scrollTarget() {
    const rect = track.getBoundingClientRect();
    const p = Math.max(0, Math.min(1, -rect.top / Math.max(1, rect.height - stage.offsetHeight)));
    const k = Math.max(0, Math.min(1, (p - 0.06) / 0.6));
    hud.style.setProperty('--p', p.toFixed(3));
    return k * k * (3 - 2 * k);
  }
  function tick(t) {
    const dt = Math.min(0.05, (t - (last || t)) / 1000);
    last = t;
    if (mqPin.matches) S.target = scrollTarget();
    const d = S.target - S.explode;
    if (Math.abs(d) > 0.0005) { S.explode += d * Math.min(1, dt * 9); dirty = true; }
    if (dirty && S.visible) { draw(); dirty = false; }
    raf = S.visible && document.visibilityState === 'visible' ? requestAnimationFrame(tick) : 0;
  }
  const wake = () => { if (!raf && S.visible && document.visibilityState === 'visible') { last = 0; raf = requestAnimationFrame(tick); } };

  /* ---------- input ---------- */
  const toCanvas = (e) => { const b = canvas.getBoundingClientRect(); return [(e.clientX - b.left) / PX, (e.clientY - b.top) / PX]; };
  canvas.addEventListener('pointerdown', (e) => {
    S.drag = { x: e.clientX, y: e.clientY, moved: 0 };
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (S.drag) {
      const dx = e.clientX - S.drag.x, dy = e.clientY - S.drag.y;
      S.drag.x = e.clientX; S.drag.y = e.clientY; S.drag.moved += Math.abs(dx) + Math.abs(dy);
      // the rocket lies across the stage: sideways drags swing it toward you, up and down rolls it
      S.pitch = Math.max(-1.1, Math.min(1.1, S.pitch + dx * 0.006));
      S.yaw += dy * 0.01;
      canvas.style.cursor = 'grabbing';
      dirty = true; wake();
    } else if (e.pointerType === 'mouse' && r) {
      const [x, y] = toCanvas(e);
      const h = r.pick(x, y);
      if (h !== S.hover) { S.hover = h; canvas.style.cursor = h >= 0 ? 'pointer' : 'grab'; dirty = true; wake(); }
    }
  });
  const endDrag = (e) => {
    if (!S.drag) return;
    const click = S.drag.moved < 5;
    S.drag = null;
    canvas.style.cursor = '';
    if (click && r) {
      const [x, y] = toCanvas(e);
      const h = r.pick(x, y);
      if (h >= 0) openCard(h, btnFor(h)); else closeCard();
    }
  };
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', () => { S.drag = null; });
  canvas.addEventListener('pointerleave', () => { if (!S.drag && S.hover >= 0) { S.hover = -1; dirty = true; wake(); } });
  canvas.addEventListener('keydown', (e) => {
    const k = e.key;
    if (k === 'ArrowLeft' || k === 'ArrowRight') S.pitch = Math.max(-1.1, Math.min(1.1, S.pitch + (k === 'ArrowLeft' ? -0.12 : 0.12)));
    else if (k === 'ArrowUp' || k === 'ArrowDown') S.yaw += k === 'ArrowUp' ? -0.2 : 0.2;
    else return;
    e.preventDefault(); dirty = true; wake();
  });
  range.addEventListener('input', () => { S.target = Number(range.value) / 100; wake(); });

  function mode() {
    const pin = mqPin.matches;
    root.classList.toggle('is-pinned', pin);
    hint.textContent = pin ? 'Scroll to take it apart · drag to turn · pick a part' : 'Slide to take it apart · drag to turn · pick a part';
    range.parentElement.hidden = pin;
    if (!pin) { S.target = Number(range.value) / 100; }
    dirty = true; wake();
  }

  new IntersectionObserver((es) => { S.visible = es[es.length - 1].isIntersecting; if (S.visible) { dirty = true; wake(); } }).observe(stage);
  document.addEventListener('visibilitychange', wake);
  addEventListener('scroll', wake, { passive: true });
  new ResizeObserver(() => { resize(); wake(); }).observe(stage);
  mqPin.addEventListener('change', mode);
  // turning reduced motion on, or narrowing to a phone: back to the static stills and list
  mqLive.addEventListener('change', () => { if (!mqLive.matches) { root.classList.remove('is-live', 'is-pinned'); canvas.hidden = true; hud.hidden = true; closeCard(); } });

  canvas.hidden = false;
  hud.hidden = false;
  root.classList.add('is-live');
  resize();
  mode();
  root.explode = { state: () => ({ explode: +S.explode.toFixed(3), open: S.open >= 0 ? parts[S.open].id : null, hover: S.hover, yaw: +S.yaw.toFixed(2), pitch: +S.pitch.toFixed(2), W, H }) };
  return root.explode;
}
