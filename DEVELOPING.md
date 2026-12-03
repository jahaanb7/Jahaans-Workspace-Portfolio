# Developing the portfolio

A static portfolio written in HTML, CSS and plain JavaScript. There is no framework, no bundler and no backend.

## Preview locally

ES modules need a real server; opening `index.html` as a file shows the static version only.

```bash
python3 -m http.server 8000
# open http://localhost:8000
```

## Layout

```
index.html                  The scratchbook. Blocks between <!-- catalogue:* --> markers are generated.
style.css                   All styles. Colour, type, spacing and motion tokens are in :root at the top.
js/site.js                  Menu, section highlight, schematic tabs, tool picker and matrix (plain script).
js/main.js                  Module entry: starts the figures, print pile and sketch draw-on; lazy-loads the scratchbook, Rough Notation and motion.
js/raster-core.js           The rasterizer used by Fig. 1 and Fig. 2 (no DOM; also runs in Node).
js/raster-study.js          Opening figure: sketch → wireframe → shaded intro, controls, pausing, fallbacks.
js/pipeline.js              Rasterix pipeline stages; fluid frame slider and contact sheet.
js/notebook.js              Scratchbook: own page-turn engine (spreads / top-bound pad), contents, list view, keys, drag, swipe.
js/workbench.js             Line studies plot in and note underlines (not used on the page right now).
js/hero.js, orion-core.js   The opening: the Orion concept model printed live as a dither (2D canvas, no WebGL).
js/orion-model.js           The concept model as a three.js object (used by the sketch and its stills).
js/orion-sketch.js          Orion 01: marker sketch that draws itself, then wipes to the render (three.js).
js/orion-explode.js         Orion 02: exploded view on orion-core: scroll or slider, numbered labels, notes, orbit.
js/orion-sheets.js          Orion 03: schematic sheets: one at a time, marker/note links, full-size dialog.
js/sketch/                  The sketch-to-3d engine (MIT), copied from the skill; stage.js minus the file loaders.
js/sketch-draw.js           Sketches with the class sketch-draw draw themselves on when seen.
js/fan.js                   The Rasterix print pile.
js/motion.js                Scroll motion for tablets and desktops (GSAP + ScrollTrigger).
projects/*.html             Case studies for Rasterix and the fluid simulation.
data/projects.json          Project facts: title, question, status, milestone, next step, links.
data/experiments.json       Scratchbook pages per project: layout, figure, sketch, observation, open question, tools.
data/skills.json            Methods and instruments: tool groups and the tool-by-project matrix.
data/notes.json             Articles: one scratchbook spread each (summary, links, sketch).
assets/drawings/*.svg       Drawing sheets, inlined into index.html by the catalogue script.
assets/sketches/*.svg       Rough.js sketches, inlined the same way.
assets/vendor/              GSAP 3.12.5, ScrollTrigger, Lenis, Rough Notation 0.5.1, three.js r180 (three-r180/: min builds
                            plus the five addons the sketch needs), each with its licence. index.html maps `three`
                            and `three/addons/` with an import map; its CSP hash is in the meta tag.
tools/build-catalogue.mjs   Writes status slips, drawings and the scratchbook (experiments and articles) into index.html.
tools/stl_to_drawing.py     STL loading (and edge projection) shared by the Python tools (needs numpy).
tools/make_orion_concept.py Orion concept model: CAD STLs plus planned TVC parts -> assets/mesh/orion-concept.json.
tools/make_orion_schematics.py  KiCad SVG exports -> restyled orion-sch-*.webp and data/orion-sch-refs.json.
tools/render-orion-sketch.py    Stills of the sketch (orion-concept*.webp, og-orion.jpg) with the page's own code.
tools/render-orion-frame.mjs    Dithered Orion frames: hero-orion.png and the exploded-view stills.
tools/make-sketches.mjs     Draws assets/sketches/*.svg with Rough.js (vendored in tools/vendor/, fixed seeds).
DESIGN.md                   The design system: tokens, components, motion and interface rules. Read this first.
DESIGN_DIRECTION.md         Story, references and asset map for this version (DESIGN_BRIEF.md is the previous one).
CREDITS.md                  Asset record: sources, rights, placement.
```

## Where to edit things

| To change | Edit | Then |
|---|---|---|
| A project's status, milestone, next step or links | `data/projects.json` | `node tools/build-catalogue.mjs` |
| A scratchbook page (layout, figure, sketch, observation, note) | `data/experiments.json` | same |
| Add a notebook page | add an entry with a `projectId` that exists in `projects.json` | same |
| Skills and the tool matrix | `data/skills.json` (list only projects whose repository shows the tool) | same |
| An article (Articles pages in the scratchbook) | `data/notes.json`; its sketch in `tools/make-sketches.mjs` | same |
| Featured project figures and captions | `index.html` directly | — |
| A sketch | `tools/make-sketches.mjs` | `node tools/make-sketches.mjs`, then the catalogue script |
| Drawing sheets | the SVG in `assets/drawings/` | `node tools/build-catalogue.mjs` |
| Orion parts (names, planned flag, explode offsets, notes) or schematic notes and callouts | `data/orion.json` | see "Regenerate Orion" below if parts or offsets changed; otherwise `node tools/build-catalogue.mjs` |
| Motion timing | `--dur-*` and `--ease-*` in `style.css`; `MOTION` in `js/motion.js`; `TURN_MS` in `js/notebook.js` | — |
| Colours and type | tokens at the top of `style.css` | — |

