# Grand Reading Hall

The proof of concept runs independently. From atrium, run `python3 -m http.server 8000 --directory dist` and open [the harness](http://localhost:8000/hall/dev.html?quality=medium). Change quality to low or high, or append `&instant` for reduced motion. The harness logs navigation requests.

## Integration

Follow [CONTRACT.md](CONTRACT.md). Load tokens.css in the app, give the container a height, dynamically import hall/hall.js only inside `#/hall`, and await `mount(container, api)`. Pass the parsed catalog, both navigation callbacks, and preferences. On exit call the returned `unmount()` even if the route changed during import. If WebGL fails, keep the library available. No audio loads or plays.

Tab to the canvas. Walk with WASD or arrows, drag to look, and click or tap the floor to move. Movement checks desk boundaries in short steps and clamps to the inner edges of the cases and end walls. It can stop against a desk. There is no path planner. Either reduced motion preference makes floor moves instant. Case changes always jump directly. Use [ or ] to face a case, choose a book with the native selector, and press Enter. Escape closes the dialog.

## Sistine Hall study

The [Vatican Library photograph, figure 17](https://www.vaticanlibrary.va/moduli/EN_The%20Vatican%20Library%20and%20Philanthropy.pdf#page=17) informed the two aisles, six piers, painted vaults, and checkerboard. This is a spatial interpretation. Bay dimensions, ornaments, furniture, and shelving are original. The Vatican Library's [Sistine Hall description](https://www.vaticanlibrary.va/moduli/201810en.pdf#page=5) informed the alphabet motif. Six original landscape and letter panels distinguish the piers. The vaults alternate four rosette patterns. The visitor has a satchel and a distance-driven arm swing. Press H to hide or restore the controls, or use the button. Search Milton Paradise 1750 at the terminal to see an additional scan. A small triangle points at the selected spine. Open its record to check preview access. There is no historical fresco reproduction.

Click the first computer or press C on the canvas. Find a title or subject and visit its case. The house system in shelves.js uses three digits for the subject, then row from the bottom and position from the left. These addresses depend on catalog order. Retain work IDs for saved records. Case 990 holds 207 unclassified works in this build. Tap a row or spine for up to six choices. Page within the row, use arrows on the wheel, or use the full title buttons. Gold marks a hosted edition.

V switches to an over-the-shoulder visitor. At the entrance the visitor moves forward to give the camera clearance. It falls back to first person near obstacles. The avatar and walking cycle are preliminary. The computer and wheel use accessible HTML dialogs. Travel from search results is instant.

## Lounge and Ultra Light

Open `#/lounge` from the navigation. Start here saves the preferred home on this device. Desktop opens Discover. The launcher shares the existing reading positions and saved works. Use arrow keys and Enter, or a standard controller with the stick, D-pad, A, and B. Escape or B returns to the lounge from a destination. Inside the hall use the sticks to walk and look, shoulders to change cases, X for the catalog, Y for the camera, and A for the wheel. A keyboard may still be needed for searches, external viewers, and the quiz.

The direct `#/hall/ultra` route selects a 352 by 216 maximum drawing buffer, a 16-unit far plane, fog, unlit surfaces, lower resolution maps, simpler ribs and vaults, and a smaller active shelf radius. Text controls remain native resolution. The renderer requests high-performance WebGL. Hardware selection remains up to the browser. The classic toggle keeps the launch geometry. Reopen the room in High detail to reload all materials.

Two SwiftShader trials at 1100 by 760 measured 59.60 and 59.40 fps in Ultra Light, 32.69 and 32.04 in Retro, and 10.27 and 9.72 in Medium. The final Ultra Light trial rendered at 312 by 216, with 595 intervals over 10.016 seconds, 16.83 ms mean, and 16.7 ms p95. No hardware GPU was present. Run tests/lounge.smoke.cjs with the SOURCES.md server and SOFTWARE_GL=1 for a simulated gamepad test. Real controller testing remains open.

[Desktop](../dist/hall/qa/lounge.jpg) · [Mobile](../dist/hall/qa/mobile.jpg) · [Ultra light](../dist/hall/qa/ultra.jpg)

The lounge.webp banner is an original Chromium capture of the hall with controls hidden, encoded as WebP. The launcher icons are original inline SVG. Both use the same repository licence as the room. No external game assets are used.

## Lightweight retro mode

Open `atrium.html#/hall/retro` or `hall/dev.html?quality=retro`. A cold start uses the low complexity room, disables antialiasing and shadows, caps the drawing buffer at 560 by 384, sets the far plane to 26 scene units, and uses warm distance fog and pixelated upscaling. HTML controls, catalog entries, and the book list retain native resolution. Press R to switch rendering in place. This preserves the original geometry and WebGL antialias setting, so use the dedicated route for the lightest build. H hides the interface. Use focus or arrow keys to change the wheel selection. Moving the pointer across another button no longer changes it.

Run `node tests/retro.smoke.cjs` against the same local server as the sources test. It starts at the retro route, searches for Milton, crosses another title, opens the selected work, and checks the scan page without contacting Google. The visual reference is an early 3D role-playing game style. No third-party game content is used.

[Retro screenshot](../dist/hall/qa/next-retro.jpg)

## Measurements and reproduction

Run `node tests/hall.smoke.cjs` from atrium with Playwright installed. Set CHROMIUM_PATH and SOFTWARE_GL=1 for a local software renderer. The five quality runs passed at 1100 by 760. At medium quality on SwiftShader, the baseline recorded 90 intervals in 10.133 seconds (8.88 fps, mean 112.59 ms, p95 183.4 ms). Two paired runs measured medium at 10.33 and 10.31 fps versus retro at 30.60 and 32.39 fps. The final medium run recorded 104 intervals in 10.083 seconds (mean 96.95 ms, p95 200 ms). Retro recorded 325 in 10.033 seconds (mean 30.87 ms, p95 50 ms). Medium movement drops to a maximum pixel ratio of 0.72 after four slow frames, then restores full resolution on stop. These software runs do not establish a hardware speedup. Tail latency increased. The 60 fps laptop target remains unverified. The harness and hall files total 45,587 bytes before compression, excluding shared assets, volume data, and QA images.

[before](../dist/hall/qa/next-before.jpg) · [low](../dist/hall/qa/next-low.jpg) · [medium](../dist/hall/qa/next-medium.jpg) · [high](../dist/hall/qa/next-high.jpg)

Earlier study

[low](../dist/hall/qa/sistine-low.jpg) · [medium](../dist/hall/qa/sistine-medium.jpg) · [high](../dist/hall/qa/sistine-high.jpg) · [third](../dist/hall/qa/sistine-third.jpg) · [wheel](../dist/hall/qa/sistine-wheel.jpg)

## Asset register

- [Three.js r160 module](https://github.com/mrdoob/three.js/blob/r160/build/three.module.min.js) by the Three.js authors, vendored unchanged under MIT with [its licence](../dist/vendor/three.LICENSE). Module SHA-256 is `3e690ac7d180b0aadf0891bea39eec643e29e2d3e75c99b18689518665f69ba6`.
- Original geometry and procedural canvas painting in room.js, reader.js, panels.js, and salone.js supply the visitor, terminal, groin vaults, marble, windows, cases, furnishings, lettering, and spines under the repository code licence (MIT). No downloaded models, images, fonts, or sound. Lettering uses available system fonts via the shared tokens.
- Collection labels and book metadata come from the supplied catalog under their respective source terms. See [provenance](LICENSING-PROVENANCE.md). The QA JPEGs are Playwright captures of this implementation converted at quality 85. They retain the underlying code, site writing, and metadata terms in [Licensing](../../LICENSING.md), with no separate third-party artwork.
