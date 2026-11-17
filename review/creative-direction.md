# Creative direction: ML track and scratchbook rebuild

Scope: the ML model pages, the horizontal 3D track (home + each model page), and the replacement for the static notebook in `index.html` (section `#notebook`, lines ~529-792). Written against the repo as it stands (`DESIGN.md`, `DESIGN_DIRECTION.md`, `index.html`). Nothing in the repo was edited.

## 1. Creative concept

The site becomes a physical desk: a workbench of loose sheets, not a page of sections. Each ML model is a sheet of graph paper with its derivation pencilled on, the equation, the plot, and the code printout taped down at slightly wrong angles. The horizontal track is a stack of those sheets dealt across a table in perspective, so scrolling down deals them out and scrolling back gathers them up. Nothing is perfectly aligned: tape sits a few degrees off, one print overhangs the edge, a pin holds a corner. The honesty rules from `DESIGN.md` carry over unchanged. Every model card states its status and what the repo actually contains, and nothing is shown that has not run.

## 2. References (5 to 8)

Verification note: Mobbin's public pages returned no content to the headless browser (39 bytes of HTML on `mobbin.com/`, empty `/discover`), and no Mobbin pattern pages appeared in search, so no Mobbin reference is used below. Awwwards list pages timed out. The Awwwards and Codrops URLs below come from search results. I did not open them, so treat each pattern as a claim to check in a browser before copying anything.

1. **Codrops, "Exploring 3D Image Rotations on Scroll"**, https://tympanus.net/codrops/?p=116660
   Pattern: a wrapper with `perspective` around each item, with `rotateY` scrubbed by ScrollTrigger (`scrub: true`). This is the 3D mechanism for the track. Take the wrapper-perspective structure, not its visual style.

2. **Jairus Joer, "Delightful animations I: gallery"**, https://jairusjoer-com.pages.dev/archive/aggregata/delightful-animations-i-gallery
   Pattern: a horizontal gallery moved by a tween, with per-item motion driven by ScrollTrigger's `containerAnimation`. Use it for the track's x-translation, pinned by ScrollTrigger.

3. **Codrops, "Sketching the impossible: a 3D portfolio built without a single 3D model"** (June 2026), https://tympanus.net/codrops/2026/06/11/sketching-the-impossible-a-3d-portfolio-built-without-a-single-3d-model/
   Pattern: a 3D-looking portfolio built from flat drawn elements with depth from transforms, not a 3D engine. Supports the decision to stay in CSS 3D.

4. **Awwwards, "Miranda: paper portfolio"** (Site of the Month, Nov 2021), https://www.awwwards.com/niccolo-miranda-paperfolio-wins-sotm-november-2021.html
   Pattern: paper as the whole visual system, with a torn-paper transition on the menu. Use the paper-as-structure idea. Do not copy its illustration style.

5. **Awwwards, "Mr. Pandas Paper Portfolio"**, https://www.awwwards.com/sites/mr-pandas-paper-portfolio
   Pattern: notebook paper and hand-drawn marks as a nostalgic frame, with hand-placed elements. Use it as a warning as much as a reference: it is cute, and the track must stay professional.

6. **Tuts+, "Horizontal scrolling card UI with Flexbox and CSS Grid"**, https://webdesign.tutsplus.com/horizontal-scrolling-card-ui-flexbox-and-css-grid--cms-41922t
   Pattern: a native horizontal scroll container with CSS scroll-snap, no JavaScript. Use it for the reduced-motion and touch fallback, which must work without GSAP.

7. **Framer Marketplace, "Scroll Stack Cards"**, https://www.framer.com/marketplace/components/scroll-stack-cards/
   Pattern: each card lands on top of the previous one as you scroll, with layered depth. Use the stacking idea for the "dealt" state of the track. Do not use the component; it is Framer-only.

8. **Codrops, "Sticky Grid Scroll: a scroll-driven animated grid"** (March 2026), https://tympanus.net/codrops/2026/03/02/sticky-grid-scroll-building-a-scroll-driven-animated-grid/
   Pattern: a sticky section that holds the viewport while one scroll range drives many items. Use it for the model page's pinned header, where the title stays put while the track runs.

Rejected on purpose: generic Framer and Webflow horizontal-card templates (they look like product carousels), and WebGL galleries (they break the drawings-first rule and add weight).

## 3. Horizontal track: interaction spec

Applies to the ML track on the home page and inside each model page. It is one component, `js/ml-track.js`, with one set of data.

### Geometry (desktop, 1024px and wider, fine pointer)

