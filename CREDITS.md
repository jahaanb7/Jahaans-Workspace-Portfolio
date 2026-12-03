# Credits and asset record

Everything not made for this site, with its source and rights, plus where it is used.
Project media (renders, screenshots, schematics, CAD projections) comes from Jahaan's own repositories.

## Reference images (public domain)

| File | Creator | Source | Rights | Used in |
| --- | --- | --- | --- | --- |
| `assets/images/ref-galileo-moon.webp` | Galileo Galilei, *Sidereus Nuncius*, 1610 | [Wikimedia Commons: Sidereus_Nuncius_half_moon.jpg](https://commons.wikimedia.org/wiki/File:Sidereus_Nuncius_half_moon.jpg) | Public domain | Opening, labelled as a reference, not Jahaan's drawing |
| `assets/images/ref-goddard-1926.webp` | Photo: Esther C. Goddard, 8 March 1926 (Great Images in NASA) | [Wikimedia Commons: Goddard_and_Rocket.jpg](https://commons.wikimedia.org/wiki/File:Goddard_and_Rocket.jpg) | Public domain | Not placed in the current layout (kept for later) |

Downloaded once, resized and converted to WebP. `Galileo_moon_phases.jpg` (Commons, public domain) was also downloaded but is not used yet.

## Generated on this site (no third-party content)

| File | How it is made |
| --- | --- |
| `assets/sketches/suzanne-sketch.svg` | `tools/make-sketches.mjs`: silhouette and crease edges of `assets/mesh/hero-mesh.json`, drawn with Rough.js |
| `assets/sketches/projection.svg`, `verlet.svg`, `arrow-*.svg`, `frame-*.svg` | `tools/make-sketches.mjs` (fixed seeds, so output is stable) |
| `assets/sketches/article-slits.svg`, `article-psi.svg`, `article-cats.svg` | `tools/make-sketches.mjs`: hand-drawn illustrations for the Articles pages (fixed seeds) |
| `assets/mesh/orion-concept.json` | `tools/make_orion_concept.py`: Jahaan's Orion CAD STLs (nose cone revolved from its measured profile; others simplified) plus planned parts modelled as simple solids and flagged `planned` |
| `assets/images/hero-orion.png`, `orion-exploded-wide.webp`, `orion-exploded-tall.webp` | `tools/render-orion-frame.mjs` (js/orion-core.js) from that mesh |
| `assets/images/orion-concept.webp`, `orion-concept-sketch.webp`, `og-orion.jpg` | `tools/render-orion-sketch.py` with the sketch-to-3d engine in `js/sketch/` |
| `assets/images/orion-sch-*.webp` | `tools/make_orion_schematics.py`: Jahaan's KiCad sheets from the Orion repository, exported to SVG, recoloured and cropped (title block removed) |

## Code and fonts

| Item | Licence | Location |
| --- | --- | --- |
| Rough.js 4.6.6 (Preet Shihn) | MIT | `tools/vendor/` (build time only) |
| Rough Notation 0.5.1 (Preet Shihn) | MIT | `assets/vendor/` |
| three.js r180 (min builds and five addons: RoomEnvironment, Pass, LineMaterial, LineSegments2, LineSegmentsGeometry) | MIT, `assets/vendor/three-r180/LICENSE.txt` | `assets/vendor/three-r180/` |
| sketch-to-3d engine (marker v1 look: `sketch.js`, `stage.js`, `player.js`) | MIT (sketch-to-3d contributors), `js/sketch/LICENSE.txt`; `stage.js` without file loaders, `player.js` with an off-screen pause and keyboard turning | `js/sketch/` |
| GSAP 3.12.5 and ScrollTrigger | GreenSock standard licence | `assets/vendor/` |
| Lenis 1.1.20 | MIT (darkroom.engineering), `assets/vendor/lenis-LICENSE.txt` | `assets/vendor/` |
| BlurText and Magnet effects | Adapted from react-bits (MIT, David Haz), rebuilt in vanilla JS on GSAP | `js/motion.js` |
| Bricolage Grotesque | SIL OFL 1.1 | `assets/fonts/` (`OFL-bricolage.txt`) |
| Newsreader (text cut, plus display roman and italic instanced at opsz 60 from [google/fonts](https://github.com/google/fonts/tree/main/ofl/newsreader)) | SIL OFL 1.1 (`OFL-newsreader.txt`) | `assets/fonts/` |
| Caveat | SIL OFL 1.1 | `assets/fonts/` (`OFL-caveat.txt`) |
| Suzanne mesh | Blender Foundation test model | via the Rasterix repository |

The print-pile interaction is an original re-implementation of the idea in Codrops' StackMotionHoverEffects; no code or artwork from that demo is included.

## Design references (rules, not assets)

| Source | What it informed |
| --- | --- |
| [vercel-labs/web-interface-guidelines](https://github.com/vercel-labs/web-interface-guidelines) (Vercel Web Interface Guidelines) | Accessibility, focus, targets, motion and typography rules; see `DESIGN.md` |
| [VoltAgent/awesome-design-md](https://github.com/VoltAgent/awesome-design-md) | The `DESIGN.md` format (Google Stitch): tokens in front matter, then rules. No design was copied |
