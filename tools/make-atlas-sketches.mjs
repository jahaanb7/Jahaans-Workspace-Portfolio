// make-atlas-sketches.mjs: the "How it listens" sketch for the ATLAS section, drawn with Rough.js.
//
//   node tools/make-atlas-sketches.mjs        writes assets/sketches/atlas-listen.svg
//
// Same conventions as make-sketches.mjs: a fixed seed, strokes in currentColor with the classes
// .sk / .sk-blue / .sk-red, labels as .sk-label / .sk-num, and the class "sketch-draw" so
// js/sketch-draw.js draws it on when seen. It is an explainer, not data:
//   - the dish is a true parabola drawn at the real f/D (0.4006), so the focus sits where it should
//   - the spectrum peaks are plain Gaussians; their positions are illustrative, not measured
// Rough.js 4.6.6 (MIT) is vendored in tools/vendor/ and only runs here, in Node.

import { createRequire } from 'node:module';
import { writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const require = createRequire(import.meta.url);
const rough = require('./vendor/rough-4.6.6.cjs');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'assets/sketches');
mkdirSync(OUT, { recursive: true });

const r1 = (d) => d.replace(/-?\d+\.\d+/g, (n) => (+n).toFixed(1));
function sketch(seed, defaults = {}) {
  const g = rough.generator({ options: { seed, roughness: 1, bowing: 1, stroke: 'currentColor', ...defaults } });
  const out = [];
  const add = (drawable, cls = 'sk') => {
    for (const p of g.toPaths(drawable)) {
      const fill = p.fill && p.fill !== 'none' ? ` fill="${p.fill}"` : ' fill="none"';
      out.push(`<path class="${cls}" d="${r1(p.d)}"${fill}/>`);
    }
  };
  return { g, out, add };
}
const label = (x, y, t, cls = 'sk-label', anchor = 'start') => `<text class="${cls}" x="${x}" y="${y}" text-anchor="${anchor}">${t}</text>`;
const arrowHead = (g, add, [x, y], ang, size = 10, cls = 'sk') => {
  const a1 = ang + Math.PI * 0.82, a2 = ang - Math.PI * 0.82;
  add(g.linearPath([[x + size * Math.cos(a1), y + size * Math.sin(a1)], [x, y], [x + size * Math.cos(a2), y + size * Math.sin(a2)]], { strokeWidth: 1.2, roughness: 0.6 }), cls);
};