- Track: one `div.ml-track` with `transform-style: preserve-3d`, inside a `div.ml-stage` with `perspective: 1400px` and `perspective-origin: 50% 40%`. Stage height is `100svh`, pinned by ScrollTrigger.
- Cards: five to six per track (one per model). Each card is about 34vw wide (min 340px, max 480px), aspect about 4:5. Cards overlap by 30 to 40 percent, so the next card covers the edge of the last.
- Rotation: card `i` at offset `d = i - activeIndex` gets `rotateY(d * -16deg)` and `translateZ(-60px * |d|)`. The active card sits at `rotateY(0)`, `translateZ(0)`, on top. The rest fan away from the viewer like a dealt hand on a table.
- Per-card hand offsets: each card has a fixed `--tilt` in ±1.5deg on the Z axis and a `--nudge` of ±6px vertical. These are authored once in the data, never random per load, so the layout is stable and hand-made. This keeps the rule that rotations stay small. The 16deg fan is a 3D angle, a deliberate exception to the 2deg paper rule. Record that exception in `DESIGN.md`.
- Shadows: each card carries the existing `--shadow-sheet` token, with the directional shadow falling toward the viewer's left. Shadow intensity scales with `|d|` so the front card is the darkest.

### On scroll

- Pin: the stage pins for `N * 80vh` of scroll (ScrollTrigger `pin: true`, `scrub: 0.6`). The track translates on X so that card `i` comes to the front at progress `i / (N-1)`.
- Easing: scrub with `scrub: 0.6` for lag. No snapping while scrolling. A snap to the nearest card fires only after the user stops for 200ms (ScrollTrigger `snap` with `duration: 0.4`, `ease: "power2.out"`).
- Each card's rotation and depth are interpolated from the same progress value, so the fan opens and closes continuously.
- Lenis drives the scroll (already present in `js/motion.js`); ScrollTrigger reads the same position.
- At the track's end, the pin releases and the page continues. Nothing is trapped.

### On hover (fine pointer only)

- The hovered card rises: `translateZ(+24px)` and `rotateY` eases toward `0` over 260ms (`--dur-base`), with `ease-out` `cubic-bezier(0.2, 0.7, 0.2, 1)`.
- Neighbours recede by an extra `translateZ(-12px)`. The hovered card's `box-shadow` deepens to `--shadow-sheet-lifted`.
- No hover effects while the track is moving under scroll (`.is-scrolling` class removes hover transforms for 150ms).
- Hover shows the status label and one-line description on the card. It does not swap the card, because the card must be readable without a hover.

### On click or Enter

- A click on a card (or Enter on its focused link) brings it to the front, then the user can open the model page. The first click on the front card opens the page. This avoids the mistaken-open problem on a track that moves under the pointer.
- Arrow keys step through cards (`ArrowLeft`, `ArrowRight`) and move the pin progress by one card. Home and End jump to first and last. Focus follows the active card.

### On drag (fine pointer, mouse)

- Drag across the stage moves the track (pointer events, `pointerdown` / `pointermove` / `pointerup`). The track follows the pointer 1:1 and on release carries velocity: `progress += velocity * 0.00018`, then eases to the nearest card. This is about 40 lines of JS. No inertia library is needed.
- Drag and scroll share one progress value, so scrolling after a drag picks up where the drag left off.

### On touch (phones and tablets, `pointer: coarse`)

- The pin is dropped on phones (below 768px). Instead the track is a native horizontal scroll region: `overflow-x: auto`, `scroll-snap-type: x mandatory`, cards snap one per view, with `touch-action: pan-x`. Vertical page scroll is not captured.
- The 3D transforms still apply, but they are computed from the container's `scrollLeft` (rAF-throttled `scroll` listener), so each card still fans as it comes forward. The fan is reduced to `rotateY(d * -8deg)` to keep the text legible.
- Tap a card to open its page. A visible "next" pill and dots show the track length. Swipe is the primary gesture; the pill is for discoverability and keyboard users.
- Tap targets are 44px minimum (`pointer: coarse`, per `DESIGN.md`).

### On prefers-reduced-motion: reduce

- No pin, no scrub, no fan animation. The track becomes a static stacked pile: cards at their authored tilt, overlapping, with a visible focus order.
- Cards are reachable by Tab in order. The pile is a `role="list"`; each card is a link with its name and status.
- Arrow buttons (previous, next) step to the next card and move it to the front with an instant `transform` change, no transition.
- The "dealt" state is shown as the final state, not as an animation.

## 4. Model page template

One page per model at `models/<slug>.html`, same template, filled from `data/ml-models.json`. Five models: linear regression, normal equation, logistic regression, gradient descent, single-neuron perceptron. Sections in order:

