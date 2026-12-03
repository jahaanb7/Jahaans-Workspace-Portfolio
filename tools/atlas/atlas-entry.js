// atlas-player: the ATLAS dish drawn on as a marker sketch, then wiped to the render.
// Built with the sketch-to-3d engine (marker v1) and bundled with three.js into one file:
//   assets/atlas/atlas-player.js (generated, not edited by hand). To rebuild: copy the sketch-to-3d skill, add the
//   palette  atlas: {ground: '#F0F0F0', shade: '#CFE0EC', ink: '#1B3A57'}  to engine/sketch.js PALETTES, point the
//   import below at that copy, and bundle with the skill's scripts/lib.mjs bundle(entry, {minify: true, outfile}).
// mount(el, {onDone}) puts a canvas over el's poster image and returns {replay(), destroy()}, or null without WebGL.
// - draws on once el is 40% on screen; afterwards dragging turns the dish
// - pixel ratio capped at 1.5; the frame loop stops while el is off screen and whenever nothing changes
import { createStage } from '<sketch-to-3d skill>/engine/stage.js';
import { build } from './atlas-dish.js';

export const OPTS = { look: 'marker', pal: 'atlas', studio: '#F0F0F0', az: 30, el: 18, fit: 1.15, turn: 2.2, tone: { mesh: 'light' } };

export async function mount(el, { onDone } = {}) {
  const canvas = document.createElement('canvas');
  canvas.className = 'tel-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  el.appendChild(canvas);
  const w = () => Math.max(1, el.clientWidth);
  const h = () => Math.max(1, el.clientHeight);
  let st;
  try {
    st = await createStage({ canvas, object: (T) => build(T, { stage: 4 }), width: w(), height: h(), pixelRatio: Math.min(window.devicePixelRatio || 1, 1.5), opts: OPTS });
  } catch (err) {
    canvas.remove();
    console.warn('atlas sketch unavailable', err);
    return null;
  }
  st.frame(0, { spin: 0 }); // blank paper first, so the canvas never shows black
  const D = st.duration;
  let t = 0, dir = 0, spin = 0, dirty = true, visible = false, raf = 0, last = 0, gone = false, done = false;

  const loop = (now) => {
    raf = 0;
    if (gone || !visible) return;
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
    last = now;
    const t0 = t;
    if (dir) t = Math.min(D, t + dir * dt);
    if (t >= D && dir) { dir = 0; if (!done) { done = true; el.classList.add('is-drawn'); onDone?.(); } }
    if (t !== t0 || dirty) { st.frame(t, { spin }); dirty = false; }
    if (dir) raf = requestAnimationFrame(loop);
    else last = 0;
  };
  const kick = () => { if (!raf && visible && !gone) raf = requestAnimationFrame(loop); };

  // play once when 40% visible; stop drawing frames while off screen
  const io = new IntersectionObserver((es) => {
    for (const e of es) {
      visible = e.isIntersecting;
      if (visible && e.intersectionRatio >= 0.4 && !done && !dir) dir = 1;
      if (visible) { dirty = true; kick(); }
    }
  }, { threshold: [0, 0.4] });
  io.observe(el);

  // drag to turn, once the render is there
  let x0 = null;
  canvas.addEventListener('pointerdown', (e) => { if (!done) return; x0 = e.clientX; canvas.setPointerCapture(e.pointerId); el.classList.add('is-grabbing'); });
  canvas.addEventListener('pointermove', (e) => {
    if (x0 === null) return;
    spin -= ((e.clientX - x0) / w()) * 180;
    x0 = e.clientX;
    dirty = true;
    kick();
  });
  const up = () => { x0 = null; el.classList.remove('is-grabbing'); };
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('pointercancel', up);

  const ro = new ResizeObserver(() => { st.resize(w(), h()); dirty = true; kick(); });
  ro.observe(el);
  el.classList.add('is-live');

  return {
    replay() { t = 0; spin = 0; done = false; el.classList.remove('is-drawn'); dir = 1; dirty = true; kick(); },
    destroy() { gone = true; if (raf) cancelAnimationFrame(raf); io.disconnect(); ro.disconnect(); st.renderer.dispose(); canvas.remove(); el.classList.remove('is-live', 'is-drawn'); },
  };
}
