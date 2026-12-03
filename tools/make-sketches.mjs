// make-sketches.mjs: pencil sketches for the scratchbook, drawn with Rough.js at build time.
//
//   node tools/make-sketches.mjs          writes assets/sketches/*.svg
//
// Every sketch uses a fixed seed, so the output is identical on every run and the
// hand-drawn wobble does not change between builds. Strokes use currentColor and the
// classes .sk (graphite), .sk-blue and .sk-red so the page CSS sets the colours.
//
// Nothing here is invented data:
//   suzanne-sketch   edges of the real hero mesh (assets/mesh/hero-mesh.json)
//   projection       a real perspective divide: three points at depth z land at (x/z, y/z)
//   verlet           the order of operations in the particle simulation's VerletIntegration()
//   arrows, frames   plain marks with no data
//
// The article sketches (article-*) are illustrations for the Articles pages, not data:
//   article-slits    a double slit, with the interference pattern drawn from cos² × sinc², and a
//                    timeline of who came when (the years are the usual textbook dates)
//   article-psi      a sine wave becoming ψ: an arrow turning in the complex plane
//   article-cats     Agent Cats: a cat asking to run the tests, and its room under the menu bar
// They carry the class "sketch-draw", so js/sketch-draw.js can draw them on when seen.
//
// Rough.js 4.6.6 (MIT, Preet Shihn) is vendored in tools/vendor/ and only runs here, in Node.

import { createRequire } from 'node:module';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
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

function svg(name, w, h, title, desc, body, extra = '') {
  const id = name.replace(/[^a-z0-9]/g, '');
  const s = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" class="sketch sketch-${name}${extra ? ` ${extra}` : ''}" role="img" aria-labelledby="${id}-t ${id}-d">\n<title id="${id}-t">${title}</title>\n<desc id="${id}-d">${desc}</desc>\n${body.join('\n')}\n</svg>\n`;
  writeFileSync(path.join(OUT, `${name}.svg`), s);
  console.log(`${name}.svg`.padEnd(24), (s.length / 1024).toFixed(1), 'KB');
}

const label = (x, y, t, cls = 'sk-label', anchor = 'start') => `<text class="${cls}" x="${x}" y="${y}" text-anchor="${anchor}">${t}</text>`;