{
  const { g, out, add } = sketch(1420, { roughness: 1 });
  const W = 640, H = 380;

  // 1. a hydrogen atom: proton, orbit, electron, and the spin flip
  const A = [92, 112];
  add(g.circle(A[0], A[1], 16, { fill: 'currentColor', fillStyle: 'solid', roughness: 0.5 }));
  add(g.circle(A[0], A[1], 104, { strokeWidth: 0.9, roughness: 0.7 }), 'sk sk-light');
  const E = [A[0] + 52 * Math.cos(-0.7), A[1] + 52 * Math.sin(-0.7)];
  add(g.circle(E[0], E[1], 11, { fill: 'currentColor', fillStyle: 'solid', roughness: 0.4 }), 'sk sk-red');
  // spins: proton up, electron up (dashed, before) then down (after)
  add(g.line(A[0] - 18, A[1] + 8, A[0] - 18, A[1] - 16, { strokeWidth: 1.3, roughness: 0.4 }));
  arrowHead(g, add, [A[0] - 18, A[1] - 16], -Math.PI / 2, 6);
  add(g.line(E[0] + 14, E[1] + 10, E[0] + 14, E[1] - 12, { strokeWidth: 1, roughness: 0.4, strokeLineDash: [3, 3] }), 'sk sk-light sk-dash');
  add(g.line(E[0] + 26, E[1] - 12, E[0] + 26, E[1] + 10, { strokeWidth: 1.6, roughness: 0.4 }), 'sk sk-red');
  arrowHead(g, add, [E[0] + 26, E[1] + 10], Math.PI / 2, 6, 'sk sk-red');
  add(g.arc(E[0] + 20, E[1] - 14, 16, 12, Math.PI, Math.PI * 2, false, { strokeWidth: 1, roughness: 0.5 }), 'sk sk-red');
  out.push(label(26, 34, 'one hydrogen atom'));
  out.push(label(E[0] + 36, E[1] - 18, 'flip!', 'sk-label sk-red-t'));
  out.push(label(A[0], A[1] + 76, 'spin flip', 'sk-num', 'middle'));

  // the photon it lets go of: a wiggle heading for the dish
  const wig = [];
  for (let x = 150; x <= 286; x += 3) wig.push([x, 150 + 7 * Math.sin((x - 150) / 7.5)]);
  add(g.curve(wig, { strokeWidth: 1.4, roughness: 0.5 }), 'sk sk-blue');
  arrowHead(g, add, [290, 150], 0, 9, 'sk sk-blue');
  out.push(label(214, 128, '21 cm', 'sk-label sk-blue-t', 'middle'));
  out.push(label(214, 186, '1420.4 MHz', 'sk-num', 'middle'));

  // 2. the dish: a true parabola at f/D = 0.4006, opening to the left; rays come in level and meet at the feed
  const V = [520, 150], half = 96, F = 0.4006 * 2 * half; // focal length in px
  const px = (y) => V[0] - (y * y) / (4 * F);
  const dish = [];
  for (let y = -half; y <= half; y += 6) dish.push([px(y), V[1] + y]);
  add(g.curve(dish, { strokeWidth: 2.2, roughness: 0.6 }));
  // ribs behind the skin, a few short ticks
  for (const y of [-80, -48, -16, 16, 48, 80]) add(g.line(px(y), V[1] + y, px(y) + 14, V[1] + y * 1.04, { strokeWidth: 0.8, roughness: 0.4 }), 'sk sk-light');
  const Fp = [V[0] - F, V[1]];
  for (const y of [-78, -44, 44, 78]) {
    const hit = [px(y), V[1] + y];
    add(g.line(312, hit[1], hit[0], hit[1], { strokeWidth: 0.9, roughness: 0.4, strokeLineDash: [5, 5] }), 'sk sk-light sk-dash');
    add(g.line(hit[0], hit[1], Fp[0] + 6, Fp[1] + (y > 0 ? 3 : -3), { strokeWidth: 1, roughness: 0.4 }), 'sk sk-red');
  }
  // the feed: a small can at the focus, mouth toward the dish
  add(g.rectangle(Fp[0] - 34, Fp[1] - 12, 34, 24, { strokeWidth: 1.4, roughness: 0.6 }));
  add(g.circle(Fp[0], Fp[1], 7, { fill: 'currentColor', fillStyle: 'solid', roughness: 0.3 }), 'sk sk-red');
  out.push(label(Fp[0] - 17, Fp[1] - 24, 'feed', 'sk-label', 'middle'));
  add(g.line(Fp[0], V[1] + half + 14, V[0], V[1] + half + 14, { strokeWidth: 0.8, roughness: 0.3 }), 'sk sk-light');
  for (const x of [Fp[0], V[0]]) add(g.line(x, V[1] + half + 6, x, V[1] + half + 22, { strokeWidth: 0.8, roughness: 0.3 }), 'sk sk-light');
  out.push(label((Fp[0] + V[0]) / 2, V[1] + half + 38, 'f = 400.6 mm', 'sk-num', 'middle'));
  out.push(label(V[0] + 22, 64, 'the dish', 'sk-label'));
  out.push(label(V[0] + 22, 88, 'bounces it in', 'sk-label'));

  // 3. the spectrum: the line at rest, and the same line Doppler-shifted by moving gas
  const Y0 = 352, X0 = 40, X1 = 600, mid = 300;
  add(g.line(X0, Y0, X1, Y0, { strokeWidth: 1.1, roughness: 0.4 }));
  arrowHead(g, add, [X1, Y0], 0, 8);
  out.push(label(X1, Y0 + 20, 'frequency', 'sk-num', 'end'));
  add(g.line(mid, Y0, mid, 262, { strokeWidth: 0.9, roughness: 0.3, strokeLineDash: [4, 4] }), 'sk sk-light sk-dash');
  out.push(label(mid, 254, '1420.405 MHz at rest', 'sk-num', 'middle'));
  const bump = (c, h, s) => { const p = []; for (let x = c - 3 * s; x <= c + 3 * s; x += 4) p.push([x, Y0 - h * Math.exp(-((x - c) ** 2) / (2 * s * s))]); return p; };
  add(g.curve(bump(392, 70, 16), { strokeWidth: 1.6, roughness: 0.5 }), 'sk sk-blue');
  add(g.curve(bump(214, 40, 14), { strokeWidth: 1.2, roughness: 0.5 }), 'sk sk-blue');
  add(g.line(mid + 6, 298, 384, 298, { strokeWidth: 1, roughness: 0.4 }), 'sk sk-red');
  arrowHead(g, add, [384, 298], 0, 7, 'sk sk-red');
  out.push(label(420, 326, 'coming my way', 'sk-label'));
  out.push(label(178, 302, 'moving away', 'sk-label', 'end'));
  out.push(label(X0, 254, 'shift = speed', 'sk-label sk-red-t'));

  const id = 'atlaslisten';
  const s = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" class="sketch sketch-atlas-listen sketch-draw" role="img" aria-labelledby="${id}-t ${id}-d">\n<title id="${id}-t">How the telescope listens</title>\n<desc id="${id}-d">A hydrogen atom: a proton with an electron whose spin flips from up to down. The flip lets go of a radio wave 21 centimetres long, at 1420.4 megahertz, which travels to a parabolic dish. Level rays hit the dish and bounce to a small feed at the focus, 400.6 millimetres in front of it. Below, a spectrum: a dashed line marks 1420.405 megahertz at rest; one bump sits to the right of it, labelled coming my way, and a smaller one to the left, labelled moving away. Shift equals speed. The bump positions are illustrative.</desc>\n${out.join('\n')}\n</svg>\n`;
  writeFileSync(path.join(OUT, 'atlas-listen.svg'), s);
  console.log('atlas-listen.svg'.padEnd(24), (s.length / 1024).toFixed(1), 'KB');
}
