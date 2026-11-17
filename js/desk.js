// desk.js: the scratchbook as loose sheets on a desk.
//
// Wide screens: the sheets lie in a pile. The one on top is readable; the others sit
// behind it with their tabs showing, like folders in a stack. Pick one up (its tab,
// the "On the desk" list, or a click on any part of it that shows) and it slides to
// the front. With a mouse, sheets can be dragged anywhere on the desk and dropped;
// they settle with a small overshoot. Keyboard: Enter on a tab picks it up, arrow keys
// nudge it. Positions are not saved; a reload puts everything back.
//
// The pile is used at every width (phones get a shorter tab step and drag by the tab).
// Back sheets collapse to their tab strip in CSS, so only the front sheet is open.
// No JS: the sheets simply stack down the page (style.css).
// Reduced motion: the pile still works, without slides, settles or dragging.

const tabStep = () => (matchMedia('(max-width: 759px)').matches ? 50 : 62); // px of each back tab showing
const NUDGE = 12;         // px per arrow key

export function initDesk(root) {
  const pile = root.querySelector('[data-desk-pile]');
  const sheets = [...pile.querySelectorAll('.dsheet')];
  const N = sheets.length;
  if (!N) return;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');

  // order[k] is the sheet index at slot k; the last slot is the front.
  let order = sheets.map((_, i) => i).reverse();
  const offset = sheets.map(() => ({ x: 0, y: 0 }));
  const listen = (el, ev, fn, o) => el.addEventListener(ev, fn, o);

  const front = () => order[N - 1];

  function place({ settle = false } = {}) {
    const TAB = tabStep();
    order.forEach((i, slot) => {
      const s = sheets[i];
      const isFront = slot === N - 1;
      const y = slot * TAB + offset[i].y;
      const rot = parseFloat(s.style.getPropertyValue('--rot')) || 0;
      s.style.setProperty('--slot-y', `${y}px`);
      s.style.setProperty('--drag-x', `${offset[i].x}px`);
      // Back sheets keep half their tilt so no tab hides under the sheet above it.
      s.style.setProperty('--r', `${(isFront ? 0.35 : 0.5) * rot}deg`);
      s.style.zIndex = String(10 + slot);
      s.classList.toggle('is-front', isFront);
      s.classList.toggle('is-settling', settle && isFront);
    });
    // Only the front sheet is open, so it alone sets the pile's height.
    const f = sheets[front()];
    pile.style.height = `${(N - 1) * TAB + Math.max(0, offset[front()].y) + f.offsetHeight + 40}px`;
    root.querySelectorAll('[data-pick-sheet]').forEach((a) => a.toggleAttribute('aria-current', +a.dataset.pickSheet === front()));
  }

  function pick(i, { focus = false } = {}) {
    if (front() !== i) {
      // The sheet going back into the pile goes back to its own spot.
      const prev = front();
      offset[prev] = { x: 0, y: 0 };
      order = [...order.filter((k) => k !== i), i];
      place({ settle: !reduce.matches });
    }
    if (focus) sheets[i].querySelector('[data-grab]')?.focus({ preventScroll: true });
  }

  function bindDrag() {
    let id = null, i = -1, x0 = 0, y0 = 0, ox = 0, oy = 0, moved = false, lastX = 0;
    listen(pile, 'pointerdown', (e) => {
      if (reduce.matches || e.button !== 0) return;
      const s = e.target.closest('.dsheet');
      if (!s) return;
      // Mouse: grab the sheet anywhere except its links, code and text you might select.
      // Touch: only the tab, so the page still scrolls.
      const onGrab = !!e.target.closest('[data-grab]');
      if (e.pointerType !== 'mouse' && !onGrab) return;
      if (!onGrab && e.target.closest('a, pre, input, .ds-words p, .ds-scrap p, .ds-sticky')) return;
      id = e.pointerId; i = +s.dataset.sheet; x0 = lastX = e.clientX; y0 = e.clientY;
      ox = offset[i].x; oy = offset[i].y; moved = false;
    });
    listen(window, 'pointermove', (e) => {
      if (e.pointerId !== id) return;
      const dx = e.clientX - x0, dy = e.clientY - y0;
      if (!moved && Math.hypot(dx, dy) < 5) return;
      if (!moved) {
        moved = true;
        pick(i);
        sheets[i].classList.add('is-held');
        root.classList.add('is-dragging');
      }
      // Keep the sheet on the desk.
      const box = pile.getBoundingClientRect(), r = sheets[i].getBoundingClientRect();
      const maxX = box.width - r.width * 0.9, minX = -box.width * 0.04;
      offset[i].x = Math.max(minX - sheets[i].offsetLeft, Math.min(maxX - sheets[i].offsetLeft, ox + dx));
      offset[i].y = Math.max(-(N - 1) * tabStep(), Math.min(box.height * 0.6, oy + dy));
      // Lean a little into the direction of travel.
      const lean = Math.max(-2, Math.min(2, (e.clientX - lastX) * 0.25));
      lastX = e.clientX;
      sheets[i].style.setProperty('--lean', `${lean}deg`);
      sheets[i].style.setProperty('--drag-x', `${offset[i].x}px`);
      sheets[i].style.setProperty('--slot-y', `${(N - 1) * tabStep() + offset[i].y}px`);
      e.preventDefault();
    });
    const drop = (e) => {
      if (e.pointerId !== id) return;
      id = null;
      root.classList.remove('is-dragging');
      if (!moved) return;
      const s = sheets[i];
      s.classList.remove('is-held');
      s.style.setProperty('--lean', '0deg');
      place({ settle: true });
      // A drag that ends on a link is not a click on it.
      const stop = (ev) => { ev.preventDefault(); ev.stopPropagation(); };
      s.addEventListener('click', stop, { capture: true, once: true });
      setTimeout(() => s.removeEventListener('click', stop, { capture: true }), 60);
    };
    listen(window, 'pointerup', drop);
    listen(window, 'pointercancel', drop);
  }

  function start() {
    root.classList.add('is-pile');
    sheets.forEach((s, i) => {
      const grab = s.querySelector('[data-grab]');
      listen(grab, 'click', () => pick(i, { focus: true }));
      listen(grab, 'keydown', (e) => {
        const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
        if (!d) return;
        e.preventDefault();
        pick(i);
        offset[i].x += d[0] * NUDGE;
        offset[i].y += d[1] * NUDGE;
        place();
      });
      // A click on any visible part of a back sheet picks it up.
      listen(s, 'click', (e) => {
        if (front() !== i && !e.target.closest('a, button')) pick(i);
      });
      listen(s, 'focusin', () => { if (front() !== i) pick(i); });
      listen(s, 'animationend', () => s.classList.remove('is-settling'));
    });
    root.querySelectorAll('[data-pick-sheet]').forEach((a) => listen(a, 'click', (e) => {
      e.preventDefault();
      const i = +a.dataset.pickSheet;
      pick(i, { focus: true });
      history.replaceState(null, '', a.getAttribute('href'));
    }));
    bindDrag();   // mouse anywhere on a sheet; touch and pen by the tab only
    listen(window, 'resize', () => place());
    // Images arrive late and change sheet heights.
    pile.querySelectorAll('img').forEach((img) => { if (!img.complete) listen(img, 'load', () => place(), { once: true }); });
    const m = location.hash.match(/^#xp-(.+)$/);
    const fromHash = m ? sheets.findIndex((s) => s.id === `xp-${m[1]}`) : -1;
    if (fromHash >= 0) order = [...order.filter((k) => k !== fromHash), fromHash];
    else order = [...order.filter((k) => k !== 0), 0];
    place();
  }

  start();
}
