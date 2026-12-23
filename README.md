This repository publishes through the GitHub Pages Actions workflow in `.github/workflows/pages.yml`.

# Henry Cee — Particle Portfolio

A personal portfolio built around a single GPU-rendered particle field. The visible typographic content, section headings, monogram, timelines and project formations are converted to point targets and drawn as particles with a custom Three.js shader.

## Core experience

- **Particle-first presentation:** visual text and graphics are sampled from off-screen canvas masks and reconstructed as GPU points. No normal HTML text is used as the visible presentation layer.
- **Cursor physics:** the cursor repels particles by default; holding the pointer attracts them. The interaction-mode control switches the force direction temporarily, and right-click switches modes on desktop.
- **Touch interaction:** touch and drag move the field; touch-and-hold pulls particles inward. Particle count and renderer pixel ratio are reduced on smaller screens.
- **Morphing sections:** scrolling transitions the same particle field between introduction, about, journey, projects, GOZIE AI, interests and contact.
- **Project links:** tap/click a project formation to open the relevant GitHub repository where available.
- **Accessible structure:** semantic section headings and descriptions remain available to assistive technologies; controls retain keyboard focus and labels.
- **No portrait provided yet:** the introduction currently uses an HC particle monogram. A personal photograph can be sampled into a particle portrait once a photo is supplied for this website.

## Profile information represented

The portfolio uses the supplied Henry Cee / Gozie profile. It describes interests and projects without claiming unverified qualifications, employment, years of experience, follower counts or achievements. GOZIE-100M is described as an initial-weights experiment, not as a pretrained production model.

## Tech

- HTML and CSS for document structure, layout, and responsive scrolling sections.
- JavaScript modules for section generation, pointer/touch input and navigation.
- Three.js 0.170.0 for WebGL point rendering.
- A custom GLSL vertex/fragment shader for particle morphing, drift, and cursor attraction/repulsion.
- Google Fonts (with local system-font fallbacks).

## Run locally

Serve the project folder over HTTP:

```bash
python -m http.server 8000
```

Open `http://localhost:8000`.

## Publish with GitHub Pages

The repository includes a GitHub Actions workflow that deploys the root folder to GitHub Pages when changes are pushed to `main`. In **Settings → Pages**, select **GitHub Actions** as the build and deployment source if Pages has not already been configured.

Expected site URL: https://henry-cee.github.io/henry-cee-portfolio/

## Personalization still needed

- A portrait photograph from Henry for the particle portrait transition.
- A preferred email address and social-profile URLs for real contact links.
- Any project-specific public demos that should replace repository links.