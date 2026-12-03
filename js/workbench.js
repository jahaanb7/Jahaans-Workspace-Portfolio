// workbench.js: the Workbench cards.
//
// - Line studies plot themselves in when they come into view (CSS stroke-dashoffset on a
//   normalised pathLength), view by view. Re-selecting the tab plots them again.
// - The red handwritten note on each sheet gets a Rough Notation underline once it has been seen.

const reduce = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function plot(fig) {
  const svg = fig.querySelector('svg');
  if (!svg) return;
  svg.querySelectorAll('.v').forEach((p) => p.setAttribute('pathLength', '1'));
  if (reduce()) { fig.classList.add('is-plotted'); return; }
  fig.classList.remove('is-plotted');
  // two frames so the reset state is painted before the transition starts
  requestAnimationFrame(() => requestAnimationFrame(() => fig.classList.add('is-plotted')));
}

function initStudies(root) {
  const figs = [...root.querySelectorAll('[data-study]')];
  figs.forEach((f) => {
    f.classList.add('js-plot');
    f.querySelectorAll('svg .v').forEach((p) => p.setAttribute('pathLength', '1'));
  });
  if (!('IntersectionObserver' in window)) { figs.forEach(plot); return; }
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (e.isIntersecting) { io.unobserve(e.target); plot(e.target); }
    });
  }, { rootMargin: '0px 0px -18% 0px' });
  figs.forEach((f) => io.observe(f));
  root.querySelectorAll('[data-paper]').forEach((paper) => {
    paper.addEventListener('tabs:change', (e) => {
      const fig = e.detail.panel.querySelector('[data-study]');
      if (fig) { io.unobserve(fig); plot(fig); }
    });
  });
}

function initNotes(root, { whenNear, loadRoughNotation }) {
  root.querySelectorAll('[data-note]').forEach((note) => {
    whenNear(note, () => {
      if (reduce()) { note.classList.add('is-marked'); return; }
      loadRoughNotation().then((RN) => {
        const a = RN.annotate(note, { type: 'underline', color: getComputedStyle(document.documentElement).getPropertyValue('--pencil').trim() || '#B9B9BE', strokeWidth: 1.6, padding: 2, iterations: 1, animationDuration: 700 });
        setTimeout(() => a.show(), 900);
      }).catch(() => note.classList.add('is-marked'));
    }, '-25% 0px');
  });
}

export function initWorkbench(root, helpers) {
  initStudies(root);
  initNotes(root, helpers);
}
