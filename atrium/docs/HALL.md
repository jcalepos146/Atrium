# Grand Reading Hall

The proof of concept runs independently. From atrium, run `python3 -m http.server 8000 --directory dist` and open [the harness](http://localhost:8000/hall/dev.html?quality=medium). Change quality to low or high, or append `&instant` for reduced motion. The harness logs navigation requests.

## Integration

Follow [CONTRACT.md](CONTRACT.md). Load tokens.css in the app, give the container a height, dynamically import hall/hall.js only inside `#/hall`, and await `mount(container, api)`. Pass the parsed catalog, both navigation callbacks, and preferences. On exit call the returned `unmount()` even if the route changed during import. If WebGL fails, keep the library available. No audio loads or plays.

Tab to the canvas. Walk with WASD or arrows, drag to look, and click or tap the floor to move. Movement checks desk boundaries in short steps and clamps to the inner edges of the cases and end walls. It can stop against a desk. There is no path planner. Either reduced motion preference makes floor moves instant. Case changes always jump directly. Use [ or ] to face a case, choose a book with the native selector, and press Enter. Escape closes the dialog.

## Geometry and data

[Inventory](../dist/data/inventory.json) and [status](../dist/data/status.json) agree on 521 works, 588 editions, 166 hosted editions, 21 populated collections, and 207 unclassified works at 9492442. Joining collection codes in [the catalog](../dist/data/catalog.json) yields 341 placements for 314 distinct works. Multiple memberships keep the same ID. Empty collections and unclassified works generate no shelves or substitute books.

room.js batches repeated architecture by material. The distant case has a plaque, a frame, and a plain inset. Inside 10 scene units it gains an InstancedMesh in catalog order, one spine per work, tinted by source. A separate batch marks works with any hosted edition. Beyond 12 units both batches are released. This gap prevents repeated rebuilds near the boundary. Visible counts refer to resident detailed cases, including those behind the viewer.

hall.js maps ray hits by instance index to the same array as the selector. The native dialog prints catalog strings as text, exposes each rights statement, and passes unchanged IDs to the app. Only hosted editions have Read. No text files are fetched. Resize and input trigger redraws. Idle frames skip rendering. Teardown cancels the loop, aborts listeners, disconnects observation, disposes batches, geometry, textures, materials, shadows, and renderer, requests context loss, and removes the root.

## Measurements and reproduction

Run `node tests/hall.smoke.cjs` with Playwright, Chromium, and Python 3. The test starts a loopback Python server. Optional CHROMIUM_PATH selects the browser, SOFTWARE_GL=1 selects SwiftShader, and HALL_SHOTS selects an existing screenshot directory.

Chromium 143.0.7499.0, headless Linux, ANGLE SwiftShader, 1100 by 760 CSS pixels, device scale 1. Holding W at medium for 10.050 seconds gave 116 animation frame intervals, mean 86.64 ms, 95th percentile 133.4 ms, and 11.54 fps. This measures browser frame cadence while walking, including case changes. The 60 fps target (16.67 ms) remains unproven on laptop graphics. Repeat on hardware without SOFTWARE_GL before claiming it.

| Quality and inspected capture | Pixel ratio cap | Shadows | Decoration |
| --- | ---: | --- | --- |
| [Low](../dist/hall/qa/low.jpg) | 0.8 | Off | Bare desks |
| [Medium](../dist/hall/qa/medium.jpg) | 1.25 | Basic 1024 | Lamps and books |
| [High](../dist/hall/qa/high.jpg) | 2 | Soft PCF 2048 | Additional vault detail and book shadows |

Raw hall.js, room.js, and hall.css total 21,079 bytes. With dev.html the total is 21,853 bytes. Three.js, the app's existing catalog and tokens, and unloaded QA images are excluded. The smoke test passed at all three levels with no console errors. It checks drawing buffers, case counts against the catalog, mouse and touch selection in B, keyboard selection in A, rights and callback IDs, unloading on travel to X, repeated teardown, and context loss. Revisit those fixtures if memberships change. A separate Playwright check with the d3a3e5f app files served from memory observed no hall or vendor requests on home, rendered a 1072 by 612 canvas on #/hall, opened the Ecclesiasticus record, and confirmed context loss on exit. Physical touch devices and live reader delivery remain separate checks.

## Asset register

- [Three.js r160 module](https://github.com/mrdoob/three.js/blob/r160/build/three.module.min.js) by the Three.js authors, vendored unchanged under MIT with [its licence](../dist/vendor/three.LICENSE). Module SHA-256 is `3e690ac7d180b0aadf0891bea39eec643e29e2d3e75c99b18689518665f69ba6`.
- Original geometry and procedural canvas painting in [room.js](../dist/hall/room.js) supply the barrel vault, marble, windows, cases, furnishings, lettering, and spines under the repository code licence (MIT). No downloaded models, images, fonts, or sound. Lettering uses available system fonts via the shared tokens.
- Collection labels and book metadata come from the supplied catalog under their respective source terms. See [provenance](LICENSING-PROVENANCE.md). The three QA JPEGs are Playwright captures of this implementation converted at quality 85. They retain the underlying code, site writing, and metadata terms in [Licensing](../../LICENSING.md), with no separate third-party artwork.
