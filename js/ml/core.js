// The maths behind the model pages, ported from Jahaan's notebooks
// (github.com/jahaanb7/Machine-Learning-Models). No DOM, so it also runs in Node:
//   node tools/check-ml.mjs
// Each trainer records its history so the pages can replay the learning.

/** Parse a small CSV with a header row. Numeric-looking cells become numbers. */
export function parseCSV(text) {
  const lines = text.replace(/\r/g, '').trim().split('\n');
  const head = lines[0].split(',').map((h) => h.trim());
  return lines.slice(1).map((line) => {
    const cells = line.split(',');
    const row = {};
    head.forEach((h, i) => {
      const v = (cells[i] ?? '').trim();
      row[h] = v !== '' && !Number.isNaN(+v) ? +v : v;
    });
    return row;
  });
}

/** Small seeded generator (mulberry32) so a page shows the same run every visit. */
export function rng(seed = 7) {
  let a = seed >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  // Box-Muller for np.random.randn
  next.normal = () => {
    const u = Math.max(next(), 1e-12);
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * next());
  };
  return next;
}

const mean = (a) => a.reduce((s, v) => s + v, 0) / a.length;
// np.std: population standard deviation
const std = (a, m = mean(a)) => Math.sqrt(a.reduce((s, v) => s + (v - m) ** 2, 0) / a.length);

/** Column-wise z-score, as in the notebooks: (x - mean) / std. */
export function zscore(X) {
  const cols = X[0].length;
  const mu = [], sd = [];
  for (let j = 0; j < cols; j++) {
    const col = X.map((r) => r[j]);
    mu[j] = mean(col);
    sd[j] = std(col, mu[j]) || 1;
  }
  return { Z: X.map((r) => r.map((v, j) => (v - mu[j]) / sd[j])), mu, sd };
}

export const HOUSE_FEATURES = ['SqFt', 'Bedrooms', 'Bathrooms'];

export function houseXY(rows) {
  return { X: rows.map((r) => HOUSE_FEATURES.map((f) => r[f])), y: rows.map((r) => r.Price) };
}

/**
 * Linear regression by batch gradient descent (Linear_regressions.ipynb):
 * z-score X and y, random weights, bias 0, lr 0.01, 10,000 steps.
 * Returns the trained model plus snapshots for replay.
 */
export function linearGD(X, y, { lr = 0.01, steps = 10000, seed = 7, every = 50 } = {}) {
  const { Z, mu, sd } = zscore(X);
  const ym = mean(y), ys = std(y, ym);
  const yn = y.map((v) => (v - ym) / ys);
  const r = rng(seed);
  const n = Z.length, k = Z[0].length;
  let w = Array.from({ length: k }, () => r.normal());
  let b = 0;
  const history = [];
  for (let s = 0; s <= steps; s++) {
    const err = Z.map((row, i) => row.reduce((acc, v, j) => acc + v * w[j], b) - yn[i]);
    if (s % every === 0 || s === steps) {
      const cost = err.reduce((acc, e) => acc + e * e, 0) / (2 * n);
      history.push({ step: s, w: [...w], b, cost });
    }
    if (s === steps) break;
    const gw = w.map((_, j) => Z.reduce((acc, row, i) => acc + row[j] * err[i], 0) / n);
    const gb = err.reduce((acc, e) => acc + e, 0) / n;
    w = w.map((wj, j) => wj - lr * gw[j]);
    b -= lr * gb;
  }
  const predict = (x) => {
    const z = x.map((v, j) => (v - mu[j]) / sd[j]);
    return (z.reduce((acc, v, j) => acc + v * w[j], b)) * ys + ym;
  };
  return { w, b, mu, sd, ym, ys, history, predict };
}

/** Solve A·x = B (A square) by Gauss-Jordan with partial pivoting. */
function solve(A, B) {
  const n = A.length;
  const M = A.map((row, i) => [...row, ...B[i]]);
  const m = B[0].length;
  for (let c = 0; c < n; c++) {
    let p = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
    [M[c], M[p]] = [M[p], M[c]];
    const d = M[c][c];
    for (let j = 0; j < n + m; j++) M[c][j] /= d;
    for (let r = 0; r < n; r++) {
      if (r === c) continue;
      const f = M[r][c];
      for (let j = 0; j < n + m; j++) M[r][j] -= f * M[c][j];
    }
  }
  return M.map((row) => row.slice(n));
}

/**
 * Normal equation (regression_normal_equation.ipynb): θ = (XᵀX)⁻¹ Xᵀy on raw
 * features with a column of ones. Solved rather than inverted; same θ.
 */
export function normalEquation(X, y) {
  const Xa = X.map((r) => [1, ...r]);
  const k = Xa[0].length;
  const XtX = Array.from({ length: k }, (_, i) =>
    Array.from({ length: k }, (_, j) => Xa.reduce((s, r) => s + r[i] * r[j], 0)));
  const Xty = Array.from({ length: k }, (_, i) => [Xa.reduce((s, r, n) => s + r[i] * y[n], 0)]);
  const theta = solve(XtX, Xty).map((r) => r[0]);
  const predict = (x) => theta[0] + x.reduce((s, v, j) => s + v * theta[j + 1], 0);
  return { theta, XtX, Xty: Xty.map((r) => r[0]), predict };
}

