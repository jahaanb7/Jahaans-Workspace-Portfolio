# Critic, round 1: ML track, model pages, scratchbook desk

Checked live at http://localhost:8765 with Playwright/Chromium, 390 / 834 / 1440 px, dark and light, plus one reduced-motion pass at 1440. Screenshots are in `review/shots/r1/` (`models-*`, `desk-*`, `m-<slug>-*`, `home-*-full`). No earlier-round screenshots existed to compare against.
Console: no JS errors on any page. The only output is Chromium "GPU stall due to ReadPixels" warnings from the backdrop WebGL at 390.
Interaction checks: dragging the track at 1440 moved it from 01 to 03 and the pinned scroll followed (scrollY 9009 to 9999). Arrow keys on a focused card step through. Dragging a desk sheet by its tab picks it up and moves it. Clicking an item in the index brings that sheet to the front. Reduced motion gives a still pile with working buttons (`models-1440-dark-reduced.png`).

## What works (earned)
- The track at 1440 does what the brief asked. The fan reads as real 3D, scroll scrubs it smoothly, the pin releases cleanly, and drag, keys and buttons all share one position. Light theme is the best state (`models-1440-light-pin1.png`).
- The swipe row at 390 is clean and legible. It has no pin trap and the counter is right.
- The model-page bench (pinned index card, taped print, torn scrap, code plate) is the most "desk" thing on the site (`m-gradient-descent-1440-light-full.png`).
- Status chips are honest: "Written for this site / no notebook yet" on the perceptron.

## Problems, ranked by impact

