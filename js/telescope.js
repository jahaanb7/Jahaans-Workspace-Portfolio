// telescope.js: the ATLAS figure. A marker sketch of the dish draws itself on, then wipes to the render.
//
// - The figure's <img> (the finished render) is always there: no JavaScript, reduced motion and phones keep it.
// - On tablets and desktops (760px and wider, touch included) the player (assets/atlas/atlas-player.js, three.js bundled in, about 210 KB
//   gzipped) loads only when the figure is near the viewport, and lays its canvas over the image.
// - The player caps the pixel ratio at 1.5, draws on once the figure is 40% on screen, stops its frame loop
//   off screen and whenever nothing changes, and lets you drag to turn the dish once the render is there.
// - "Draw it again" replays the sketch.

const reduce = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const small = () => matchMedia('(max-width: 759px)').matches;

export function initTelescope(root, { whenNear } = {}) {
  const fig = root?.querySelector('[data-atlas]');
  if (!fig) return;
  if (reduce() || small() || !('IntersectionObserver' in window)) return; // the still stays
  const frame = fig.querySelector('[data-atlas-frame]');
  const replay = fig.querySelector('[data-atlas-replay]');
  const hint = fig.querySelector('[data-atlas-hint]');
  const near = whenNear ?? ((el, fn) => fn());
  near(fig, () => {
    import(new URL('../assets/atlas/atlas-player.js', import.meta.url).href)
      .then((m) => m.mount(frame, {
        onDone() {
          if (replay) replay.hidden = false;
          if (hint) hint.textContent = hint.dataset.done || hint.textContent;
        },
      }))
      .then((player) => {
        if (!player) return;
        fig.classList.add('is-live');
        replay?.addEventListener('click', () => { replay.hidden = true; player.replay(); });
        // switching to reduced motion part-way: jump to the still
        matchMedia('(prefers-reduced-motion: reduce)').addEventListener?.('change', (e) => {
          if (e.matches) { player.destroy(); fig.classList.remove('is-live'); if (replay) replay.hidden = true; }
        });
      })
      .catch((err) => console.warn('atlas unavailable', err));
  });
}
