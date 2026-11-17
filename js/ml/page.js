// page.js: module entry for models/*.html. Retrains the model on the real CSV,
// then lets the slider scrub through its history. The static figure in the HTML
// was drawn by tools/build-models.mjs from the same code, so nothing jumps.
import { parseCSV, houseXY, heartXY, linearGD, normalEquation, logistic, perceptron, bowl, zscore } from './core.js';
import { scatterPlot, sigmoidPlot, bowlPlot, stepsPlot, resetIds } from './plots.js';
import { initTrack } from '../ml-track.js';
import { initMotion } from '../motion.js';

const body = document.body;
const kind = body.dataset.figure;
const fig = document.querySelector('[data-fig]');
const plot = fig?.querySelector('[data-plot]');
const readout = fig?.querySelector('[data-readout]');
const ctrl = fig?.querySelector('[data-ctrl]');
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
const money = (v) => `$${Math.round(v).toLocaleString('en-US')}`;
const csv = (name) => fetch(new URL(`../../data/ml/${name}`, import.meta.url)).then((r) => { if (!r.ok) throw new Error(name); return r.text(); }).then(parseCSV);
const scores = (w, b, Z) => Z.map((r) => r.reduce((a, v, j) => a + v * w[j], b));
const zs = (a) => { const m = a.reduce((s, v) => s + v, 0) / a.length; const sd = Math.sqrt(a.reduce((s, v) => s + (v - m) ** 2, 0) / a.length); return a.map((v) => (v - m) / sd); };

function draw(svg) { resetIds('live'); plot.innerHTML = svg; }

// Each figure returns render(value) for its slider and a label for the readout.
const FIGS = {
  async fit() {
    const { X, y } = houseXY(await csv('house_prices.csv'));
    const gd = linearGD(X, y);
    const Z = zscore(X).Z, yz = zs(y), xs = Z.map((r) => r[0]);
    return (v) => {
      const h = gd.history[v];
      draw(scatterPlot({ xs, ys: yz, guesses: scores(h.w, h.b, Z), W: 560, H: 400, xl: 'sq ft (z)', yl: 'price (z)', title: `Model guesses at step ${h.step}`, label: `step ${h.step.toLocaleString('en-US')}` }));
      return `step ${h.step.toLocaleString('en-US')} · cost ${h.cost.toFixed(3)}`;
    };
  },
  async sigmoid() {
    const { X, y } = heartXY(await csv('HeartDisease.csv'));
    const lg = logistic(X, y);
    const Z = zscore(X).Z;
    return (v) => {
      const h = lg.history[v];
      draw(sigmoidPlot({ scores: scores(h.w, h.b, Z), labels: y, W: 560, H: 400, title: `Patients by score at epoch ${h.epoch}`, label: `epoch ${h.epoch}` }));
      return `epoch ${h.epoch} · ${(h.accuracy * 100).toFixed(1)}% right · loss ${h.loss.toFixed(3)}`;
    };
  },
  async steps() {
    const heart = heartXY(await csv('HeartDisease.csv'));
    const pc = perceptron(heart.X, heart.y);
    const lgAcc = logistic(heart.X, heart.y).history.at(-1).accuracy;
    return (v) => {
      const h = pc.history[v];
      draw(stepsPlot({ history: pc.history, compare: lgAcc, upto: v, W: 560, H: 400, title: `Perceptron accuracy up to epoch ${v}` }));
      return `epoch ${h.epoch} · ${(h.accuracy * 100).toFixed(1)}% right${h.mistakes != null ? ` · ${h.mistakes} mistakes this pass` : ''}`;
    };
  },
  async bowl() {
    const { X, y } = houseXY(await csv('house_prices.csv'));
    // Slider 0..100 maps to a learning rate from 0.01 to 2.2 on a log scale.
    const lrOf = (v) => 0.01 * Math.pow(220, v / 100);
    return (v) => {
      const lr = lrOf(v);
      const b = bowl(X, y, { lr });
      draw(bowlPlot({ cost: b.cost, path: b.path, W: 560, H: 400, title: `Gradient descent path with learning rate ${lr.toFixed(2)}`, label: `α = ${lr.toFixed(2)}` }));
      const end = b.path.at(-1).cost;
      // On this round bowl each step multiplies the distance to the bottom by (1 − α):
      // past 1 it overshoots and zig-zags, past 2 it grows every step.
      const verdict = lr > 2 ? ' · climbing out' : lr > 1 ? ' · overshooting' : '';
      return `α = ${lr.toFixed(2)} · cost after 60 steps ${end > 1e4 ? end.toExponential(1) : end.toFixed(3)}${verdict}`;
    };
  },
  async solve() {
    const { X, y } = houseXY(await csv('house_prices.csv'));
    const ne = normalEquation(X, y);
    const ins = Object.fromEntries([...fig.querySelectorAll('[data-in]')].map((el) => [el.dataset.in, el]));
    const outs = Object.fromEntries([...fig.querySelectorAll('[data-out]')].map((el) => [el.dataset.out, el]));
    const xs = X.map((r) => r[0]);
    const render = () => {
      const x = [+ins.sqft.value, +ins.beds.value, +ins.baths.value];
      Object.keys(outs).forEach((k) => { outs[k].textContent = (+ins[k].value).toLocaleString('en-US'); });
      const price = ne.predict(x);
      draw(scatterPlot({ xs, ys: y, point: [x[0], price], W: 560, H: 400, xl: 'sq ft', yl: 'price', title: 'House prices with the normal equation’s prediction', label: money(price) }));
      return `${money(price)} for ${x[0].toLocaleString('en-US')} sq ft · ${x[1]} bed · ${x[2]} bath`;
    };
    return render;
  },
};

