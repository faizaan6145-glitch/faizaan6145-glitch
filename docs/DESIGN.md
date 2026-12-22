# Design notes: the evidence room

A profile README that looks printed and pinned, not rendered. Patrick Jane's case-file wall as a fan tribute: black desk, cream paper, kraft folders, one printed red, a ballpoint-blue margin pen for the handwritten asides, and coffee on everything it touches. This file is both the rationale and the working spec every asset is built to.

## 1. Rationale

**Grid.** Every full-width asset is **860 px wide** (GitHub's column is about 830 px; images scale down with `width="100%"`). Content sits between a **48 px margin** on each side (x = 48 to 812); photographs, tape and the name are allowed to bleed past it on purpose, nothing else is. Spacing comes from one scale: **8 / 16 / 24 / 48**. Corners are square (paper is cut or torn, never rounded). Borders are either none or a **2 px ink rule**.

**Rhythm.** Sections alternate between a black desk (hero, stack, footer) and cream paper (about, quote, telemetry, contact), with folders (kraft) in the middle. Widths and heights vary on purpose: a tall hero, a thin heading strip, a wide quote card, a folded pair of folders. GitHub stacks images in one column, so most blocks are full-width rectangles; the variety comes from height, colour and content, from the floating button tags, and from objects that overlap the edge of their own sheet, not from the outline. Grouping is done with spacing (below), not with boxes.

**Type.** Four voices, no more.

| Voice | Face (OFL, outlined to paths) | Used for |
|---|---|---|
| Display | **Anton**, tight (-8/1000 tracking) | the name, section headings, big numbers |
| Typewriter | **Courier Prime** regular and bold | case notes, labels, stamps, small captions |
| Editorial | **DM Serif Display** italic and roman | quotes, one-line asides |
| Marginalia | **Covered By Your Grace** | handwritten notes in ballpoint blue or red marker |

GitHub cannot load fonts for an SVG inside an `<img>`, so display type is converted to vector outlines by `scripts/lib/type.mjs` (see `assets/fonts/NOTICE.md`). Small decorative labels (about 20 px and under) may be live `<text>` in `Courier New` or `Georgia` to save bytes. **Anything the reader must read is at least 24 px in the 860 px design**, which is about 9.4 px on a 336 px phone column; purely decorative micro text is at least 9 px.

**Colour.** One dominant colour per section plus one accent, like a poster, never a gradient on every border.

| Token | Hex | Role |
|---|---|---|
| ink | `#141210` | text, outlines, the desk |
| coal | `#1c1916` / `#2b2622` | desk panels |
| paper | `#e8dfd0` (`#f3ecdf`, `#cdbfa8`) | sheets, highlights, paper shadow |
| kraft | `#c8a46a` / `#a58350` | folders |
| red | `#c1121a` (deep `#7d0a10`) | marker, stamps, tape, string, the one accent |
| blue | `#27499a` | ballpoint: handwritten asides and arrows in the margins, nothing else |
| coffee | `#7a4a22` (wet `#42250f`, dry `#b98c5a`) | stains. The single constant is `C.coffee` in `scripts/liquid.mjs`; tea is `#b9822a` |

Photographs are graded to the same print run: dark collage photos go through the `xerox` duotone (ink to paper), the pop-art portrait keeps its native red (that is the colour hit), white-background art is printed straight onto paper with the `ink` filter so no white boxes appear.

**Intentional imperfection** (every one is subtle, each asset carries two or three, none carries all):
photographs rotated 1 to 3 degrees; masking tape and push-pins; a red string between pins; torn paper edges with a pale fibre rim; paper tooth, mottling and aged edges; red printed slightly **off-register** behind black type; ink-stamp distress; marker circles and underlines drawn as variable-width polygons (no two alike); typewriter text struck by one machine (`typed.mjs`: each letter keeps its own habit, so this "e" always sits a hair high and light and that "t" leans; the line drifts on the platen and the ink breathes; only a quarter of the variation is per-strike luck, never white noise per glyph); coffee rings, splashes and drips. No glow anywhere, no neon, no uniform drop shadows (shadows are paper-flat: small offset, small blur, 40 to 60 % black).

**Motion.** SMIL only, subtle, two assets: steam rising from the cups in `traits`, and the contribution sheet (coffee eats the days). Nothing else loops. Everything has a meaningful first frame, so a viewer with animation off sees a finished picture.

## 2. Light, dark and mobile

* Every asset is **opaque and full-bleed**, so it looks identical on GitHub's white and dark themes; nothing relies on the page colour. Only prose (the bio and the collapsed list of other repositories) takes the viewer's theme.
* **Mobile (a 336 px column, scale 0.39).** Anything essential is 24 px or larger in the design. Wide dense panels that would fail that (telemetry, the case cards) get a narrower `-m` variant served through `<picture><source media="(max-width: 600px)">`. If `media` is ignored the desktop image is the fallback, which still reads.
* Cards that sit two across use fixed `width="410"`, not percentages, so they wrap to one column by themselves when the column is narrower than 830 px.
* **Spacing in the README.** Images stacked one under another only get the 6 px seam GitHub's line boxes leave under an inline image, so grouping has to be written into the markup with empty lines. Keep these `<br>` lines when you edit:

  | Join | Markup | Gap at 846 px |
  |---|---|---|
  | a heading to its own block | nothing | 6 |
  | one section to the next | `<br>` and `<br>` on two lines, blank lines around them: one empty 24 px line | 30 |
  | after a text paragraph or the closed `<details>` (the button row, the card pairs, the link list) | one `<br>` | 40 to 46 |
  | inside a section (the two live sheets, the memo and its buttons) | nothing | 6 |

  The 8/16/24/48 scale governs the inside of an asset; the page can only add whole 24 px lines. The numbers differ because of how GitHub's markdown builds the page: a line that starts with a complete tag of its own (`<img ...>`, `<br>`, `<picture>`, `<div>`, `<details>`) is raw HTML and gets no margin, while a line that starts with `<a ...>` or `<sub>` becomes a `<p>` with a 16 px bottom margin, and so does an `<img>` alone at the top level outside every `<div>`. `scripts/dev/preview.mjs` builds the page the same way, and `--rects 1` prints every image box with the gap above it.

## 3. Asset list

Sizes are the design canvas in px. `live` assets are rebuilt by the workflow every day from the GitHub API; `static` assets are built locally and committed.

| File | Canvas (px) | KB | Kind | Built by |
|---|---|---|---|---|
| `assets/case/hero.svg` | 860 x 590 | 136 | static | `scripts/case/hero.mjs` |
| `assets/case/btn-github.svg`, `btn-repos.svg`, `btn-voltguard.svg` | 200 x 56, 257 x 56, 230 x 56 (shown at height 56) | 8 to 12 | static | `scripts/case/buttons.mjs` |
| `assets/case/btn-hi.svg` | 217 x 56 (the SAY HI ticket under the memo) | 9 | static | `scripts/case/contact.mjs` |
| `assets/case/h-about.svg`, `h-traits`, `h-stack`, `h-cases`, `h-activity`, `h-contact` | 860 x 108 to 130 | 4 to 11 | static | `scripts/case/headings.mjs` |
| `assets/case/about.svg` / `about-m.svg` | 860 x 470 / 430 x 865 (portrait print and the typed bio, one desk) | 111 / 111 | static | `scripts/case/about.mjs` |
| `assets/case/quote.svg` | 860 x 294 | 56 | static | `scripts/case/quote.mjs` |
| `assets/case/traits.svg` / `traits-m.svg` | 860 x 436 / 430 x 776 | 97 / 96 | static art, animated steam | `scripts/case/traits.mjs` |
| `assets/case/stack.svg` / `stack-m.svg` | 860 x 532 / 430 x 1084 | 93 / 94 | static | `scripts/case/stack.mjs` |
| `assets/case/case-voltguard.svg` / `case-voltguard-m.svg` | 860 x 535 / 336 x 675 | 91 / 90 | static | `scripts/case/cases.mjs` |
| `assets/case/case-*.svg` (6 more) | 410 x 408 to 436, drawn at the size they are shown | 41 to 64 | static | `scripts/case/cases.mjs` |
| `telemetry.svg` / `telemetry-m.svg` | 860 x 526 / 430 x 886 | 87 / 85 | **live**, rebuilt daily | `scripts/build-telemetry.mjs` |
| `contributions.svg` / `contributions-m.svg` | 860 x 300 / 430 x 420 (the year folded into two bands) | 78 / 84 | **live**, animated, rebuilt daily | `scripts/build-spill.mjs` |
| `assets/case/poster.svg` | 860 x 540 | 108 | static | `scripts/case/poster.mjs` |
| `assets/case/contact.svg` | 860 x 310 | 60 | static | `scripts/case/contact.mjs` |
| `assets/case/footer.svg` | 860 x 124 | 39 | static | `scripts/case/footer.mjs` |

The live files are written to `dist/` and published to the `output` branch by the workflow; everything else is committed. A desktop visit loads about 1.4 MB of images in total (the phone variants replace their desktop twins on a narrow screen).

Size budgets: static asset under 160 KB (photographs are the cost), live under 100 KB, headings and buttons under 15 KB. `node scripts/lint-svg.mjs` prints any file over its budget.

## 4. Build

```
node scripts/extract-glyphs.mjs <dir with the five .ttf files>   # only when fonts change; writes scripts/lib/glyphs.json
node scripts/extract-hand.mjs <dir with CoveredByYourGrace.ttf>  # the handwriting face; writes scripts/lib/glyphs-hand.json
node scripts/dev/photo.mjs in.jpg out.jpg --w 640 --q 0.62       # make a web-size photo (assets/jane/web, assets/shots/web) for embedding
node scripts/case/<name>.mjs                                     # writes assets/case/<name>.svg
GITHUB_TOKEN=$(gh auth token) node scripts/build-telemetry.mjs   # dist/telemetry.svg (live)
GITHUB_TOKEN=$(gh auth token) node scripts/build-spill.mjs       # dist/contributions.svg (live)
node scripts/build-spill.mjs --cal cal.json --seed 2026-12-22 --out dist/contributions.svg   # same, offline from a saved calendar
node scripts/lint-svg.mjs assets dist                            # no script, foreignObject, event handlers or external refs
node scripts/dev/render.mjs out.png --w 860 --t 0,5,9 file.svg   # look at it; --bg "#fff" for light mode, --w 336 for phone width
node scripts/dev/preview.mjs out --scheme light                  # whole README as GitHub would draw it (local files, before you push); --w 390 is a phone (336 px column), --rects 1 prints the gap above every image, --open 1 opens the <details>, --md other.md tries a variant
node scripts/dev/live.mjs out --w 390 --scheme dark              # the real github.com profile in a headless browser (after you push)
```

The shared kit lives in `scripts/lib`: `tokens.mjs` (palette, spacing), `type.mjs` (outlined text), `typed.mjs` (typewriter lines: every letter keeps its own habits, the line drifts, the ink breathes), `paper.mjs` (paper, tape, pins, shadow, halftone, photo grading), `hand.mjs` (marker and pen marks), `coffee.mjs` (rings, puddles, drips), `cup.mjs` (the ink teacup), `png.mjs` (grain tile), `gh.mjs` (GitHub GraphQL).

Photographs are embedded into the SVGs as base64, so every byte counts three times (file, base64, download). The builders only use the web-size copies in `assets/jane/web` and `assets/shots/web` (about a third of the originals, made with `scripts/dev/photo.mjs`). Outlined text costs bytes too: about 330 B per Courier Prime character and 415 B per handwriting character, so only what the reader must read is outlined, and tiny decorative labels stay live `<text>`.

## 5. The contribution sheet

`build-spill.mjs` prints the real calendar (53 weeks x 7 days) as irregular ink squares on a sheet of paper, with empty ledger slots under them. A cup is knocked over (the cup leans back, falls, lands and rocks; the saucer stays put and rattles) and coffee runs out of its mouth across the sheet.

* **The coffee front.** The stain is thousands of round dots on a jittered hex lattice. Each dot gets an arrival time from a Dijkstra spread over a noisy cost field: thin channels run ahead of the front as fingers that do not know the calendar's row pitch, a corridor that narrows with distance from the cup carries the flow, and everything off the corridor creeps. A few rivulets of beads and independent splash droplets (each with a teardrop tail) run ahead of the front.
* **Eaten, not tinted.** The stain is opaque and drawn over the days. A lit day disappears only after a raster coverage audit says the stain really covers it, so squares are swallowed by the front instead of blinking out. The printed furniture (empty slots, month names, caption) is multiplied on top, so the print still shows through the coffee.
* **Wet to dry.** The newest coffee is dark and wet and dries to tan behind the front. Thick pools near the cup dry last, thin tongues first, with a darker coffee-ring band just inside the tide line. One gooey filter (blur plus alpha thresholds) merges the dots into a single puddle.
* **Reset.** One print head sweeps left to right: it wipes the stain and prints the days back, with short holds between letters, and the cup stands up when the head passes it. The loop is 19.4 s, with about 4.7 s resting on the finished sheet.
* **Cost.** SMIL only. A day costs about 70 bytes (days that vanish together share one group and the re-print is a single mask), so even a fully lit year stays under 100 KB; `build()` retries with coarser steps and throws above the budget. The paper grain is a pre-rendered raster tile, not `feTurbulence`, because SMIL repaints the whole image every frame.
* **Data.** The number, the date range and every square come from the calendar API. Nothing is invented; with no contributions the sheet is simply empty slots.

## 6. Does it look AI-made? Before and after

| Tell | Before (neon pass) | After |
|---|---|---|
| Glow | uniform neon glow on every element | none; flat print and paper shadows |
| Borders | red-to-blue gradient on every card | none, or one 2 px ink rule |
| Layout | stack of identical rounded cards | editorial grid; varied widths, rotations, overlaps |
| Palette | cyan, blue and red on navy | black, cream, kraft; red as the one accent; blue only for a pen note |
| Type | one display face, decorative | four voices with a clear hierarchy, tight tracking, shared baselines |
| Imperfection | none | tilt, tape, pins, tears, off-register red, stamps, marker marks, coffee |
| Photos | random crops, white boxes | one grade, consistent frames, white-ground art printed onto paper |
| Copy | "Building intelligent systems. Engineering digital experiences." | "Full-stack developer. ESP32 sensors, React front ends, LangChain agents." |
| Headings | the same pill on every section | six treatments that follow the story |

Checklist before shipping a change (all must be yes):

1. Is there any glow, blur-as-light or gradient border? (should be no)
2. Do neighbouring blocks differ in height, colour or what they hold, and does every section start with a 30 px break above its heading and nothing between the heading and its block? (`preview.mjs --rects 1`)
3. Is there exactly one dominant colour and one accent per section?
4. Is every essential string at least 24 px in the 860 px design?
5. Do the dark and light previews look the same? (`preview.mjs --scheme light`)
6. Does the phone-width render (`preview.mjs --w 390`, a 336 px column) still read?
7. Does every image have alt text, and is every link a real, public repository or page?
8. Does `lint-svg.mjs` pass and are the size budgets met?
9. Is any claim, number or project invented? (should be no; everything comes from the repositories or the GitHub API)

## 7. Credits

Photographs and stills are used as a fan tribute to *The Mentalist*; no logo or mark claims ownership. Fonts are SIL OFL 1.1 (Anton, Courier Prime, DM Serif Display, Covered By Your Grace); only vector outlines of selected glyphs are embedded.