/* 1. Suzanne, sketched from the real mesh ------------------------------------------- */
{
  const mesh = JSON.parse(readFileSync(path.join(ROOT, 'assets/mesh/hero-mesh.json'), 'utf8'));
  const yaw = -0.5, pitch = -0.12;
  const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
  const V = mesh.vertices.map(([x, y, z]) => {
    const x1 = x * cy + z * sy, z1 = -x * sy + z * cy;
    const y2 = y * cp - z1 * sp, z2 = y * sp + z1 * cp;
    return [x1, y2, z2];
  });
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const norm = (a) => { const l = Math.hypot(...a) || 1; return a.map((v) => v / l); };
  const N = mesh.faces.map(([a, b, c]) => norm(cross(sub(V[b], V[a]), sub(V[c], V[a]))));
  const edges = new Map();
  mesh.faces.forEach((f, i) => f.forEach((a, k) => {
    const b = f[(k + 1) % 3];
    const key = a < b ? `${a},${b}` : `${b},${a}`;
    (edges.get(key) || edges.set(key, []).get(key)).push(i);
  }));
  const front = (n) => n[2] > 0; // viewer on +z
  const S = 190, OX = 210, OY = 200;
  const P = (v) => [OX + v[0] * S, OY - v[1] * S];
  const { g, out, add } = sketch(11, { roughness: 0.9, bowing: 0.4, strokeWidth: 0.9 });
  const lines = [];
  for (const [key, fs] of edges) {
    const [a, b] = key.split(',').map(Number);
    let kind = null;
    if (fs.length === 1) kind = front(N[fs[0]]) ? 'outline' : null;
    else {
      const [n1, n2] = [N[fs[0]], N[fs[1]]];
      if (front(n1) !== front(n2)) kind = 'outline';
      else if (front(n1) && n1[0] * n2[0] + n1[1] * n2[1] + n1[2] * n2[2] < Math.cos((38 * Math.PI) / 180)) kind = 'crease';
    }
    if (kind) lines.push([P(V[a]), P(V[b]), kind, V[a][2], V[b][2]]);
  }
  // depth buffer of the front-facing faces, so edges behind the head are not drawn
  const G = 2, W0 = 420, H0 = 400, zb = new Float32Array((W0 / G) * (H0 / G)).fill(-Infinity);
  mesh.faces.forEach((f, i) => {
    const [a, b, c] = f.map((k) => [...P(V[k]), V[k][2]]);
    const minx = Math.max(0, Math.floor(Math.min(a[0], b[0], c[0]) / G)), maxx = Math.min(W0 / G - 1, Math.ceil(Math.max(a[0], b[0], c[0]) / G));
    const miny = Math.max(0, Math.floor(Math.min(a[1], b[1], c[1]) / G)), maxy = Math.min(H0 / G - 1, Math.ceil(Math.max(a[1], b[1], c[1]) / G));
    const area = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    if (Math.abs(area) < 1e-9) return;
    for (let y = miny; y <= maxy; y++) for (let x = minx; x <= maxx; x++) {
      const px = (x + 0.5) * G, py = (y + 0.5) * G;
      const w0 = ((c[0] - b[0]) * (py - b[1]) - (c[1] - b[1]) * (px - b[0])) / area;
      const w1 = ((a[0] - c[0]) * (py - c[1]) - (a[1] - c[1]) * (px - c[0])) / area;
      const w2 = 1 - w0 - w1;
      if (w0 < -1e-4 || w1 < -1e-4 || w2 < -1e-4) continue;
      const z = w0 * a[2] + w1 * b[2] + w2 * c[2];
      const k = y * (W0 / G) + x;
      if (z > zb[k]) zb[k] = z;
    }
  });
  const visible = (p, q, zp, zq) => {
    let ok = 0;
    for (let i = 1; i < 6; i++) {
      const t = i / 6, x = p[0] + (q[0] - p[0]) * t, y = p[1] + (q[1] - p[1]) * t, z = zp + (zq - zp) * t;
      const best = zb[Math.floor(y / G) * (W0 / G) + Math.floor(x / G)] ?? -Infinity;
      if (z >= best - 0.06) ok++;
    }
    return ok >= 3;
  };
  for (const [p, q, kind, zp, zq] of lines) if (visible(p, q, zp, zq)) add(g.line(p[0], p[1], q[0], q[1], kind === 'crease' ? { strokeWidth: 0.6, roughness: 0.6 } : {}), kind === 'crease' ? 'sk sk-light' : 'sk');
  svg('suzanne-sketch', 420, 400, 'Pencil sketch of the Suzanne test mesh',
    `Silhouette and crease edges of the same 507-vertex mesh the renderer uses, drawn with a hand-drawn line. Generated from assets/mesh/hero-mesh.json.`, out);
}

