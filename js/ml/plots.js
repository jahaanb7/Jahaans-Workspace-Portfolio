// SVG figures for the model pages and track cards. Pure functions that return
// markup strings: tools/build-models.mjs uses them for the static (no-JS)
// figures, js/ml/page.js redraws them live. Colours come from CSS classes.
import { sigmoid } from './core.js';

const f1 = (v) => Math.round(v * 10) / 10;
const scale = (d0, d1, r0, r1) => (v) => r0 + ((v - d0) / (d1 - d0)) * (r1 - r0);
const ext = (a, pad = 0.06) => {
  let lo = Infinity, hi = -Infinity;
  for (const v of a) { if (v < lo) lo = v; if (v > hi) hi = v; }
  const p = (hi - lo || 1) * pad;
  return [lo - p, hi + p];
};

let uid = 0;
export const resetIds = (prefix = 'pl') => { uid = 0; idPrefix = prefix; };
let idPrefix = 'pl';
function frame(W, H, body, { title = '', label = '', cls = '' } = {}) {
  const id = `${idPrefix}-${++uid}`;
  return `<svg class="plot ${cls}" viewBox="0 0 ${W} ${H}" role="img"${title ? ` aria-labelledby="${id}"` : ' aria-hidden="true"'} preserveAspectRatio="xMidYMid meet">${title ? `<title id="${id}">${title}</title>` : ''}${body}${label ? `<text class="pl-lab" x="${W - 8}" y="16" text-anchor="end">${label}</text>` : ''}</svg>`;
}

function grid(W, H, step = 20) {
  let d = '';
  for (let x = step; x < W; x += step) d += `M${x} 0V${H}`;
  for (let y = step; y < H; y += step) d += `M0 ${y}H${W}`;
  return `<path class="pl-grid" d="${d}"/>`;
}

const axes = (W, H, m, xl, yl) => `<path class="pl-axis" d="M${m} ${m / 2}V${H - m}H${W - m / 2}"/>` +
  `<text class="pl-ax" x="${W - m / 2}" y="${H - m + 14}" text-anchor="end">${xl}</text>` +
  `<text class="pl-ax" x="${m + 4}" y="${m / 2 + 10}">${yl}</text>`;

/** Scatter of x against y, with optional guesses and highlighted point. */
export function scatterPlot({ xs, ys, guesses = null, point = null, W = 400, H = 300, m = 34, xl = 'x', yl = 'y', title = '', label = '', small = false }) {
  const [x0, x1] = ext(xs), [y0, y1] = ext(guesses ? [...ys, ...guesses] : ys);
  const sx = scale(x0, x1, m, W - m / 2), sy = scale(y0, y1, H - m, m / 2);
  const r = small ? 2.2 : 2.6;
  let dots = '', g = '';
  // Thin the cloud on small cards: every other point is enough to read the shape.
  const stride = small ? 2 : 1;
  for (let i = 0; i < xs.length; i += stride) {
    dots += `<circle cx="${f1(sx(xs[i]))}" cy="${f1(sy(ys[i]))}" r="${r}"/>`;
    if (guesses) g += `<circle cx="${f1(sx(xs[i]))}" cy="${f1(sy(guesses[i]))}" r="${r}"/>`;
  }
  const pt = point ? `<g class="pl-hit"><circle cx="${f1(sx(point[0]))}" cy="${f1(sy(point[1]))}" r="${small ? 5 : 7}"/><path d="M${f1(sx(point[0]))} ${H - m}V${f1(sy(point[1]))}H${m}"/></g>` : '';
  return frame(W, H, `${grid(W, H)}${axes(W, H, m, xl, yl)}<g class="pl-dot">${dots}</g>${guesses ? `<g class="pl-guess">${g}</g>` : ''}${pt}`, { title, label });
}

/** Patients placed by score, with the sigmoid (or step) drawn over them. */
export function sigmoidPlot({ scores, labels, step = false, W = 400, H = 300, m = 34, title = '', label = '', small = false }) {
  const lim = Math.max(4, ...scores.map((s) => Math.abs(s)));
  const sx = scale(-lim, lim, m, W - m / 2), sy = scale(-0.08, 1.08, H - m, m / 2);
  let curve = '';
  for (let i = 0; i <= 80; i++) {
    const z = -lim + (2 * lim * i) / 80;
    const p = step ? (z >= 0 ? 1 : 0) : sigmoid(z);
    curve += `${i ? 'L' : 'M'}${f1(sx(z))} ${f1(sy(p))}`;
  }
  // Jitter is a fixed function of the index so the figure is the same every render.
  const jit = (i) => ((i * 9301 + 49297) % 233280) / 233280 - 0.5;
  let pos = '', neg = '';
  scores.forEach((s, i) => {
    const y = labels[i] + jit(i) * 0.12;
    const c = `<circle cx="${f1(sx(s))}" cy="${f1(sy(y))}" r="${small ? 2.2 : 2.8}"/>`;
    if (labels[i]) pos += c; else neg += c;
  });
  const mid = `<path class="pl-mid" d="M${f1(sx(0))} ${m / 2}V${H - m}"/>`;
  return frame(W, H, `${grid(W, H)}${axes(W, H, m, 'w·x + b', 'p')}${mid}<g class="pl-dot">${neg}</g><g class="pl-hit">${pos}</g><path class="pl-line" d="${curve}"/>`, { title, label });
}

