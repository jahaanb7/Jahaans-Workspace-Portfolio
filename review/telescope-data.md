# ATLAS: data and README changes to merge

Do not merge these until the fragment is in `index.html`. Then run `node tools/build-catalogue.mjs`.
The fragment already contains the slip this produces (`In progress`, `updated Nov 2026`), so `--check` stays clean after the build.

## data/projects.json, entry `"id": "atlas"`

Replace only the fields below. Keep `id`, `category`, `featured`, `sortOrder`, `demoUrl` and `credits` as they are.

```json
"title": "ATLAS radio telescope",
"question": "Can a one-metre dish I build detect the 21 cm hydrogen line?",
"summary": "A one-metre prime-focus dish for the 21 cm hydrogen line (1420.405 MHz): 18 plywood ribs under a conductive mesh, PETG printed joints, a bearing fork for elevation and a timber base you turn for azimuth. Design stage, Rev C.2. The ribs are cut and the rib base mount is waiting for its first print. Nothing has been built or observed yet.",
"tags": ["Radio astronomy", "CAD", "3D printing"],
"status": "In progress",
"repoUrl": "https://github.com/jahaanb7/RadioTelescope-ATLAS",
"caseStudyUrl": "",
"image": "assets/images/atlas-render.webp",
"imageAlt": "Concept render of ATLAS: a one-metre dish of 18 ribs under a mesh skin, a feed can held at the focus by three legs, on a bearing fork above a timber base. Not a photo.",
"updatedAt": "2026-11-24",
"milestone": "Ribs cut; rib base mount (18 slots, 3.52 mm for 3 mm ribs) modelled (public STEP).",
"nextStep": "Print the base mount and check the rib fit, then choose the feed, LNA and SDR.",
"evidence": [
  "Master CAD (cad/RadioTelescope_Master.step) in the public repo: 18 ribs in a slotted base mount (checked 2026-12-03)"
]
```

Notes:
- `updatedAt` 2026-11-24 is the date of the last commit to the public ATLAS repository ("Add base mount CAD model, 2D drawing and README"), not today's date.
- `In progress` instead of `Planned`: the ribs exist as physical parts (the README says the rib dimensions were taken from cut parts) and there is CAD in a public repository. If Jahaan would rather keep `Planned` until something is printed, change the slip text in the fragment to match (`data-status="Planned">Planned`).
- Tags: "Signal processing" has been dropped because there is no receiver or code yet. Add it back once there is. `evidence` items are plain strings, as in the rasterix entry.
- `nextQuestions` already has "Could ATLAS measure the Milky Way's rotation from Doppler-shifted hydrogen?". Keep it.
- No prices or budget anywhere. The private repo's BOM figures are deliberately left out.

## README.md bio (suggested)

The current bio still lists QuantumSim, the Chladni plate and Myelovar, which this branch removes from the site. It also describes ATLAS only as "meant to detect" the line. Suggested replacement for the first paragraph:

> I'm Jahaan Bhavsar, a student engineer who builds things to find out how they work. On the software side I write renderers and simulations from the equations up: Rasterix (a software rasterizer in Java), an SPH fluid simulation and a particle gravity sim. On the hardware side I'm designing Orion, a model rocket with a gimballed motor and my own flight computer, and ATLAS, a one-metre radio telescope for the 21 cm hydrogen line. ATLAS's ribs are cut and the rest is still in CAD.

If any of QuantumSim, Chladni or Myelovar are staying on the site or in the scratchbook, put those names back.

## CREDITS.md (suggested rows)

- `assets/images/atlas-render.webp`, `atlas-stage-1..4.webp`, `assets/atlas/atlas-player.js`: rendered with the sketch-to-3d marker engine (MIT) from a procedural model (`tools/atlas/atlas-dish.js`) built from the ATLAS Rev C.2 design parameters. These are concept images, not photos or CAD exports. The player bundles three.js r186 (MIT).
- `assets/sketches/atlas-listen.svg`: `tools/make-atlas-sketches.mjs`, Rough.js 4.6.6 (MIT). The dish is drawn at the true f/D. The spectrum peaks are illustrative.