/* 2. Perspective projection --------------------------------------------------------- */
{
  const { g, out, add } = sketch(23);
  const scr = ([x, y, z]) => [40 + z * 150 + x * 38, 190 - y * 78 + x * 28];
  const eye = scr([0, 0, 0]);
  const plane = [[-0.85, 0.85, 1], [0.85, 0.85, 1], [0.85, -0.85, 1], [-0.85, -0.85, 1]].map(scr);
  const tri = [[-0.6, 1.25, 2.5], [1.1, 0.5, 2.5], [0.15, -1.1, 2.5]];
  const triS = tri.map(scr);
  const proj = tri.map(([x, y, z]) => scr([x / z, y / z, 1]));
  add(g.polygon(plane, { strokeWidth: 1.1 }));
  add(g.polygon(triS, { strokeWidth: 1.4 }));
  for (const t of triS) add(g.line(eye[0], eye[1], t[0], t[1], { strokeWidth: 0.7, strokeLineDash: [5, 5], roughness: 0.5 }), 'sk sk-light sk-dash');
  add(g.polygon(proj, { strokeWidth: 1.4 }), 'sk sk-blue');
  for (const p of proj) add(g.circle(p[0], p[1], 5, { strokeWidth: 1, fill: 'currentColor', fillStyle: 'solid' }), 'sk sk-blue');
  add(g.circle(eye[0], eye[1], 9, { fill: 'currentColor', fillStyle: 'solid' }));
  // z axis
  add(g.line(eye[0], eye[1], scr([0, 0, 3.15])[0], scr([0, 0, 3.15])[1], { strokeWidth: 0.6, roughness: 0.4 }), 'sk sk-light');
  const zEnd = scr([0, 0, 3.15]);
  add(g.linearPath([[zEnd[0] - 9, zEnd[1] - 5], zEnd, [zEnd[0] - 9, zEnd[1] + 5]], { strokeWidth: 0.8 }), 'sk sk-light');
  out.push(label(eye[0] - 8, eye[1] + 26, 'eye'));
  out.push(label(plane[3][0] - 6, plane[3][1] + 26, 'near plane, z = 1'));
  out.push(label(triS[2][0] + 14, triS[2][1] + 20, 'triangle at z = 2.5'));
  out.push(label(zEnd[0] + 8, zEnd[1] + 18, 'z'));
  out.push(label(plane[0][0] - 4, plane[0][1] - 34, 'x′ = x / z', 'sk-label sk-blue-t'));
  out.push(label(plane[0][0] - 4, plane[0][1] - 12, 'y′ = y / z', 'sk-label sk-blue-t'));
  svg('projection', 640, 340, 'Sketch of the perspective divide',
    'An eye at the origin, a near plane at z = 1 and a triangle at z = 2.5. Dashed rays from the eye pass through the plane; the blue triangle on the plane is the original divided by its depth.', out);
}

/* 4. Velocity Verlet order of operations ------------------------------------------- */
{
  const { g, out, add } = sketch(47);
  const t0 = 110, t1 = 470, y = 150;
  add(g.line(50, y, 560, y, { strokeWidth: 1 }));
  for (const t of [t0, t1]) add(g.line(t, y - 8, t, y + 8, { strokeWidth: 1.2 }));
  out.push(label(t0, y + 30, 't', 'sk-label', 'middle'));
  out.push(label(t1, y + 30, 't + Δt', 'sk-label', 'middle'));
  // the particle's path
  const arc = [[t0, 110], [200, 82], [290, 72], [390, 78], [t1, 98]];
  add(g.curve(arc, { strokeWidth: 1.1, strokeLineDash: [4, 4], roughness: 0.4 }), 'sk sk-light sk-dash');
  add(g.circle(t0, 110, 12, { fill: 'currentColor', fillStyle: 'solid' }));
  add(g.circle(t1, 98, 12, { fill: 'currentColor', fillStyle: 'solid' }), 'sk sk-blue');
  // steps
  const step = (n, x, yy, text, cls) => {
    add(g.circle(x, yy, 22, { strokeWidth: 1 }), cls);
    out.push(label(x, yy + 5, String(n), 'sk-num', 'middle'));
    out.push(label(x + 18, yy + 5, text, `sk-label ${cls.includes('blue') ? 'sk-blue-t' : cls.includes('red') ? 'sk-red-t' : ''}`));
  };
  step(1, 40, 34, 'x += vΔt + ½aΔt²', 'sk');
  step(2, 350, 34, 'a ← gravity(x)', 'sk sk-blue');
  step(3, 150, 214, 'v += ½(a_old + a_new)Δt', 'sk sk-red');
  add(g.curve([[120, 52], [130, 80], [118, 100]], { strokeWidth: 0.9 }), 'sk sk-light');
  add(g.curve([[420, 52], [450, 70], [462, 86]], { strokeWidth: 0.9 }), 'sk sk-light');
  svg('verlet', 600, 240, 'Order of operations in one velocity Verlet step',
    'A timeline from t to t plus delta t. Step 1 moves the position with the old velocity and acceleration, step 2 recomputes the acceleration at the new position, step 3 updates the velocity with the average of the old and new accelerations.', out);
}

