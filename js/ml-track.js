// ml-track.js: the model sheets, dealt across the desk.
//
// Without JS the track is a plain horizontal list that scrolls sideways (style.css).
// With JS there are three modes, picked from the screen and the motion preference:
//   deal   (768px and up, motion allowed): sheets fan in CSS 3D. On desktops the
//          section pins and the page scroll deals them; drag, arrows and keys work too.
//   swipe  (narrow screens, motion allowed): native scroll-snap row; each sheet
//          leans as it slides in and out, computed from scrollLeft.
//   pile   (reduced motion): a still, overlapping pile. Buttons and keys bring a
//          sheet to the top with no animation.
import { loadGsap, scrollToY } from './motion.js';

const FAN = 16;        // degrees of rotateY per card away from the front
const DEPTH = 70;      // px pushed back per card
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export function initTrack(root, { pin = true } = {}) {
  const list = root.querySelector('.mt-track');
  const cards = [...root.querySelectorAll('.mt-card')];
  const count = root.querySelector('[data-mt-count]');
  const N = cards.length;
  if (!N) return;
  const pad = (n) => String(n).padStart(2, '0');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const wide = matchMedia('(min-width: 768px)');
  const desk = matchMedia('(min-width: 1024px) and (pointer: fine)');

  // Start on the current model when this track sits on a model page.
  const here = cards.findIndex((c) => c.querySelector('[aria-current]'));
  let p = Math.max(0, here);   // progress, 0..N-1, fractional while moving
  let target = p;
  let mode = '';
  let raf = 0;
  let st = null;               // ScrollTrigger, when pinned
  let cleanup = [];

  const on = (el, ev, fn, o) => { el.addEventListener(ev, fn, o); cleanup.push(() => el.removeEventListener(ev, fn, o)); };

  function setCount(i) {
    if (count) count.textContent = `${pad(i + 1)} / ${pad(N)}`;
    cards.forEach((c, k) => c.classList.toggle('is-front', k === i));
  }

  // ---- deal / pile layout ----
  function layout(v) {
    const w = root.clientWidth;
    const step = mode === 'pile' ? Math.min(46, w * 0.05) : Math.min(w * 0.2, 300);
    const fan = mode === 'pile' ? 0 : FAN;
    // The whole hand drifts across the desk as it is dealt: the front sheet starts
    // left of centre and finishes right of it, so neither end leaves half the stage empty.
    const drift = mode === 'pile' ? 0 : (v / (N - 1) - 0.5) * w * 0.2;
    cards.forEach((c, i) => {
      const d = i - v;
      const ad = Math.abs(d);
      const x = drift + d * step * (ad > 1 ? 0.82 + 0.18 / ad : 1);
      const z = -DEPTH * Math.min(ad, 3);
      const ry = clamp(-d * fan, -50, 50);
      const lift = c.matches(':hover, :focus-within') && mode === 'deal' && ad < 0.5 ? 26 : 0;
      c.style.transform = `translate3d(calc(-50% + ${x.toFixed(1)}px), calc(-50% + var(--nudge, 0px)), ${(z + lift).toFixed(1)}px) rotateY(${ry.toFixed(2)}deg) rotateZ(var(--tilt, 0deg))`;
      c.style.zIndex = String(100 - Math.round(ad * 10));
      c.style.setProperty('--shade', Math.min(ad, 2.5) / 2.5);
    });
    setCount(clamp(Math.round(v), 0, N - 1));
  }

  function animate() {
    cancelAnimationFrame(raf);
    const tick = () => {
      p += (target - p) * 0.14;
      if (Math.abs(target - p) < 0.002) p = target;
      layout(p);
      if (p !== target) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
  }

  function goTo(i, instant = false) {
    i = clamp(i, 0, N - 1);
    if (st) {
      // Pinned: the scroll position is the source of truth, so move the page.
      scrollToY(st.start + (st.end - st.start) * (i / (N - 1)), instant);
      return;
    }
    if (mode === 'swipe') {
      const c = cards[i];
      list.scrollTo({ left: c.offsetLeft - (list.clientWidth - c.clientWidth) / 2, behavior: reduce.matches ? 'auto' : 'smooth' });
      return;
    }
    target = i;
    if (instant || mode === 'pile') { p = target; layout(p); } else animate();
  }

  // ---- drag (deal mode) ----
  function bindDrag() {
    let x0 = 0, p0 = 0, moved = false, id = null, lastX = 0, lastT = 0, vel = 0;
    const per = () => Math.min(root.clientWidth * 0.2, 300);
    on(root, 'pointerdown', (e) => {
      if (e.pointerType !== 'mouse' || e.button !== 0) return;
      id = e.pointerId; x0 = lastX = e.clientX; lastT = performance.now(); p0 = p; moved = false; vel = 0;
    });
    on(window, 'pointermove', (e) => {
      if (e.pointerId !== id) return;
      const dx = e.clientX - x0;
      if (!moved && Math.abs(dx) < 6) return;
      if (!moved) { moved = true; root.classList.add('is-dragging'); }
      const now = performance.now();
      vel = (e.clientX - lastX) / Math.max(1, now - lastT);
      lastX = e.clientX; lastT = now;
      const v = clamp(p0 - dx / per(), -0.3, N - 0.7);
      if (st) scrollToY(st.start + (st.end - st.start) * clamp(v / (N - 1), 0, 1), true);
      else { target = p = v; layout(p); }
    });
    const end = (e) => {
      if (e.pointerId !== id) return;
      id = null;
      root.classList.remove('is-dragging');
      if (!moved) return;
      // Carry a little momentum, then settle on a sheet.
      goTo(Math.round(clamp(p - vel * 2.2, 0, N - 1)));
      // A drag is not a click: swallow the click that follows on the link.
      const stop = (ev) => { ev.preventDefault(); ev.stopPropagation(); };
      root.addEventListener('click', stop, { capture: true, once: true });
      setTimeout(() => root.removeEventListener('click', stop, { capture: true }), 50);
    };
    on(window, 'pointerup', end);
    on(window, 'pointercancel', end);
  }

  // ---- swipe mode ----
  function swipeLayout() {
    const mid = list.scrollLeft + list.clientWidth / 2;
    let best = 0, bestD = Infinity;
    cards.forEach((c, i) => {
      const cx = c.offsetLeft + c.clientWidth / 2;
      const d = (cx - mid) / c.clientWidth;
      if (Math.abs(d) < bestD) { bestD = Math.abs(d); best = i; }
      const ad = Math.min(Math.abs(d), 1.5);
      c.style.transform = `perspective(900px) rotateY(${clamp(-d * 8, -12, 12).toFixed(2)}deg) translateZ(${(-ad * 40).toFixed(1)}px) rotateZ(var(--tilt, 0deg))`;
    });
    p = best;
    setCount(best);
  }

  function clear() {
    cleanup.forEach((f) => f());
    cleanup = [];
    cancelAnimationFrame(raf);
    st?.kill(true);
    st = null;
    root.classList.remove('is-dealt', 'is-pile', 'is-swipe', 'is-pinned');
    cards.forEach((c) => { c.style.transform = ''; c.style.zIndex = ''; });
  }

  async function setMode() {
    const next = reduce.matches ? 'pile' : wide.matches ? 'deal' : 'swipe';
    clear();
    mode = next;
    root.dataset.mode = mode;
    const prev = root.querySelector('[data-mt-prev]'), nextBtn = root.querySelector('[data-mt-next]');
    on(prev, 'click', () => goTo(Math.round(p) - 1));
    on(nextBtn, 'click', () => goTo(Math.round(p) + 1));
    on(root, 'keydown', (e) => {
      const cur = cards.findIndex((c) => c.contains(document.activeElement));
      const from = cur >= 0 ? cur : Math.round(p);
      const to = { ArrowLeft: from - 1, ArrowRight: from + 1, Home: 0, End: N - 1 }[e.key];
      if (to === undefined) return;
      e.preventDefault();
      const i = clamp(to, 0, N - 1);
      goTo(i);
      focusCard(i);
    });
    // Tabbing onto a sheet brings it to the front.
    cards.forEach((c, i) => on(c, 'focusin', () => { if (Math.round(p) !== i) goTo(i); }));

    if (mode === 'swipe') {
      root.classList.add('is-swipe');
      let ticking = false;
      on(list, 'scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(() => { ticking = false; swipeLayout(); }); } }, { passive: true });
      swipeLayout();
      if (here > 0) goTo(here);
      return;
    }

    root.classList.add(mode === 'pile' ? 'is-pile' : 'is-dealt');
    if (mode === 'pile') { layout(p); return; }

    // deal: hover lifts the front sheet; a click on a back sheet brings it forward first.
    cards.forEach((c, i) => {
      on(c, 'pointerenter', () => layout(p));
      on(c, 'pointerleave', () => layout(p));
      on(c, 'click', (e) => { if (Math.round(p) !== i) { e.preventDefault(); goTo(i); } });
    });
    bindDrag();
    on(window, 'resize', () => layout(p));
    layout(p);

    if (pin && desk.matches) {
      try {
        const gsap = await loadGsap();
        if (mode !== 'deal') return;
        const { ScrollTrigger } = window;
        root.classList.add('is-pinned');
        st = ScrollTrigger.create({
          trigger: root,
          start: 'center center',
          end: () => `+=${window.innerHeight * 0.55 * (N - 1)}`,
          pin: true,
          scrub: 0.6,
          snap: { snapTo: 1 / (N - 1), duration: { min: 0.2, max: 0.5 }, delay: 0.15, ease: 'power2.out' },
          onUpdate: (self) => { p = target = self.progress * (N - 1); layout(p); },
          invalidateOnRefresh: true,
        });
        cleanup.push(() => gsap.killTweensOf(root));
        if (here > 0) goTo(here, true);
      } catch (err) {
        console.warn('track pin unavailable', err);
      }
    }
  }

  function focusCard(i) {
    requestAnimationFrame(() => cards[i]?.querySelector('a')?.focus({ preventScroll: true }));
  }

  root.classList.add('is-live');
  setMode();
  for (const mq of [reduce, wide, desk]) mq.addEventListener('change', setMode);
}
