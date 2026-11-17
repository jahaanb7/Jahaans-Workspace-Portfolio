// Writes the machine learning model pages and the model track.
//
//   node tools/build-models.mjs          writes models/*.html and the track block in index.html
//   node tools/build-models.mjs --check  exits 1 if anything is out of date
//
// Every figure is computed here from data/ml/*.csv with js/ml/core.js, the same code the
// pages run live, so the static (no-JS) figure and the live one show the same model.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseCSV, houseXY, heartXY, linearGD, normalEquation, logistic, perceptron, bowl, zscore } from '../js/ml/core.js';
import { scatterPlot, sigmoidPlot, bowlPlot, stepsPlot, resetIds } from '../js/ml/plots.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (f) => readFileSync(path.join(root, f), 'utf8');
const { models, repoUrl } = JSON.parse(read('data/ml-models.json'));
const check = process.argv.includes('--check');

const esc = (s = '') => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const money = (v) => `$${Math.round(v).toLocaleString('en-US')}`;
const pad = (n) => String(n).padStart(2, '0');

// ---- the models, trained once ----
const house = houseXY(parseCSV(read('data/ml/house_prices.csv')));
const heart = heartXY(parseCSV(read('data/ml/HeartDisease.csv')));
const gd = linearGD(house.X, house.y);
const ne = normalEquation(house.X, house.y);
const lg = logistic(heart.X, heart.y);
const pc = perceptron(heart.X, heart.y);
const bw = bowl(house.X, house.y, { lr: 0.1 });
const hz = zscore(house.X).Z;
const yz = (() => { const m = house.y.reduce((a, b) => a + b, 0) / house.y.length; const s = Math.sqrt(house.y.reduce((a, b) => a + (b - m) ** 2, 0) / house.y.length); return house.y.map((v) => (v - m) / s); })();
const hzHeart = zscore(heart.X).Z;
const scores = (w, b, Z) => Z.map((r) => r.reduce((a, v, j) => a + v * w[j], b));

function figure(kind, opts = {}) {
  const small = !!opts.small;
  const W = small ? 320 : 560, H = small ? 240 : 400;
  switch (kind) {
    case 'fit': {
      const last = gd.history.at(-1);
      return scatterPlot({ xs: hz.map((r) => r[0]), ys: yz, guesses: scores(last.w, last.b, hz), W, H, small, xl: 'sq ft (z)', yl: 'price (z)', title: small ? '' : 'House price against square feet with the trained model’s guesses', label: small ? '' : `step ${last.step.toLocaleString('en-US')}` });
    }
    case 'solve':
      return scatterPlot({ xs: house.X.map((r) => r[0]), ys: house.y, point: [2100, ne.predict([2100, 2, 2])], W, H, small, xl: 'sq ft', yl: 'price', title: small ? '' : 'House price against square feet, with the normal equation’s prediction for 2,100 square feet, 2 bedrooms and 2 bathrooms', label: small ? '' : money(ne.predict([2100, 2, 2])) });
    case 'sigmoid': {
      const last = lg.history.at(-1);
      return sigmoidPlot({ scores: scores(last.w, last.b, hzHeart), labels: heart.y, W, H, small, title: small ? '' : 'Patients placed by model score, with the sigmoid curve', label: small ? '' : `epoch ${last.epoch}` });
    }
    case 'bowl':
      return bowlPlot({ cost: bw.cost, path: bw.path, W, H, small, title: small ? '' : 'Cost contours over w and b with the gradient descent path', label: small ? '' : 'α = 0.1' });
    case 'steps':
      return stepsPlot({ history: pc.history, compare: lg.history.at(-1).accuracy, W, H, title: small ? '' : 'Perceptron accuracy and mistakes per epoch', label: small ? '' : '' });
    default: throw new Error(`unknown figure ${kind}`);
  }
}

// What the live figure's control does, per figure type. The static markup carries it
// hidden; page.js reveals and wires it.
const CONTROLS = {
  fit: { label: 'Step', min: 0, max: gd.history.length - 1, value: gd.history.length - 1, readout: `step 10,000 · cost ${gd.history.at(-1).cost.toFixed(3)}` },
  solve: null,
  sigmoid: { label: 'Epoch', min: 0, max: lg.history.length - 1, value: lg.history.length - 1, readout: `epoch 100 · ${(lg.history.at(-1).accuracy * 100).toFixed(1)}% right · loss ${lg.history.at(-1).loss.toFixed(3)}` },
  // page.js maps the slider to α = 0.01 · 220^(v/100); 43 is α ≈ 0.10, the static figure.
  bowl: { label: 'Learning rate', min: 0, max: 100, value: 43, readout: `α = 0.10 · cost after 60 steps ${bw.path.at(-1).cost.toFixed(3)}` },
  steps: { label: 'Epoch', min: 0, max: pc.history.length - 1, value: pc.history.length - 1, readout: `epoch 30 · ${(pc.history.at(-1).accuracy * 100).toFixed(1)}% right` },
};