/* 5. Arrows and frames (plain marks) ------------------------------------------------ */
{
  const arrows = {
    'arrow-curve': [[[10, 60], [40, 20], [90, 14], [130, 34]], [[118, 18], [130, 34], [112, 42]]],
    'arrow-down': [[[30, 8], [22, 40], [34, 78], [28, 104]], [[16, 90], [28, 104], [40, 88]]],
    'arrow-loop': [[[8, 70], [40, 30], [70, 50], [50, 76], [34, 52], [80, 18], [138, 30]], [[124, 16], [138, 30], [122, 40]]],
  };
  Object.entries(arrows).forEach(([name, [body, head]], i) => {
    const { g, out, add } = sketch(60 + i, { strokeWidth: 1.6, roughness: 1.2 });
    add(g.curve(body));
    add(g.linearPath(head));
    const xs = [...body, ...head].map((p) => p[0]), ys = [...body, ...head].map((p) => p[1]);
    svg(name, Math.max(...xs) + 10, Math.max(...ys) + 10, 'Hand-drawn arrow', 'Decorative.', out.map((p) => p.replace('<path', '<path vector-effect="non-scaling-stroke"')));
  });
  for (let i = 0; i < 3; i++) {
    const { g, out, add } = sketch(80 + i, { strokeWidth: 1.2, roughness: 1.4, bowing: 2 });
    add(g.rectangle(4, 4, 392, 292));
    const s = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300" preserveAspectRatio="none" aria-hidden="true">${out.join('').replaceAll('<path', '<path vector-effect="non-scaling-stroke" stroke="#1B1E21" stroke-opacity=".55"').replace(/stroke="currentColor"/g, '')}</svg>`;
    writeFileSync(path.join(OUT, `frame-${i + 1}.svg`), s);
    console.log(`frame-${i + 1}.svg`.padEnd(24), (s.length / 1024).toFixed(1), 'KB');
  }
}


/* 6. Article sketches (illustrations, see the header) ------------------------------- */
const arrowHead = (g, add, [x, y], ang, size = 10, cls = 'sk') => {
  const a1 = ang + Math.PI * 0.82, a2 = ang - Math.PI * 0.82;
  add(g.linearPath([[x + size * Math.cos(a1), y + size * Math.sin(a1)], [x, y], [x + size * Math.cos(a2), y + size * Math.sin(a2)]], { strokeWidth: 1.2, roughness: 0.6 }), cls);
};

