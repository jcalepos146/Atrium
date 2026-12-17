# Atrium design system

Use [tokens.css](../dist/tokens.css) as the single source for interface values. The hall implements the overlay pattern. The library and reader guidance below is a specification for integration.

[Inventory](../dist/data/inventory.json) and [status](../dist/data/status.json) at 9492442 count 521 works, 588 editions, 166 hosted editions, and 207 works without a collection. Keep an all-works list accessible independently of the 21 populated cases. Show availability per edition.

## Type and layout

Use display (Cormorant Garamond, then EB Garamond or Georgia) for headings, serif (EB Garamond first) for sustained reading, and sans (Inter or system UI) for controls. Honour local fallbacks. Set reader copy at step 0 (1.0625rem), line height 1.6, measure 68ch. Reserve step -1 (0.875rem) for labels. Use steps 1 through 4 (1.3, 1.7, 2.3, and 3.1rem) for section labels, dialogs, page titles, and large headings. Permit wrapping and text zoom.

Use the 4, 8, 12, 16, 24, 32, 48, and 72px spacing scale. Separate paired controls by 8px, pad panels by 12 to 24px, and leave 32 to 72px between sections. Use 2px radii, fine rules for grouping, and the token shadow for floating panels. Stack dense records on narrow screens. Let the dialog scroll within the viewport.

## Palette and components

Ivory and parchment frame light pages. Midnight anchors actions, burgundy identifies links and headings, walnut frames inscriptions, and antique gold marks ornament. Use semantic paper, surface, text, muted, rule, accent, link, and focus variables. Explicit root data-theme light or dark takes precedence over the system preference. The dark theme changes the interface to blue paper, pale text, and soft gold accents. The room keeps its daylight.

- Show a linked title, author, year when known, and textual availability on each record. Underline inline links. Use a labelled native select for long option sets.
- Keep Open record available even without editions. Pair each Read action with the relevant edition and notice. Never rely on gilt alone. Use opaque panels over the moving scene.
- Provide keyboard focus, an explicit close action, Escape, and focus return. Respect reduced motion, avoid automatic tours, and retain a non-spatial route to each record.
- Limit ornament to borders, gilded headings, and architectural details. Use original procedural art or documented assets with credit and licence. Give informative images equivalent text and hide decorative ones from assistive technology. Never use invented facsimiles as evidence.

## Measured token contrast

Computed from tokens.css using linearized sRGB, luminance weights 0.2126, 0.7152, and 0.0722, and (lighter + 0.05) / (darker + 0.05). Values are ratios to one.

| Background | Text | Muted | Accent and link | Focus |
| --- | ---: | ---: | ---: | ---: |
| Light paper #fbf8f1 | 16.26 | 7.19 | 9.62 | 5.74 |
| Light surface #f3ead8 | 14.43 | 6.38 | 8.54 | 5.10 |
| Dark paper #10182a | 14.01 | 7.73 | 10.00 | 8.48 |
| Dark surface #172238 | 12.56 | 6.93 | 8.97 | 7.60 |

These pairs clear 4.5 for normal text and 3 for focus against the listed backgrounds. Ivory on midnight measures 15.13. Soft gold on walnut measures 8.03 before rendering. Gold on ivory measures 3.02, so keep it out of body text. These checks cover solid colours only. Check canvas focus against changing scenery, zoom at 200%, and keyboard order in both themes during app review.
