# Henry Cee — Pinned scroll-built cursor portfolio

This portfolio uses 18 visible cursor agents to construct each scene while the visitor scrolls.

## Pinned, scroll-driven experience

- Each chapter has a sticky viewport and its own invisible scroll runway.
- While scrolling through a chapter, the viewport stays in place and the cursor swarm builds the content inside it.
- When a chapter is complete, the sticky viewport naturally moves upward and the next chapter takes its place.
- Scroll speed directly determines build speed; stopping the scroll freezes construction.
- Scrolling upward reverses the build and returns to earlier chapters.
- The page uses native browser scrolling, not autoplay or a prerecorded video.
- The final 760 cursor-shaped marks assemble FOLLOW as the final scene is built.

## Portrait

The supplied Henry Cee portrait is shown in the circular hero frame at `assets/henry-cee.webp`.

## Mobile

The five chapters are compacted to fit a phone viewport. The sticky-scene behaviour and scroll-linked construction use native touch scrolling. No WebGL, Three.js or video playback is required.

## Technology

Vanilla HTML, CSS and JavaScript, native sticky positioning, scroll-position progress mapping, CSS clipping masks, SVG outline paths and a 2D canvas cursor formation.

## Local preview

Serve the root folder through a local web server, for example:

```bash
python -m http.server 8000
```

## Deployment

GitHub Pages deploys through GitHub Actions on pushes to `main`.

Live site: https://henry-cee.github.io/henry-cee-portfolio/