/** Contours of a cost over (w, b) with a descent path. */
export function bowlPlot({ cost, path, W = 400, H = 300, title = '', label = '', small = false, range = [[-2.4, 2.4], [-2, 2]] }) {
  const [[w0, w1], [b0, b1]] = range;
  const sx = scale(w0, w1, 0, W), sy = scale(b0, b1, H, 0);
  // Contours: sample the cost on a grid and trace iso-lines with marching squares.
  const N = small ? 40 : 64;
  const levels = [0.45, 0.6, 0.85, 1.2, 1.7, 2.4, 3.3, 4.5];
  const v = [];
  for (let j = 0; j <= N; j++) {
    v.push([]);
    for (let i = 0; i <= N; i++) v[j].push(cost(w0 + ((w1 - w0) * i) / N, b0 + ((b1 - b0) * j) / N));
  }
  const px = (i) => (W * i) / N, py = (j) => H - (H * j) / N;
  let iso = '';
  for (const L of levels) {
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const a = v[j][i], b = v[j][i + 1], c = v[j + 1][i + 1], d = v[j + 1][i];
      const pts = [];
      const edge = (p, q, x0, y0, x1, y1) => {
        if ((p < L) !== (q < L)) { const t = (L - p) / (q - p); pts.push([x0 + (x1 - x0) * t, y0 + (y1 - y0) * t]); }
      };
      edge(a, b, px(i), py(j), px(i + 1), py(j));
      edge(b, c, px(i + 1), py(j), px(i + 1), py(j + 1));
      edge(c, d, px(i + 1), py(j + 1), px(i), py(j + 1));
      edge(d, a, px(i), py(j + 1), px(i), py(j));
      if (pts.length >= 2) iso += `M${f1(pts[0][0])} ${f1(pts[0][1])}L${f1(pts[1][0])} ${f1(pts[1][1])}`;
    }
  }
  // A diverging path is pinned to the frame's edge rather than drawn off the print.
  const clamp = (p) => [Math.max(2, Math.min(W - 2, sx(p.w))), Math.max(2, Math.min(H - 2, sy(p.b)))];
  const line = path.map((p, i) => { const [x, y] = clamp(p); return `${i ? 'L' : 'M'}${f1(x)} ${f1(y)}`; }).join('');
  const dots = path.filter((_, i) => i % (small ? 4 : 2) === 0).map((p) => { const [x, y] = clamp(p); return `<circle cx="${f1(x)}" cy="${f1(y)}" r="${small ? 2.2 : 2.8}"/>`; }).join('');
  const [sx0, sy0] = clamp(path[0]);
  const end = clamp(path.at(-1));
  return frame(W, H, `${grid(W, H)}<path class="pl-iso" d="${iso}"/><path class="pl-path" d="${line}"/><g class="pl-guess">${dots}</g><circle class="pl-start" cx="${f1(sx0)}" cy="${f1(sy0)}" r="5"/><circle class="pl-end" cx="${f1(end[0])}" cy="${f1(end[1])}" r="${small ? 4 : 5.5}"/><text class="pl-ax" x="8" y="${H - 8}">w →</text><text class="pl-ax" x="8" y="16">b ↑</text>`, { title, label });
}

/** Accuracy per epoch as a line, mistakes per epoch as bars. */
export function stepsPlot({ history, compare = null, W = 400, H = 300, m = 34, title = '', label = '', upto = Infinity }) {
  const n = history.length - 1;
  const sx = scale(0, n, m, W - m / 2), sy = scale(0.5, 1, H - m, m / 2);
  const maxM = Math.max(...history.map((h) => h.mistakes || 0), 1);
  const bw = Math.max(2, (W - m * 1.5) / (n + 1) - 3);
  const shown = history.filter((h) => h.epoch <= upto);
  const bars = shown.filter((h) => h.mistakes != null).map((h) => {
    const bh = ((h.mistakes / maxM) * (H - m * 1.5)) * 0.45;
    return `<rect x="${f1(sx(h.epoch) - bw / 2)}" y="${f1(H - m - bh)}" width="${f1(bw)}" height="${f1(bh)}"/>`;
  }).join('');
  const line = shown.map((h, i) => `${i ? 'L' : 'M'}${f1(sx(h.epoch))} ${f1(sy(h.accuracy))}`).join('');
  const cmp = compare != null ? `<path class="pl-mid" d="M${m} ${f1(sy(compare))}H${W - m / 2}"/><text class="pl-ax" x="${W - m / 2}" y="${f1(sy(compare) - 6)}" text-anchor="end">logistic ${Math.round(compare * 1000) / 10}%</text>` : '';
  return frame(W, H, `${grid(W, H)}${axes(W, H, m, 'epoch', 'accuracy')}<g class="pl-bar">${bars}</g>${cmp}<path class="pl-line" d="${line}"/>`, { title, label });
}