1. **Sheet header (pinned for 100vh on desktop).** Left: eyebrow `Model 01 / 05` in red Caveat, the model name in the display serif with the second line italic red (for example "Linear regression, / *fit by hand.*"), and one sentence of purpose. Right: a status chip with a text label (`Archived notebook`, `Notebook in progress`, `Not in repo`). Background: a graph-paper sheet pinned at a 0.5deg tilt, tape at the top corners.
2. **The question (one line).** A handwritten question in Caveat, red. Example: "What line goes through these points, and how would I find it without a library?"
3. **The equation as a physical card.** The model's equation rendered as SVG text (MathML for accessibility), on a white index card, slightly overlapping the header. Pin at the top. Only equations that appear in the repo notebook are shown, copied from the notebook text, not written from memory.
4. **The figure (the drawing).** The notebook's own plot, as a `.ref-print` with tape. Each plot has a caption that describes what the axes are, in one line. Where the repo has no figure for a model, the slot shows a graphite sketch of the setup marked "sketch, not a result", never a fabricated plot.
5. **Stepping through (the mechanism).** A small interactive figure, for example the gradient descent step: a slider for learning rate that moves a dot down a loss curve and shows the step size. Runs in vanilla canvas or SVG, pauses off-screen, shows a still frame with reduced motion. For models where the mechanism is trivial (normal equation), this slot is a single static diagram.
6. **What I found (observation).** The `xp-obs` line from the repo notebook, as today. One paragraph maximum. Taken from `data/experiments.json` or the notebook, never invented.
7. **Code printout.** A short excerpt of the core function (five to fifteen lines), set in mono on a dark plate, with a link to the notebook on GitHub. The excerpt is a copy of the real code, checked by `grep` before it is published.
8. **Tape-down links.** "Next model" and "Back to the track" as round arrow links, plus the GitHub link with the existing `xp-open-link` style.
9. **Footer label.** The same honesty line used elsewhere: "Notebook written with NumPy and pandas. Not benchmarked." or the equivalent.

### Content gap to resolve before building

The repo (`Machine-Learning-Models`) contains linear regression by gradient descent and by the normal equation, plus logistic regression and a NumPy tutorial (`BUILD-PLAN.md` line 48 and `index.html` line 753). It does not contain a single-neuron perceptron. `Naive_Bayes.ipynb` is empty. Gradient descent exists only inside the linear regression notebook. Before building pages for perceptron and a standalone gradient descent, Jahaan must either add those notebooks or accept those two pages as "planned, not in repo", with the status chip saying so. Do not write perceptron content from general knowledge.

## 5. Notebook replacement: physical behaviour

The current `#notebook` section is five tabs over a book-style page turn, with a reading view. Replace it with a desk of loose sheets, scraps and pinned prints.

### Objects

- **Sheets.** Each experiment is a sheet of paper: 2px radius, `--paper-3` surface, grain from the existing `--grain` texture, shadow `--shadow-sheet`. Sheets are 3 to 6 degrees off-axis (fixed per sheet in data).
- **Scraps.** Torn-edge strips (SVG clip-path with a jagged top edge, generated once, not per page load) carry one-line notes in Caveat, red or blue.
- **Tape.** A translucent strip (`--tape` token, 74px by 22px, as in `style.css`), 2 to 3 pieces per print. Tape is placed at random-looking but fixed positions per print, one corner or the middle of an edge, never all four corners.
- **Pins.** A round push-pin (CSS radial gradient, 10px) holds a corner of one sheet per section. Pins are red or ink, never both on one element.
- **Paper clip.** Optional, used once on the writing section only. Skip it elsewhere.
- **Prints.** Photos and renders are photographic prints: white border, slight curl via a `linear-gradient` highlight on one edge, caption on the border in mono.

### Layout

- Desktop: a loose spread of four to five sheets with overlaps of 15 to 25 percent. The largest sheet is the current experiment; others sit beneath with their tops visible, like a pile on a table.
- Clicking a sheet lifts it: `translate` up 8px, `rotate` to 0, shadow to `--shadow-sheet-lifted`, over 260ms. The previously lifted sheet settles back.
- The sheets are not a carousel. There is no next/previous button in the desktop layout. The ML track covers sequential reading. The notebook is for browsing out of order.

### Drag

- Any sheet can be dragged on fine pointers. It follows the pointer with a light shadow change and a 2deg tilt toward the drag direction. On release it drops at a new position with a short settle (180ms) and a tiny overshoot.
- Drag is bounded to the desk area. Sheets never leave the section.
- Drag is a convenience. Each sheet has a button ("Pick up" / "Put down") and keyboard arrows move the focused sheet by 8px. This satisfies the existing rule that drag has button and keyboard equivalents.
- Positions are not saved between visits. A reload restores the authored layout.

### Touch

- Touch uses the same pick-up and drop, with `touch-action: none` only on the sheet's handle (a strip at the top edge), so the page still scrolls elsewhere.

