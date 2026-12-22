# Font notice

The display type in this repository's artwork (the name, section headings, stamps and labels) is set in four open-source typefaces, all under the **SIL Open Font License, Version 1.1** (SIL OFL 1.1). The full licence text for each family is in [`licenses/`](licenses/).

| Typeface | Styles | Design | Copyright line in the font file | Licence |
| --- | --- | --- | --- | --- |
| Anton | Regular | Vernon Adams | Copyright 2020 The Anton Project Authors | [Anton-OFL.txt](licenses/Anton-OFL.txt) |
| Courier Prime | Regular, Bold | Quote-Unquote Apps | Copyright 2015 The Courier Prime Project Authors | [CourierPrime-OFL.txt](licenses/CourierPrime-OFL.txt) |
| DM Serif Display | Regular, Italic | Colophon Foundry | Copyright 2014-2017 Adobe Systems Incorporated, with Reserved Font Name 'Source'. Copyright 2019 Google LLC | [DMSerifDisplay-OFL.txt](licenses/DMSerifDisplay-OFL.txt) |
| Covered By Your Grace | Regular (handwritten notes only) | Kimberly Geswein | Copyright (c) 2010, Kimberly Geswein (kimberlygeswein.com) | [CoveredByYourGrace-OFL.txt](licenses/CoveredByYourGrace-OFL.txt) |

Obtained from [github.com/google/fonts](https://github.com/google/fonts) (`ofl/anton`, `ofl/courierprime`, `ofl/dmserifdisplay`, `ofl/coveredbyyourgrace`): Anton 2.116, Courier Prime 3.018, DM Serif Display 5.200, Covered By Your Grace (Regular, as published in that repository).

## What is embedded

No font file is shipped or referenced. github.com cannot load custom fonts for an SVG shown through an `<img>` tag, so only **vector outlines of a small set of selected glyphs** (A-Z, a-z, 0-9 and a handful of punctuation marks and symbols) are embedded in the artwork, as plain `<path>` shapes.

- `scripts/extract-glyphs.mjs` reads the TrueType files and writes `scripts/lib/glyphs.json`: those outlines (rounded to whole font units), their advance widths, and the kerning pairs that fit the size budget.
- `scripts/extract-hand.mjs` does the same for the handwriting face and writes `scripts/lib/glyphs-hand.json` (kept in its own file so the display faces stay inside their size budget).
- `scripts/lib/type.mjs` turns that data into `<path>` elements for the generated images.

`scripts/lib/glyphs.json` and `glyphs-hand.json` are subsets of the font data, so they stay under the SIL OFL 1.1. The images built from them are documents created using the fonts; the OFL states that its requirement for fonts to remain under the licence does not apply to such documents.

The Reserved Font Name 'Source' in DM Serif Display's copyright line is Adobe's. It is not used anywhere in this project.
