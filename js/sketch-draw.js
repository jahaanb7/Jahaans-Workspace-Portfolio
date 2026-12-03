// sketch-draw.js: marker sketches marked .sketch-draw draw themselves on when seen.
//
// Same approach as the workbench line studies: each stroke gets pathLength=1 and CSS moves
// stroke-dashoffset from 1 to 0. Filled marks, dashed lines and labels fade in instead.
// The hiding only starts once this runs (.js-draw), so without JavaScript the sketch is simply
// there, and with reduced motion nothing is hidden at all.
// In the scratchbook, pages that are not showing are hidden, so a sketch draws on when its
// page is turned to, not when the book loads.

const reduce = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export function initSketchDraw(root = document) {
  if (reduce() || !('IntersectionObserver' in window)) return;
  const svgs = [...root.querySelectorAll('svg.sketch-draw')];
  if (!svgs.length) return;
  svgs.forEach((svg) => {
    const marks = [...svg.querySelectorAll('.sk, text')];
    const n = marks.length;
    marks.forEach((m, i) => {
      if (m.tagName.toLowerCase() === 'path') m.setAttribute('pathLength', '1');
      m.style.setProperty('--d', `${((i / n) * 1.4).toFixed(2)}s`); // the whole sketch in about 2.5 s
    });
    svg.classList.add('js-draw');
  });
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (!e.isIntersecting) return;
      io.unobserve(e.target);
      e.target.classList.add('is-drawn');
    });
  }, { threshold: 0.25 });
  svgs.forEach((svg) => io.observe(svg));
  // if the visitor switches to reduced motion part-way, show everything at once
  window.matchMedia('(prefers-reduced-motion: reduce)').addEventListener?.('change', (e) => {
    if (e.matches) svgs.forEach((svg) => svg.classList.add('is-drawn'));
  });
}