/* 6a. Part I: a double slit and a timeline */
{
  const { g, out, add } = sketch(131, { roughness: 1 });
  // source and the waves leaving it
  add(g.circle(34, 110, 14, { fill: 'currentColor', fillStyle: 'solid' }));
  for (const rr of [28, 50, 72]) add(g.arc(34, 110, rr * 2, rr * 2, -0.55, 0.55, false, { strokeWidth: 0.9, roughness: 0.6 }), 'sk sk-light');
  // barrier with two slits
  for (const [y0, y1] of [[30, 92], [102, 118], [128, 190]]) add(g.line(130, y0, 130, y1, { strokeWidth: 2.2, roughness: 0.5 }));
  // circular waves from each slit
  for (const sy of [97, 123]) for (const rr of [20, 40, 60, 80, 100, 120]) {
    add(g.arc(130, sy, rr * 2, rr * 2, -0.72, 0.72, false, { strokeWidth: 0.8, roughness: 0.5 }), 'sk sk-blue');
  }
  // screen and the pattern on it: I(d) = cos²(πd/24) · sinc²(πd/72)
  add(g.line(330, 26, 330, 194, { strokeWidth: 1.6 }));
  const pts = [];
  for (let y = 30; y <= 190; y += 1.5) {
    const d = y - 110, u = (Math.PI * d) / 72;
    const env = Math.abs(u) < 1e-6 ? 1 : (Math.sin(u) / u) ** 2;
    pts.push([338 + 74 * Math.cos((Math.PI * d) / 24) ** 2 * env, y]);
  }
  add(g.curve(pts, { strokeWidth: 1.3, roughness: 0.3 }), 'sk sk-red');
  out.push(label(34, 146, 'light', 'sk-num', 'middle'));
  out.push(label(130, 20, 'two slits', 'sk-num', 'middle'));
  out.push(label(330, 18, 'screen', 'sk-num', 'middle'));
  out.push(label(372, 210, 'bright and dark bands', 'sk-num', 'middle'));
  out.push(label(440, 82, 'wave?'));
  out.push(label(440, 112, 'particle?'));
  out.push(label(440, 142, 'yes.', 'sk-label sk-red-t'));
  // timeline
  const Y = 270;
  add(g.line(20, Y, 586, Y, { strokeWidth: 1.1 }));
  add(g.line(100, Y - 9, 108, Y + 9, { strokeWidth: 1 }), 'sk');
  add(g.line(108, Y - 9, 116, Y + 9, { strokeWidth: 1 }), 'sk');
  arrowHead(g, add, [588, Y], 0, 10);
  const marks = [[56, ['Newton', 'Huygens'], '1690s'], [168, ['Planck'], '1900'], [262, ['Einstein'], '1905'], [352, ['Bohr'], '1913'], [440, ['de Broglie'], '1924'], [536, ['Schrödinger'], '1926']];
  marks.forEach(([x, names, year], i) => {
    const last = i === marks.length - 1;
    add(g.line(x, Y - 7, x, Y + 7, { strokeWidth: 1.4, roughness: 0.4 }), last ? 'sk sk-red' : 'sk');
    const lift = i % 2 === 0 && i > 0 ? 24 : 0; // alternate rows so neighbours never touch
    names.forEach((nm, k) => out.push(label(x, Y - 14 - lift - (names.length - 1 - k) * 22, nm, last ? 'sk-label sk-red-t' : 'sk-label', 'middle')));
    out.push(label(x, Y + 26, year, 'sk-num', 'middle'));
  });
  svg('article-slits', 600, 310, 'Sketch of the double slit and a timeline',
    'Light from a source passes through two slits and spreads out as two sets of circular waves. On the screen they make bright and dark bands, drawn as a pattern with a tall middle peak. Beside it: wave? particle? yes. Below, a timeline: Newton and Huygens in the 1690s, Planck 1900, Einstein 1905, Bohr 1913, de Broglie 1924 and Schrödinger 1926.', out, 'sketch-draw');
}

