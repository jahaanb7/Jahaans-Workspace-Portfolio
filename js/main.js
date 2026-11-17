// main.js: module entry for the home page. Each part fails on its own;
// the static markup underneath stays usable whatever happens here.
import './hero.js';
import { initPipeline, initSequence, initReveals } from './pipeline.js';
import { initCollage } from './collage.js';
import { initWorkbench } from './workbench.js';
import { initBackdrop } from './backdrop.js';
import { initHeroTitle } from './hero-title.js';

const safe = (name, fn) => {
  try { return fn(); } catch (err) { console.warn(`${name} unavailable`, err); return undefined; }
};
const vendor = new URL('../assets/vendor/', import.meta.url).href;
let roughNotation = null;
export function loadRoughNotation() {
  if (window.RoughNotation) return Promise.resolve(window.RoughNotation);
  roughNotation ??= new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = `${vendor}rough-notation-0.5.1.iife.js`;
    s.onload = () => resolve(window.RoughNotation);
    s.onerror = reject;
    document.head.append(s);
  });
  return roughNotation;
}
const whenNear = (el, fn, margin = '600px 0px') => {
  if (!('IntersectionObserver' in window)) { fn(); return; }
  const io = new IntersectionObserver((entries) => {
    if (entries.some((e) => e.isIntersecting)) { io.disconnect(); fn(); }
  }, { rootMargin: margin });
  io.observe(el);
};

const pipe = document.querySelector('[data-pipeline]');
if (pipe) safe('pipeline', () => initPipeline(pipe));
safe('backdrop', () => initBackdrop());
safe('hero title', () => initHeroTitle(document.getElementById('hero-title')));
const fluid = document.querySelector('[data-fluid]');
if (fluid) whenNear(fluid, () => {
  import('../assets/fluid/fluid-view.js')
    .then((m) => m.createFluidView(fluid, { palette: 'sky', loadModule: () => import('../assets/fluid/fluid.mjs').then((f) => f.default()) }))
    .then(() => fluid.classList.add('is-live'))
    .catch((err) => { fluid.classList.add('is-static'); console.warn('fluid unavailable', err); });
}, '400px 0px');
safe('concept reveals', () => initReveals(document));
const seq = document.querySelector('[data-sequence]');
if (seq) safe('sequence', () => initSequence(seq));
// Rasterix prints and QuantumSim polaroids settle onto the page as they arrive (Motion springs).
safe('collage', () => initCollage([
  { root: document.querySelector('.ras-prints'), items: '.ras-print' },
  { root: document.querySelector('[data-qs-board]'), items: '.qs-item' },
].filter((g) => g.root)));

// QuantumSim orbital: sampled and drawn live once the print is close to the viewport.
const orbital = document.querySelector('[data-orbital-sim]');
if (orbital) whenNear(orbital, () => {
  import('./orbital.js').then((m) => m.initOrbital(orbital)).catch((err) => console.warn('orbital unavailable', err));
});

// Workbench: line studies draw themselves in, notes get a red underline, the sand plate runs
// only while its tab is open and on screen.
const bench = document.getElementById('workbench');
if (bench) safe('workbench', () => initWorkbench(bench, { whenNear, loadRoughNotation }));

// The model sheets: dealt across the desk as the section pins. Started at load, not
// lazily: the pin adds scroll length, and adding it later would shift every anchor below.
const mlTrack = document.querySelector('[data-ml-track]');
if (mlTrack) import('./ml-track.js').then((m) => m.initTrack(mlTrack)).catch((err) => console.warn('model track unavailable', err));

// The scratchbook desk: loose sheets, picked up and dragged (js/desk.js).
const desk = document.querySelector('[data-desk]');
// Started at load too: the pile is shorter than the stacked sheets, and changing that
// later would move the anchors below it.
if (desk) import('./desk.js').then((m) => m.initDesk(desk)).catch((err) => console.warn('scratchbook unavailable', err));

// Scroll motion on tablets and desktops without reduced motion; motion.js checks again.
import('./motion.js').then((m) => m.initMotion()).catch((err) => console.warn('motion unavailable', err));