### Reduced motion

- Sheets are static, placed at their authored positions and tilts. Clicking a sheet opens its page directly. No lift, no drag, no settle.

### Sound

- None. The existing page-turn sound toggle in the notebook markup is removed. Adding a sound to paper would read as a gimmick.

## 6. Constraints for implementation

- Stack: plain HTML, CSS and vanilla JS, no build step, no framework, no bundler (per `DESIGN.md`). Models are static HTML pages generated from `data/ml-models.json` by a script in `tools/`, the same way `tools/make_line_studies.py` works.
- **Already vendored and allowed:** GSAP 3.12.5 with ScrollTrigger (`assets/vendor/gsap-3.12.5.min.js`, `ScrollTrigger-3.12.5.min.js`); Lenis 1.1.20 (already wired in `js/motion.js`); Rough Notation 0.5.1 for the handwritten underline; Motion 11 (`motion-11.11.17.js`) only if a spring is needed for the card lift, otherwise CSS transitions are enough.
- **Do not add:** Three.js or any WebGL. The track is CSS 3D: the browser handles `perspective` and `preserve-3d` well at this scale, and 5 to 6 cards with shadows is well within budget. WebGL would add weight, break the drawings-first design, and fight the no-build rule.
- **Do not add:** GSAP Draggable or InertiaPlugin. They are not vendored (3.12.5 predates the free release), and a 40-line pointer-events drag is enough. Adding them would mean a new file and a version pinned to the vendored one.
- **Do not add:** a carousel library (Swiper, Splide, Embla), a scroll-snap polyfill, or an icon font. A native scroll-snap region covers touch and the reduced-motion fallback.
- **Paper texture:** SVG `feTurbulence` as a background image, generated once in `assets/images/`. Do not compute noise in JS on each frame.
- **Tape, pins, torn edges:** CSS and inline SVG only. No images for these.
- **Performance:** only `transform`, `opacity` and `clip-path` animate (per `DESIGN.md`). `will-change: transform` on the track only while pinned, removed on unpin. The `perspective` stage uses `contain: layout paint`. Canvases in the model pages pause when off-screen.
- **Budgets:** the track's JS (`js/ml-track.js`) under 8 KB minified. No new vendored library. Each model page's figure is a WebP at 2x size with explicit width and height, as the existing notebook images are.
- **Rotation rule:** the 16deg fan and 8deg touch fan are a deliberate exception to the 2deg paper rule in `DESIGN.md`. Paper tilt on sheets stays within 2deg (3 to 6deg on the notebook sheets needs the same amendment). Add both exceptions to `DESIGN.md` when building; do not leave them undocumented.
- **Honesty:** every model page carries a status chip and an observation line sourced from the repo. Hardware and unbuilt items keep their labels.
- **Accessibility:** ARIA roles on the track (`role="list"` with `role="listitem"`), arrow-key and Enter support, focus-visible rings, a skip link to the track, and no information carried by colour alone (status chips always have text).
- **Copy:** the page copy stays short and specific. No "built with passion", no "crafted" or "bespoke". Captions are one line, as in `DESIGN.md`.

## 7. Could not verify, and what I did instead

- **Mobbin:** public pages returned no content to the headless browser (39 bytes of HTML on `mobbin.com/`; `/discover` had an empty body). The Aside browser was not available on this machine (`NEEDS_ASIDE`). Search returned no Mobbin pattern pages. I did not cite Mobbin. The Mobbin pattern (horizontal pinned scroll, card stacking) was taken from Framer and Codrops instead, and it is labelled as such above. To verify it, open Mobbin in a logged-in browser and check the Mobbin pages for `carousel` or `onboarding` flows, then add the relevant ones.
- **Awwwards list pages:** `/websites/horizontal-scroll/` and `/websites/portfolio/` timed out in the headless browser. The Awwwards URLs above come from search snippets and were not opened. Before copying any pattern, open each one and confirm it still exists and does what the snippet says.
- **Codrops and Framer pages:** search snippets only. I did not open the articles, so the code details (for example the `containerAnimation` usage and `perspective` wrapper) are unverified. Read them before building the track.
- **Live performance of CSS 3D on the target devices:** not measured. The 5 to 6 card track is a reasonable load, but test it on an older iPhone and a low-end Android before shipping. If it stutters, drop the shadow animation first, then the per-frame fan, and keep the static pile.
- **Content:** only the linear regression, normal equation and logistic regression notebooks are confirmed in the repo. Perceptron and standalone gradient descent are not confirmed (see section 4).
- **Legibility of the 3D fan on phones:** checked by reasoning only. Run the `reviewer` pass at 390px before accepting the touch fan.
