# Grand Reading Hall

The proof of concept runs independently. From atrium, run `python3 -m http.server 8000 --directory dist` and open [the harness](http://localhost:8000/hall/dev.html?quality=medium). Change quality to low or high, or append `&instant` for reduced motion. The harness logs navigation requests.

## Integration

Follow [CONTRACT.md](CONTRACT.md). Load tokens.css in the app, give the container a height, dynamically import hall/hall.js only inside `#/hall`, and await `mount(container, api)`. Pass the parsed catalog, both navigation callbacks, and preferences. On exit call the returned `unmount()` even if the route changed during import. If WebGL fails, keep the library available. No audio loads or plays.

Tab to the canvas. Walk with WASD or arrows, drag to look, and click or tap the floor to move. Movement checks desk boundaries in short steps and clamps to the inner edges of the cases and end walls. It can stop against a desk. There is no path planner. Either reduced motion preference makes floor moves instant. Case changes always jump directly. Use [ or ] to face a case, choose a book with the native selector, and press Enter. Escape closes the dialog.

## Sistine Hall study

The [Vatican Library photograph, figure 17](https://www.vaticanlibrary.va/moduli/EN_The%20Vatican%20Library%20and%20Philanthropy.pdf#page=17) informed the two aisles, six piers, painted vaults, and checkerboard. This is a spatial interpretation. Bay dimensions, ornaments, furniture, and shelving are original. The same panel repeats across bays. There is no historical fresco reproduction.

Click the first computer or press C on the canvas. Find a title or subject and visit its case. The house system in shelves.js uses three digits for the subject, then row from the bottom and position from the left. These addresses depend on catalog order. Retain work IDs for saved records. Case 990 holds 207 unclassified works in this build. Tap a row or spine for up to six choices. Page within the row, use arrows on the wheel, or use the full title buttons. Gold marks a hosted edition.

V switches to an over-the-shoulder visitor. At the entrance the visitor moves forward to give the camera clearance. It falls back to first person near obstacles. The avatar and walking cycle are preliminary. The computer and wheel use accessible HTML dialogs. Travel from search results is instant.

## Measurements and reproduction

Run `node tests/hall.smoke.cjs` from atrium with Playwright installed. Set CHROMIUM_PATH and SOFTWARE_GL=1 for a local software renderer. The three quality runs passed at 1100 by 760. Medium SwiftShader movement recorded 89 intervals over 10.016 seconds, mean 112.54 ms, p95 216.7 ms, 8.89 fps. The 60 fps hardware goal remains unverified. The harness and hall scripts and styles total 35,722 bytes before compression, excluding catalog, shared tokens, Three.js, and QA images.

[low](../dist/hall/qa/sistine-low.jpg) · [medium](../dist/hall/qa/sistine-medium.jpg) · [high](../dist/hall/qa/sistine-high.jpg) · [third](../dist/hall/qa/sistine-third.jpg) · [wheel](../dist/hall/qa/sistine-wheel.jpg)

## Asset register

- [Three.js r160 module](https://github.com/mrdoob/three.js/blob/r160/build/three.module.min.js) by the Three.js authors, vendored unchanged under MIT with [its licence](../dist/vendor/three.LICENSE). Module SHA-256 is `3e690ac7d180b0aadf0891bea39eec643e29e2d3e75c99b18689518665f69ba6`.
- Original geometry and procedural canvas painting in room.js, reader.js, and salone.js supply the visitor, terminal, groin vaults, marble, windows, cases, furnishings, lettering, and spines under the repository code licence (MIT). No downloaded models, images, fonts, or sound. Lettering uses available system fonts via the shared tokens.
- Collection labels and book metadata come from the supplied catalog under their respective source terms. See [provenance](LICENSING-PROVENANCE.md). The QA JPEGs are Playwright captures of this implementation converted at quality 85. They retain the underlying code, site writing, and metadata terms in [Licensing](../../LICENSING.md), with no separate third-party artwork.