1. **Desk: back sheets render as big empty slabs once you pick a different sheet.** (Home #notebook, ≥900px, both themes; `desk-1440-dark-afterdrag.png`, `desk-1440-dark-pick4.png`.)
   `style.css:1403` hides `.ds-body` on non-front sheets, but each sheet keeps its full height, and `place()` in `js/desk.js` stacks the sheets only by tab offset. After picking 03 or 04, sheet 01 shows as a 900px blank navy rectangle under the front sheet, and the dragged sheet keeps its drop offset. The result reads as a rendering bug, not a pile of paper.
   Fix: give back sheets a fixed height (`max-height: calc(var(--tab) + 2rem); overflow: hidden`) or `clip-path: inset(0 0 calc(100% - 70px) 0)` so only the tab strip and a sliver of paper show. Re-run `place()` so `tallest` uses the front sheet only. Clear `offset[i]` when a sheet goes back into the pile.

2. **Desk: prints overlap and hide their own captions and content, at every width.** (`desk-1440-light-full.png`, `desk-390-light-full.png`.)
   Visible damage: "5,000 steps from (0.01, 0." is cut off by the second print; the second caption shows only "ainst z"; "Two starts 10⁻⁵ apart part… t = 14" is clipped; on the Lorenz scrap, "chaotic is not the same" runs under the sticky note; Buffy's code and caption are truncated ("throw new Error('External actions always require app", "SRC/CORE/PERMISS", "DEFAULT_RULES from the policy file, drawn as a flo…").
   Fix (`style.css:1359-1372`): the negative margins (`-1.6rem`, `-2.4rem`) and the 12-column overlap are too aggressive for the caption height. Let overlaps cover image corners only, never figcaptions. Put captions on the side of the print that is not covered, give `.ds-small` `margin-top: 0` plus a `translate` offset, and keep the sticky note out of the scrap's text column (`grid-column: 9 / 13`, `align-self: start`, `margin-top: 3rem`).

3. **Desk below 900px is a 6,300px vertical list, which is exactly the "just scrolling up and down" the brief rejects.** (`desk-390-light-full.png`, `desk-834-dark-full.png`.)
   All five sheets are fully expanded in sequence, then the index and the questions scrap come after them. The index is useless at that point. At 390 the sheet's right edge sits at 399px and is clipped (`.dsheet:nth-child(even)` with `margin-right:-1%` plus the rotation).
   Fix: on narrow screens show the pile collapsed to tabs (the same back-sheet treatment as #1) with only the front sheet open. Tapping a tab swaps the front sheet, which the brief's touch section already specifies. Move the "On the desk" scrap above the pile on mobile. Drop the even-child negative margin under 760px.

4. **Model-figure label collides with the axis label.** (`m-linear-regression-1440-light-fig.png`, also dark and 834.)
   "STEP 8,800" is drawn on top of "SQ FT (Z)" in the bottom-right corner. The cause is `js/ml/plots.js:20`, which puts `.pl-lab` at `(W-8, H-8)`, the same spot as the x-axis label.
   Fix: move the readout label to the top-right (`y = 18`) or above the axis (`y = H - 26`).

5. **Uppercasing breaks the math notation.** `style.css:1142` sets `text-transform: uppercase` on `.pl-ax` and `.pl-lab`. As a result, "α = 0.10" renders as "Α = 0.1" (a capital alpha, which looks like "A") on gradient descent (`m-gradient-descent-*-fig.png`), and the axes read "W →" and "B ↑" while the equation card uses lowercase w and b. "PRICE (Z)" turns z-score into Z.
   Fix: remove uppercase from `.pl-ax` and `.pl-lab` and use small caps only on real words. Never transform symbols.

6. **Every headline uses the same template: "Noun, *italic tagline.*"** There are eleven of them: "Five models, *no library.*", "Half-finished things, *left on the desk.*", "Linear regression, *one small step at a time.*", "Gradient descent, *rolling down the bowl.*", "The perceptron, *one neuron, hard edges.*", "Software that *shows its working.*", and more.
   Repeated eleven times, the pattern is the AI-slogan tell the rewrite was supposed to remove. "One small step at a time" is a stock phrase. "No library" (`index.html:535`) is also false, because the notebooks and the footer say NumPy and pandas.
   Fix: keep the italic second line on at most two headings (hero and one section). Elsewhere, use plain names or plain facts: "Five models, written out in NumPy"; "Linear regression"; a lede such as "Fit to 500 house prices by gradient descent". Change `models/*.html:54` and the generator in `tools/build-models.mjs`.

7. **Track: the shade overlay makes paper look dirty in light theme and muddy in dark.** `style.css:1175` uses `background:#000; opacity: shade*0.45`. In light theme the back sheets turn flat grey (`models-1440-light-pin3.png`). In dark theme the back sheets go nearly black, so the tape and text sink.
   Fix: shade with the theme's own colour and less of it, for example `background: var(--bg)` at `opacity: shade*0.3`. Add a little `filter: blur(0.3px)` only past |d| > 1.5 if more depth is needed.

8. **Track: the front sheet's shadow is cut off with a hard horizontal edge.** `.mt-stage` sets `contain: layout paint; overflow: hidden` (`style.css:1205`), so the lifted shadow stops dead about 50px below the card (`models-1440-light-pin1.png`, crop at y≈757). This reads as a cheap clipping artifact.
   Fix: add `padding-bottom: 80px` inside the stage (or increase its height and centre the cards higher), or drop `paint` from `contain` and keep `overflow: clip` with `overflow-clip-margin: 80px`.

9. **Track: while pinned, the section loses its title, and one end of the stage is always empty.** At pin0 the left 230px of the stage is bare desk while sheets 04 and 05 run off the right edge with clipped titles ("cent", "igmoid for a p"). At pin4 the mirror image happens. With `start: 'center center'` the heading has already scrolled away, so a visitor sees a deck of cards with no "03 Models" label (`models-1440-dark-pin0.png`, `-pin4.png`).
   Fix: put a small mono label inside the pinned stage ("03 Models · 01 / 05" next to the arrows, instead of the bare counter). Reduce the drift in `layout()` (`ml-track.js:51`, `0.36` → `0.2`) so the hand stays centred.

10. **Model page header sheet is mostly empty.** At 1440 the header sheet is about 640px tall, the right 45% is blank grid down to the handwritten question, and there is a ~130px black gap under the nav before "All five models" (`m-linear-regression-1440-dark-top.png`, `m-perceptron-1440-dark-top.png`). The eyebrow mixes "MODEL 01" in a tiny bold sans with "/ 05" in larger mono.
    Fix: move the handwritten question up into the empty right column next to the h1, cut `.mp-head` top padding, and set the whole eyebrow in one face and size.

11. **Model page: the observation scrap covers the data.** The `.mp-scrap` (`style.css:1291`, `margin-left:-2.5rem`, `margin-top:14rem`) sits over the right edge of the scatter on linear regression and over the outer contours on gradient descent. Covering live data in an honesty-first figure is the wrong overlap.
    Fix: anchor it lower, where the plot is empty (`margin-top: 22rem`), or overlap only the print's white border (`margin-left: -1rem`).

12. **834px: dead space and no pin.** There is about 150px of empty band between the header and the track, plus about 100px under the arrows (`models-834-dark-b.png`). Tablets get the 3D fan with no scroll dealing, which is fine, but the stage height `clamp(520px,74svh,680px)` is too tall for the cards it holds.
    Fix: `height: clamp(480px, 60svh, 600px)` below 1024px.

13. **Dark theme paper.** Track sheets, desk sheets and scraps are all the same navy (`--surface` / `--surface-2`), and the tape is a grey bar that barely shows. Next to the hero, it reads as dashboard cards rather than paper.
    Fix: give scraps and the index a noticeably different, warmer or lighter dark tone. Increase tape opacity in dark (`--tape`) so the "physical" cue survives.

14. **Desk copy.** "On a wide screen you can pick the sheets up and move them." is an instruction where a visible affordance should be. A hand-drawn arrow plus "drag me" on the top sheet's tab would be more in character. The front Lorenz sheet has about 500px of empty paper under its text column (`desk-1440-light-full.png`); move the scrap and sticky note into the left column there.

## Score: 6 / 10 for matching the brief
The track meets the brief and looks good. The model pages are close. The desk is the weak part: on desktop the pile breaks into blank slabs as soon as you use it, overlapping prints hide their own captions, and on phones the whole section becomes the long scroll the brief was written to get rid of. The headline formula still reads as templated.

## The three changes that would raise it most
1. Fix the pile: back sheets collapse to their tabs (no blank slabs), drag offsets reset when a sheet goes back, and the same collapsed pile with tap-to-swap is used on phones instead of the 6,300px list (#1, #3).
2. Re-lay the desk and model-page overlaps so tape, prints and scraps never cover captions or data, and move the plot labels and the uppercase transform off the maths (#2, #4, #5, #11).
3. Replace the "Noun, *tagline.*" headings with plain, specific ones and drop the false "no library" (#6).