/* 6b. Part II: a sine wave becomes ψ, an arrow turning in the complex plane */
{
  const { g, out, add } = sketch(149, { roughness: 0.9 });
  const Y = 150, X0 = 26, L = 116; // wavelength in px
  add(g.line(X0, Y, 262, Y, { strokeWidth: 0.9 }), 'sk sk-light');
  const wave = [];
  for (let x = X0; x <= 258; x += 3) wave.push([x, Y - 58 * Math.sin((2 * Math.PI * (x - X0)) / L)]);
  add(g.curve(wave, { strokeWidth: 1.7, roughness: 0.4 }));
  // amplitude and wavelength marks
  const xp = X0 + L / 4;
  add(g.line(xp, Y - 4, xp, Y - 56, { strokeWidth: 0.8, roughness: 0.3 }), 'sk sk-light');
  arrowHead(g, add, [xp, Y - 56], -Math.PI / 2, 7, 'sk sk-light');
  out.push(label(xp + 5, Y - 30, 'A'));
  add(g.line(X0, Y + 82, X0 + L, Y + 82, { strokeWidth: 0.8, roughness: 0.3 }), 'sk sk-light');
  for (const x of [X0, X0 + L]) add(g.line(x, Y + 74, x, Y + 90, { strokeWidth: 0.8, roughness: 0.3 }), 'sk sk-light');
  out.push(label(X0 + L / 2, Y + 108, 'λ', 'sk-label', 'middle'));
  out.push(label(X0, 50, 'sin(kx): up, down, up'));
  // "let it turn"
  add(g.curve([[276, 130], [300, 112], [326, 112], [348, 128]], { strokeWidth: 1.4, roughness: 1 }));
  arrowHead(g, add, [348, 128], 0.6, 10);
  out.push(label(312, 96, 'let it turn', 'sk-label', 'middle'));
  // complex plane
  const C = [470, 160], R = 74, th = (40 * Math.PI) / 180;
  add(g.line(372, C[1], 572, C[1], { strokeWidth: 1 }));
  add(g.line(C[0], 262, C[0], 58, { strokeWidth: 1 }));
  out.push(label(574, C[1] + 22, 'Re', 'sk-num', 'end'));
  out.push(label(C[0] - 8, 68, 'Im', 'sk-num', 'end'));
  add(g.circle(C[0], C[1], 2 * R, { strokeWidth: 0.8, roughness: 0.6 }), 'sk sk-light');
  const tip = [C[0] + R * Math.cos(th), C[1] - R * Math.sin(th)];
  add(g.line(C[0], C[1], tip[0], tip[1], { strokeWidth: 2 }), 'sk sk-blue');
  arrowHead(g, add, tip, -th, 12, 'sk sk-blue');
  out.push(label(tip[0] + 8, tip[1] - 8, 'ψ', 'sk-label sk-blue-t'));
  // projections of the tip: cos θ on Re, sin θ on Im
  add(g.line(tip[0], tip[1], C[0], tip[1], { strokeWidth: 0.8, strokeLineDash: [4, 4], roughness: 0.3 }), 'sk sk-light sk-dash');
  add(g.line(tip[0], tip[1], tip[0], C[1], { strokeWidth: 0.8, strokeLineDash: [4, 4], roughness: 0.3 }), 'sk sk-light sk-dash');
  // angle and direction of turn
  add(g.arc(C[0], C[1], 46, 46, -th, 0, false, { strokeWidth: 0.9, roughness: 0.4 }));
  out.push(label(C[0] + 28, C[1] - 6, 'θ', 'sk-num'));
  const rr = R + 18;
  add(g.arc(C[0], C[1], 2 * rr, 2 * rr, -1.5, -0.95, false, { strokeWidth: 1.2, roughness: 0.6 }), 'sk sk-red');
  arrowHead(g, add, [C[0] + rr * Math.cos(-1.5), C[1] + rr * Math.sin(-1.5)], -1.5 - Math.PI / 2, 9, 'sk sk-red');
  out.push(`<text class="sk-label" x="292" y="298">ψ = A e<tspan dy="-9" font-size="16">iθ</tspan><tspan dy="9"> = A(cos θ + i sin θ)</tspan></text>`);
  svg('article-psi', 600, 310, 'Sketch of a sine wave turning into psi',
    'On the left, a sine wave with its amplitude A and wavelength lambda marked: sin(kx), up, down, up. An arrow labelled let it turn leads to the complex plane on the right, where psi is an arrow of length A at angle theta, turning anticlockwise around the origin. Dashed lines drop from its tip to the real and imaginary axes. Underneath: psi equals A e to the i theta, equals A times cos theta plus i sin theta.', out, 'sketch-draw');
}