Allowed statuses: `Working prototype`, `In progress`, `Planned`, `Archived`. Only write what has actually happened, and never fill `updatedAt` with today's date.

`node tools/build-catalogue.mjs --check` exits with an error if `index.html` is out of date.

## How the interactive parts degrade

- **No JavaScript:** every figure shows a static image, the prints sit side by side, the scratchbook shows its list view. Orion shows the concept render, the exploded still with numbers and the full part list, and all five schematic sheets one after another (each links to its full-size image).
- **Reduced motion:** no scroll motion, pinning, plotting or opening sequence; article sketches are shown finished; the scratchbook changes pages instantly. Orion keeps the still render and the static exploded view with its list; sheets still switch.
- **Tablets (768 to 1023 px):** no scroll-linked motion; line studies still plot in when seen.
- **Phones:** no scroll motion; every button, slider and tab works. Orion under 760 px: still render, tall exploded still with numbers and the list (no three.js is loaded).
- **Orion on tablets (760 to 1023 px):** live sketch; exploded view driven by a slider instead of scroll.
- **Scratchbook:** two-page spreads from 760 px of stage width (leaf turns on the spine), a top-bound pad below that. Page height follows the longest entry.

## Regenerate Orion

Needs a clone of the Orion repository, numpy, Chrome with Playwright for Python, cwebp, rsvg-convert and ImageMagick.

```bash
# 1. the concept model (after changing parts or explode offsets in data/orion.json)
python3 tools/make_orion_concept.py <path-to-Orion-repo>
# 2. the dithered frames: opening fallback, and the exploded stills with their marker positions
node tools/render-orion-frame.mjs
W=700 H=300 TILT=-1.47 ANCHORS=data/orion-explode-anchors.json node tools/render-orion-frame.mjs /tmp/w.png paper
W=380 H=760 TILT=-0.12 ANCHORS=data/orion-explode-anchors-tall.json node tools/render-orion-frame.mjs /tmp/t.png paper
cwebp -lossless -z 9 /tmp/w.png -o assets/images/orion-exploded-wide.webp
cwebp -lossless -z 9 /tmp/t.png -o assets/images/orion-exploded-tall.webp
# 3. the sketch stills and the link-preview image
python3 tools/render-orion-sketch.py
# 4. schematics: export each sheet with KiCad's SVG export (default colours) into one folder, then
python3 tools/make_orion_schematics.py <folder of SVG exports>
node tools/build-catalogue.mjs
```

Parts with `"planned": true` are modelled in `make_orion_concept.py` and must not have a CAD source; the catalogue script and the generator both refuse a mismatch. Keep `POSE` in `js/orion-explode.js` and the `paper` pose in `render-orion-frame.mjs` in step so the stills match the live view.

## Refresh GitHub metadata

```bash
node tools/refresh-github.mjs
# optional, for a higher rate limit:
GITHUB_TOKEN=... node tools/refresh-github.mjs
```

The script only fetches repositories named in `projects.json`. It never edits editorial text. If a repository is missing or the API fails, the previous cache entry is kept. The token is read from the environment and is never printed or saved.

## Replace an image

Put the new file in `assets/images/` (WebP, around 1,200 to 1,600 px wide), update `image`, `imageWidth`, `imageHeight` and `imageAlt` in the JSON, and rerun the catalogue script. Case-study pages reference images directly in their HTML.

If you change the Rasterix mesh or pose, run `node tools/render-hero-frame.mjs`; for the opening's Orion frame, `node tools/render-orion-frame.mjs`.

## Deploy

The live site is **https://jahaanbhavsar.vercel.app**, hosted on Vercel's free Hobby plan (project `jahaan-portfolio-preview`). There is no build step; Vercel serves the folder as-is, minus what `.vercelignore` lists.

- Deploy by hand: `vercel --prod` from this folder.
- With the GitHub repo connected in Vercel, every push to `main` deploys to production and other branches get preview URLs.
- The old GitHub Pages address serves only a redirect, from the `gh-pages` branch. Leave `main` out of Pages.
- If the domain ever changes, update `og:url`, `og:image` and `canonical` in `index.html` and `projects/*.html`, plus `sitemap.xml` and `robots.txt`.

## Credits

See CREDITS.md. In short: Bricolage Grotesque, Newsreader and Caveat (SIL OFL); Rough.js and Rough Notation (MIT); GSAP and ScrollTrigger (standard GSAP licence); the Galileo (1610) image is public domain; the hero mesh is Blender's Suzanne.
