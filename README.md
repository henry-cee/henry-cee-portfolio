# Henry Cee — Particle Portfolio

A personal portfolio built around a GPU-rendered particle field. Visible type and graphic layouts are sampled from canvas masks and drawn as shader-driven points. The same point field morphs between all seven sections.

## Particle experience

- Particle-generated text and visual layouts for the introduction, biography, journey, projects, GOZIE AI, interests and contact.
- Cursor repulsion by default; holding a mouse or finger pulls particles toward the pointer.
- A mode button switches between attraction and repulsion.
- Scroll-driven morphing between the seven scenes.
- Project formations open their corresponding repository links.

## Mobile and graphics compatibility

- Three.js 0.170.0 is loaded dynamically from jsDelivr, with an unpkg fallback.
- The renderer uses a low-power context preference, disables unnecessary depth/stencil/antialias buffers, and caps device pixel ratio on mobile.
- Particle counts are reduced on small screens.
- WebGL context loss and initialization errors are reported with the actual stage and a retry action; the site no longer mislabels every startup failure as missing WebGL.
- Touch uses Pointer Events, so phones and desktop share the same particle interaction model.

## Profile content

The profile uses the supplied Henry Cee / Gozie information. It avoids inventing employment, degrees, years of experience, metrics or contact details. GOZIE-100M is correctly described as an initial-weights experiment rather than a pretrained production model.

## Technology

- HTML, CSS and modern JavaScript modules.
- Three.js 0.170.0.
- Custom GLSL vertex and fragment shaders.
- Canvas mask sampling to transform visible text and graphics into particle targets.
- GitHub Pages through GitHub Actions.

## Run locally

Serve the repository over HTTP:

```bash
python -m http.server 8000
```

Open http://localhost:8000. An internet connection is required to load Three.js from its CDN sources.

## Deploy

The `.github/workflows/pages.yml` workflow deploys the repository root to GitHub Pages on every push to `main`.

Live URL: https://henry-cee.github.io/henry-cee-portfolio/

## Still needed for full personalisation

- A personal portrait photo, so the face can be converted into a particle formation.
- Confirmed email and social profile URLs for direct contact links.