/* 6c. Agent Cats: a cat with a question, and its room under the menu bar */
{
  const { g, out, add } = sketch(167, { roughness: 1.1 });
  // the cat
  add(g.ellipse(104, 252, 116, 84, { strokeWidth: 1.5 }));
  add(g.circle(100, 180, 78, { strokeWidth: 1.5 }));
  add(g.linearPath([[70, 160], [76, 124], [96, 144]], { strokeWidth: 1.5 }));
  add(g.linearPath([[106, 143], [128, 124], [132, 162]], { strokeWidth: 1.5 }));
  for (const x of [86, 114]) add(g.circle(x, 176, 7, { fill: 'currentColor', fillStyle: 'solid', roughness: 0.4 }));
  add(g.linearPath([[96, 190], [100, 194], [104, 190]], { strokeWidth: 1.1, roughness: 0.4 }));
  for (const [y0, y1] of [[188, 182], [194, 196]]) {
    add(g.line(78, y0, 48, y1, { strokeWidth: 0.8, roughness: 0.5 }), 'sk sk-light');
    add(g.line(122, y0, 152, y1, { strokeWidth: 0.8, roughness: 0.5 }), 'sk sk-light');
  }
  add(g.curve([[158, 268], [190, 252], [196, 218], [182, 198]], { strokeWidth: 1.5 }));
  // the arm holding the bubble up
  add(g.curve([[138, 226], [158, 196], [176, 160]], { strokeWidth: 1.5 }));
  add(g.circle(178, 156, 14, { strokeWidth: 1.3 }));
  // speech bubble with the three choices
  add(g.rectangle(168, 28, 268, 112, { strokeWidth: 1.4 }));
  add(g.linearPath([[196, 140], [184, 152], [222, 140]], { strokeWidth: 1.3 }));
  out.push(label(302, 62, 'I want to run', 'sk-label', 'middle'));
  out.push(label(302, 86, 'the test suite', 'sk-label', 'middle'));
  add(g.rectangle(182, 102, 70, 28, { strokeWidth: 1.2 }), 'sk sk-blue');
  out.push(label(217, 122, 'Allow', 'sk-label sk-blue-t', 'middle'));
  add(g.rectangle(262, 102, 62, 28, { strokeWidth: 1.2 }), 'sk sk-red');
  out.push(label(293, 122, 'Deny', 'sk-label sk-red-t', 'middle'));
  add(g.rectangle(334, 102, 90, 28, { strokeWidth: 0.9 }), 'sk sk-light');
  out.push(label(379, 120, 'In terminal', 'sk-num', 'middle'));
  // the room under the menu bar
  add(g.rectangle(458, 30, 136, 20, { strokeWidth: 1.1 }));
  for (const x of [470, 482, 494]) add(g.line(x, 40, x + 6, 40, { strokeWidth: 1, roughness: 0.3 }), 'sk sk-light');
  add(g.circle(566, 41, 10, { strokeWidth: 1, roughness: 0.4 }));
  add(g.linearPath([[562, 37], [563, 32], [566, 36], [569, 32], [570, 37]], { strokeWidth: 0.8, roughness: 0.3 }));
  out.push(label(594, 22, 'menu bar', 'sk-num', 'end'));
  add(g.rectangle(470, 60, 124, 112, { strokeWidth: 1.2 }));
  add(g.line(476, 150, 588, 150, { strokeWidth: 0.9, roughness: 0.5 }), 'sk sk-light');
  const kitten = (x, extra) => {
    add(g.ellipse(x, 140, 22, 18, { strokeWidth: 1, roughness: 0.6 }));
    add(g.circle(x, 124, 16, { strokeWidth: 1, roughness: 0.6 }));
    add(g.linearPath([[x - 7, 120], [x - 6, 113], [x - 2, 117]], { strokeWidth: 0.9, roughness: 0.3 }));
    add(g.linearPath([[x + 2, 117], [x + 6, 113], [x + 7, 120]], { strokeWidth: 0.9, roughness: 0.3 }));
    extra?.(x);
  };
  kitten(498, (x) => add(g.linearPath([[x - 7, 113], [x - 7, 105], [x - 3, 109], [x, 103], [x + 3, 109], [x + 7, 105], [x + 7, 113]], { strokeWidth: 0.9, roughness: 0.3 }), 'sk sk-blue'));
  kitten(532, (x) => { add(g.rectangle(x - 6, 80, 22, 18, { strokeWidth: 0.9, roughness: 0.5 }), 'sk sk-red'); out.push(label(x + 5, 95, '!', 'sk-label sk-red-t', 'middle')); });
  kitten(566, (x) => add(g.linearPath([[x - 8, 123], [x - 2, 123], [x + 2, 124], [x + 8, 123]], { strokeWidth: 1.6, roughness: 0.3 })));
  out.push(label(532, 198, 'one cat per session', 'sk-label', 'middle'));
  add(g.curve([[532, 178], [528, 168], [532, 158]], { strokeWidth: 0.8 }), 'sk sk-light');
  svg('article-cats', 610, 300, 'Sketch of Agent Cats',
    'A cat holds up a speech bubble that says: I want to run the test suite, with three buttons under it: Allow, Deny and In terminal. On the right, a small panel hangs under the macOS menu bar from a cat icon. Inside it three small cats sit on a floor, one wearing a crown, one with an exclamation mark above it and one in sunglasses. The label says one cat per session.', out, 'sketch-draw');
}
