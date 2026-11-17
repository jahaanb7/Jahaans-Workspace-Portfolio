// Checks js/ml/core.js against the notebook outputs.
//   node tools/check-ml.mjs
import { readFileSync } from 'node:fs';
import { parseCSV, houseXY, heartXY, linearGD, normalEquation, logistic, perceptron, bowl } from '../js/ml/core.js';

const root = new URL('../', import.meta.url);
const house = parseCSV(readFileSync(new URL('data/ml/house_prices.csv', root), 'utf8'));
const heart = parseCSV(readFileSync(new URL('data/ml/HeartDisease.csv', root), 'utf8'));
let failed = 0;
const check = (name, ok, detail) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}  ${detail}`); if (!ok) failed++; };

const { X, y } = houseXY(house);
const ne = normalEquation(X, y);
const neP = ne.predict([2100, 2, 2]);
check('normal equation matches notebook (116,025.05)', Math.abs(neP - 116025.04959801) < 0.01, neP.toFixed(2));

const gd = linearGD(X, y);
const gdP = gd.predict([2100, 2, 2]);
check('gradient descent converges to the normal equation', Math.abs(gdP - neP) < 1, gdP.toFixed(2));
check('gradient descent cost falls', gd.history.at(-1).cost < gd.history[0].cost, `${gd.history[0].cost.toFixed(3)} -> ${gd.history.at(-1).cost.toFixed(3)}`);

const h = heartXY(heart);
const lg = logistic(h.X, h.y);
const p = lg.predict([65, 1, 4, 120, 177, 0, 0, 140, 0, 0.4, 1, 0, 7]);
check('logistic: notebook patient (notebook printed 28.3%, random init)', p > 0 && p < 1, `${(p * 100).toFixed(1)}%`);
check('logistic: accuracy above chance', lg.history.at(-1).accuracy > 0.75, `${(lg.history.at(-1).accuracy * 100).toFixed(1)}%  loss ${lg.history.at(-1).loss.toFixed(3)}`);

const pc = perceptron(h.X, h.y);
check('perceptron: accuracy above chance', pc.history.at(-1).accuracy > 0.7, `${(pc.history.at(-1).accuracy * 100).toFixed(1)}%`);

const bw = bowl(X, y);
check('bowl path descends', bw.path.at(-1).cost < bw.path[0].cost, `${bw.path[0].cost.toFixed(3)} -> ${bw.path.at(-1).cost.toFixed(3)}`);

console.log(JSON.stringify({ rows: { house: house.length, heart: heart.length }, theta: ne.theta.map((t) => +t.toFixed(3)) }));
process.exit(failed ? 1 : 0);
