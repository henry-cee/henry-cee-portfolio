# Henry Cee — Scroll-built cursor portfolio

This portfolio uses a team of 18 visible cursor agents to build the page in real time.

## Scroll-synchronised construction

- Every marked heading, text block, portrait, card and outlined component has a build-progress value calculated directly from the real page scroll position.
- Scroll down to assemble the page. Scroll up to reverse the same construction.
- Slow scrolling reveals content slowly; fast scrolling advances it quickly. When scrolling stops, the construction freezes at that exact stage.
- The 18 cursor agents travel along text reveal fronts, image circles and hand-drawn box outlines.
- The final 760 cursor-shaped marks assemble the word FOLLOW as the contact section is reached; scrolling backwards disperses them again.
- The accent-colour selector changes cursor and outline colours.

## Portrait

The supplied Henry Cee portrait is stored at `assets/henry-cee.webp` and appears in the circular hero frame.

## Mobile

The layout is compact and responsive. The same scroll-linked build behaviour works with touch scrolling on phones. No WebGL, Three.js, prerecorded video or autoplay timer is required.

## Technology

Vanilla HTML, CSS and JavaScript, CSS clipping masks, inline SVG outline paths and a 2D canvas for the final cursor formation.

## Deployment

GitHub Pages is deployed by the Actions workflow on pushes to `main`.

Live site: https://henry-cee.github.io/henry-cee-portfolio/