async function initFigure() {
  if (!fig || !FIGS[kind]) return;
  const render = await FIGS[kind]();
  ctrl.hidden = false;
  fig.classList.add('is-live');
  if (kind === 'solve') {
    fig.querySelectorAll('[data-in]').forEach((el) => el.addEventListener('input', () => { readout.textContent = render(); }));
    return;
  }
  const input = fig.querySelector('[data-in="main"]');
  const play = fig.querySelector('[data-play]');
  const show = () => { readout.textContent = render(+input.value); };
  input.addEventListener('input', show);

  // Replay: run the slider from the start, about three seconds end to end.
  let raf = 0;
  const stop = () => { cancelAnimationFrame(raf); raf = 0; play.setAttribute('aria-pressed', 'false'); play.textContent = 'Replay'; };
  play.addEventListener('click', () => {
    if (raf) { stop(); return; }
    const max = +input.max, min = +input.min;
    if (reduce.matches) { input.value = String(max); show(); return; }
    const t0 = performance.now();
    play.setAttribute('aria-pressed', 'true'); play.textContent = 'Stop';
    const tick = (t) => {
      const k = Math.min(1, (t - t0) / 3000);
      // Training replays ease out, so the early, fast learning gets most of the time.
      // The learning-rate sweep runs evenly from the smallest rate to the largest.
      const e = kind === 'bowl' ? k : 1 - Math.pow(1 - k, 2.4);
      input.value = String(Math.round(min + (max - min) * e));
      show();
      if (k < 1) raf = requestAnimationFrame(tick); else stop();
    };
    raf = requestAnimationFrame(tick);
  });
  // Start the replay once, the first time the figure is on screen.
  if (!reduce.matches && kind !== 'bowl' && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { io.disconnect(); play.click(); } }, { threshold: 0.5 });
    io.observe(fig);
  }
}

initFigure().catch((err) => { console.warn('live figure unavailable', err); fig?.classList.add('is-static'); });
const track = document.querySelector('[data-ml-track]');
if (track) { try { initTrack(track, { pin: false }); } catch (err) { console.warn('track unavailable', err); } }
initMotion().catch((err) => console.warn('motion unavailable', err));
