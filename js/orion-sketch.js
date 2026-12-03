// orion-sketch.js: the concept sketch. A marker sketch of the Orion concept model draws itself on, then
// wipes to the 3D render (the sketch-to-3d engine in js/sketch/, on the vendored three.js r180).
//
// - Loads only near the viewport, on screens 760 px and wider, without reduced motion. Everywhere
//   else the still render in the markup stays (tools/render-orion-sketch.py makes it with this code).
// - Draws on when 40% visible; drag or arrow keys turn it; "Replay" draws it again.
// - Stops drawing while off screen.
import { buildOrion } from './orion-model.js';

// paper and ink from the palette (style.css): navy ink, a steel-grey shade, on the light paper sheet
export const PALETTE = { ground: '#F0F0F0', shade: '#C9D3DD', ink: '#1B3A57' };
// the view: the rocket lies across a wide frame, leaning up to the right, with the airframe cut away
// over the gimbal and the avionics bay so the planned parts show
export const MODEL = { lean: -1.2, face: 0.663, cutaway: { angle: -1.57, half: 1.2, windows: [[-1, 128], [482, 648]] } };
export const STAGE = { pal: 'orion', studio: PALETTE.ground, fit: 0.86, az: 38, el: 24 };

export async function registerPalette() {
  const { PALETTES } = await import('./sketch/stage.js');
  PALETTES.orion = PALETTE;
}

export async function initOrionSketch(root) {
  const stage = root.querySelector('[data-sketch-stage]');
  const replay = root.querySelector('[data-sketch-replay]');
  const meshUrl = root.dataset.mesh;
  await registerPalette();
  const [{ mount }, data] = await Promise.all([
    import('./sketch/player.js'),
    fetch(meshUrl).then((r) => { if (!r.ok) throw new Error(`mesh ${r.status}`); return r.json(); }),
  ]);
  const player = await mount(stage, {
    ...STAGE, play: 'view', end: 'spin',
    object: (THREE) => buildOrion(THREE, data, MODEL),
    label: stage.dataset.label,
  });
  if (!player) { root.classList.add('is-static'); return null; }
  root.classList.add('is-live');
  const canvas = stage.querySelector('canvas');
  canvas.tabIndex = 0;
  canvas.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { player.turn(e.key === 'ArrowLeft' ? 12 : -12); e.preventDefault(); }
  });
  if (replay) {
    replay.hidden = false;
    replay.addEventListener('click', () => player.replay());
  }
  return player;
}