function controlHtml(m) {
  if (m.figure === 'solve') {
    const s = (id, label, min, max, step, v) => `<label class="mp-slider"><span>${label}</span><input type="range" data-in="${id}" min="${min}" max="${max}" step="${step}" value="${v}"><output data-out="${id}">${v.toLocaleString('en-US')}</output></label>`;
    return `<div class="mp-ctrl" data-ctrl hidden>
            ${s('sqft', 'Sq ft', 1450, 2590, 10, 2100)}
            ${s('beds', 'Bedrooms', 2, 5, 1, 2)}
            ${s('baths', 'Bathrooms', 2, 4, 1, 2)}
          </div>
          <p class="mp-readout mono" data-readout aria-live="polite">${money(ne.predict([2100, 2, 2]))} for 2,100 sq ft · 2 bed · 2 bath</p>`;
  }
  const c = CONTROLS[m.figure];
  return `<div class="mp-ctrl" data-ctrl hidden>
            <label class="mp-slider"><span>${c.label}</span><input type="range" data-in="main" min="${c.min}" max="${c.max}" step="1" value="${c.value}"></label>
            <button type="button" class="mp-play" data-play aria-pressed="false">Replay</button>
          </div>
          <p class="mp-readout mono" data-readout aria-live="polite">${c.readout}</p>`;
}

// ---- the track: one sheet per model ----
function trackHtml(base, current = null) {
  const cards = models.map((m, i) => {
    resetIds(`tk-${m.slug}`);
    const here = m.slug === current;
    return `
          <li class="mt-card" style="--tilt:${m.tilt}deg;--nudge:${m.nudge}px" data-i="${i}">
            <a class="mt-sheet" href="${base}${m.slug}.html"${here ? ' aria-current="page"' : ''}>
              <span class="mt-tape" aria-hidden="true"></span>
              <span class="mt-no mono">${pad(i + 1)} / ${pad(models.length)}</span>
              <span class="mt-name">${esc(m.name)}</span>
              <span class="mt-q">${esc(m.question)}</span>
              <span class="mt-fig">${figure(m.figure, { small: true })}</span>
              <span class="mt-eq" aria-hidden="true">${esc(m.equation)}</span>
              <span class="mt-foot"><span class="mt-status mono">${esc(m.status)}</span><span class="mt-note hand" aria-hidden="true">${esc(m.note)}</span></span>
            </a>
          </li>`;
  }).join('');
  return `
      <div class="mt" data-ml-track>
        <div class="mt-stage">
          <ol class="mt-track" aria-label="Machine learning models">${cards}
          </ol>
        </div>
        <div class="mt-nav" aria-label="Move through the models">
          <button type="button" class="mt-btn" data-mt-prev aria-label="Previous model">←</button>
          <span class="mt-label mono" aria-hidden="true">Models</span>
          <span class="mt-count mono" data-mt-count aria-live="polite">01 / ${pad(models.length)}</span>
          <button type="button" class="mt-btn" data-mt-next aria-label="Next model">→</button>
        </div>
      </div>`;
}

// ---- a model page ----
const HEAD_SCRIPTS = {
  theme: `<script>try{document.documentElement.dataset.theme=localStorage.getItem('theme')==='light'?'light':'dark'}catch(e){document.documentElement.dataset.theme='dark'}</script>`,
  motion: `<script>document.documentElement.className = 'js' + (matchMedia('(prefers-reduced-motion: reduce)').matches ? '' : ' motion-ok');</script>`,
};
const indexHtml = read('index.html');
const csp = indexHtml.match(/<meta http-equiv="Content-Security-Policy" content="[^"]+">/)[0];
for (const s of Object.values(HEAD_SCRIPTS)) if (!indexHtml.includes(s)) throw new Error('head script drifted from index.html; its CSP hash would not match');
const navbar = (prefix) => indexHtml.match(/<div class="navbar" data-navbar>[\s\S]*?\n  <\/div>\n/)[0]
  .replace('class="navbar"', 'class="navbar is-stuck"')
  .replace('href="#top"', `href="${prefix}"`)
  .replace(/href="#([a-z-]+)"/g, `href="${prefix}#$1"`)
  .replace(`href="${prefix}#models"`, `href="${prefix}#models" aria-current="page"`);