export const sigmoid = (z) => 1 / (1 + Math.exp(-z));

export function heartXY(rows) {
  const keys = Object.keys(rows[0]).filter((k) => k !== 'Heart Disease');
  return {
    keys,
    X: rows.map((r) => keys.map((k) => r[k])),
    y: rows.map((r) => (r['Heart Disease'] === 'Presence' ? 1 : 0)),
  };
}

/**
 * Logistic regression (Logistic_Regression.ipynb): z-scored features, sigmoid,
 * cross-entropy, one update per patient, 100 epochs at lr 0.01.
 */
export function logistic(X, y, { epochs = 100, lr = 0.01, seed = 7 } = {}) {
  const { Z, mu, sd } = zscore(X);
  const r = rng(seed);
  let w = Z[0].map(() => r.normal());
  let b = 0;
  const history = [];
  const probs = () => Z.map((row) => sigmoid(row.reduce((a, v, j) => a + v * w[j], b)));
  const score = (p) => {
    let loss = 0, right = 0;
    p.forEach((pi, i) => {
      const q = Math.min(Math.max(pi, 1e-9), 1 - 1e-9);
      loss -= y[i] * Math.log(q) + (1 - y[i]) * Math.log(1 - q);
      if ((pi >= 0.5 ? 1 : 0) === y[i]) right++;
    });
    return { loss: loss / y.length, accuracy: right / y.length };
  };
  for (let e = 0; e <= epochs; e++) {
    const p = probs();
    history.push({ epoch: e, w: [...w], b, probs: p, ...score(p) });
    if (e === epochs) break;
    for (let i = 0; i < Z.length; i++) {
      const yh = sigmoid(Z[i].reduce((a, v, j) => a + v * w[j], b));
      const d = yh - y[i];
      w = w.map((wj, j) => wj - lr * d * Z[i][j]);
      b -= lr * d;
    }
  }
  const predict = (x) => sigmoid(x.reduce((a, v, j) => a + ((v - mu[j]) / sd[j]) * w[j], b));
  return { w, b, mu, sd, history, predict };
}

/**
 * Perceptron (Rosenblatt): a step function instead of a sigmoid, and an update
 * only when a point is on the wrong side. Not from a notebook: written for the
 * site, on the same heart data, so it can be compared with logistic regression.
 */
export function perceptron(X, y, { epochs = 30, lr = 0.1, seed = 7 } = {}) {
  const { Z, mu, sd } = zscore(X);
  const r = rng(seed);
  let w = Z[0].map(() => r.normal() * 0.01);
  let b = 0;
  const history = [];
  for (let e = 0; e <= epochs; e++) {
    let right = 0;
    Z.forEach((row, i) => { if ((row.reduce((a, v, j) => a + v * w[j], b) >= 0 ? 1 : 0) === y[i]) right++; });
    history.push({ epoch: e, w: [...w], b, accuracy: right / Z.length });
    if (e === epochs) break;
    let mistakes = 0;
    for (let i = 0; i < Z.length; i++) {
      const out = Z[i].reduce((a, v, j) => a + v * w[j], b) >= 0 ? 1 : 0;
      const d = y[i] - out;
      if (d !== 0) {
        mistakes++;
        w = w.map((wj, j) => wj + lr * d * Z[i][j]);
        b += lr * d;
      }
    }
    history[history.length - 1].mistakes = mistakes;
  }
  const predict = (x) => (x.reduce((a, v, j) => a + ((v - mu[j]) / sd[j]) * w[j], b) >= 0 ? 1 : 0);
  return { w, b, mu, sd, history, predict };
}

/**
 * One-feature view for the gradient descent page: price against SqFt, both
 * z-scored, so the cost is a bowl over (w, b) that can be drawn.
 */
export function bowl(X, y, { lr = 0.1, steps = 60, start = [-1.6, 1.4] } = {}) {
  const xs = X.map((r) => r[0]);
  const xm = mean(xs), xsd = std(xs, xm);
  const ym = mean(y), ysd = std(y, ym);
  const zx = xs.map((v) => (v - xm) / xsd), zy = y.map((v) => (v - ym) / ysd);
  const n = zx.length;
  const cost = (w, b) => zx.reduce((s, x, i) => s + (w * x + b - zy[i]) ** 2, 0) / (2 * n);
  let [w, b] = start;
  const path = [{ w, b, cost: cost(w, b) }];
  for (let s = 0; s < steps; s++) {
    let gw = 0, gb = 0;
    zx.forEach((x, i) => { const e = w * x + b - zy[i]; gw += e * x; gb += e; });
    w -= lr * gw / n; b -= lr * gb / n;
    path.push({ w, b, cost: cost(w, b) });
  }
  return { zx, zy, cost, path };
}