function page(m, i) {
  const prev = models[(i - 1 + models.length) % models.length];
  const next = models[(i + 1) % models.length];
  resetIds(`fig-${m.slug}`);
  const facts = m.facts.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('');
  return `<!doctype html>
<html lang="en" class="no-js">
<head>
  <meta charset="utf-8">
  ${csp}
  <meta name="referrer" content="strict-origin-when-cross-origin">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <title>${esc(m.name)} · Jahaan Bhavsar</title>
  <meta name="description" content="${esc(m.question)} ${esc(m.lede)}">
  <meta name="theme-color" content="#000000">
  ${HEAD_SCRIPTS.theme}
  <meta property="og:type" content="article">
  <meta property="og:title" content="${esc(m.name)} · Jahaan Bhavsar">
  <meta property="og:description" content="${esc(m.question)}">
  <meta property="og:url" content="https://jahaanbhavsar.vercel.app/models/${m.slug}.html">
  <link rel="canonical" href="https://jahaanbhavsar.vercel.app/models/${m.slug}.html">
  <link rel="icon" href="../assets/images/favicon.svg" type="image/svg+xml">
  <link rel="preload" href="../assets/fonts/newsreader-display-var.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="preload" href="../assets/fonts/newsreader-latin-var.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="stylesheet" href="../style.css">
  ${HEAD_SCRIPTS.motion}
  <script src="../js/site.js" defer></script>
  <script type="module" src="../js/ml/page.js"></script>
</head>
<body class="model-page" data-model="${m.slug}" data-figure="${m.figure}">
  <a class="skip-link" href="#main">Skip to content</a>

  ${navbar('../').trim()}

  <main id="main">
    <article class="mp" aria-labelledby="mp-title">
      <header class="mp-head wrap">
        <p class="breadcrumb"><a href="../#models">← All five models</a></p>
        <div class="mp-sheet" style="--tilt:${m.tilt / 3}deg">
          <span class="mp-tape mp-tape-l" aria-hidden="true"></span><span class="mp-tape mp-tape-r" aria-hidden="true"></span>
          <p class="mp-eyebrow mono">Model ${pad(i + 1)} / ${pad(models.length)} <span class="status" data-status="${esc(m.status)}">${esc(m.status)}</span></p>
          <div class="mp-headline">
            <div>
              <h1 class="display-title" id="mp-title">${esc(m.name)}</h1>
              <p class="mp-lede">${esc(m.lede)}</p>
            </div>
            <p class="mp-q hand">${esc(m.question)}</p>
          </div>
          <dl class="mp-facts">${facts}</dl>
        </div>
      </header>

      <section class="mp-bench wrap" aria-label="The model">
        <figure class="mp-card mp-eqcard">
          <span class="mp-pin" aria-hidden="true"></span>
          <p class="mp-eq" role="math" aria-label="${esc(m.equationLabel)}">${esc(m.equation)}</p>
          <p class="mp-upd mono">${esc(m.update)}</p>
          <figcaption class="mono">the model · the update</figcaption>
        </figure>

        <figure class="mp-print" data-fig>
          <span class="mp-tape mp-tape-c" aria-hidden="true"></span>
          <div class="mp-plot" data-plot>${figure(m.figure)}</div>
          ${controlHtml(m)}
          <figcaption>${esc(m.figureCaption)}</figcaption>
        </figure>

        <aside class="mp-scrap">
          <p class="mp-obs">${esc(m.observation)}</p>
          <p class="hand mp-note">${esc(m.note)}</p>
        </aside>

        <figure class="mp-code">
          <pre tabindex="0" aria-label="Python source from ${esc(m.source)}"><code>${esc(m.code)}</code></pre>
          <figcaption class="mono"><span>${esc(m.source)}</span>${m.slug === 'perceptron' ? '<span>this site’s own code</span>' : `<a href="${esc(m.sourceUrl)}">Open the notebook ↗</a>`}</figcaption>
        </figure>
      </section>

      <section class="mp-stack" aria-labelledby="stack-title">
        <div class="wrap"><h2 class="mp-stack-title mono" id="stack-title">The rest of the stack</h2></div>${trackHtml('', m.slug)}
      </section>

      <nav class="pager wrap" aria-label="Models">
        <a href="${prev.slug}.html">← ${esc(prev.name)}</a>
        <a href="${next.slug}.html">${esc(next.name)} →</a>
      </nav>
    </article>
  </main>

  <footer class="site-footer">
    <div class="wrap footer-grid">
      <div><p>© <span data-year>2026</span> Jahaan Bhavsar</p><p>Written in NumPy and pandas first. Recomputed in the browser for these pages.</p></div>
      <div><p class="label">Models</p><ul>${models.map((x) => `<li><a href="${x.slug}.html">${esc(x.name)}</a></li>`).join('')}</ul></div>
      <div><p class="label">Elsewhere</p><ul><li><a href="${esc(repoUrl)}">Notebooks on GitHub</a></li><li><a href="https://github.com/jahaanb7">GitHub</a></li></ul></div>
    </div>
  </footer>
</body>
</html>
`;
}

// ---- write ----
let stale = 0;
const put = (rel, text) => {
  const file = path.join(root, rel);
  const old = existsSync(file) ? readFileSync(file, 'utf8') : null;
  if (old === text) return;
  if (check) { console.error(`out of date: ${rel}`); stale++; return; }
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, text);
};

models.forEach((m, i) => put(`models/${m.slug}.html`, page(m, i)));

const re = /(<!-- catalogue:mltrack:start -->)[\s\S]*?(\s*<!-- catalogue:mltrack:end -->)/;
if (!re.test(indexHtml)) throw new Error('marker catalogue:mltrack missing in index.html');
put('index.html', indexHtml.replace(re, (_, a, b) => `${a}${trackHtml('models/')}${b}`));

if (check && stale) { console.error('Run: node tools/build-models.mjs'); process.exit(1); }
console.log(`${models.length} model pages${check ? ' up to date' : ' written'}, track block in index.html.`);
