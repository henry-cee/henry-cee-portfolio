# Henry Cee — Cursor-built Portfolio

A from-scratch recreation of the cursor-swarm portfolio concept shown in Ravi Paribrajak's reference video, personalized for Henry Cee / Gozie.

## Core experience

- 18 independent animated cursor agents assemble the page as visitors scroll.
- Agents draw component wireframes, trace image frames and reveal text as if typing it.
- Every agent has its own role label and accent colour.
- A four-colour palette lets visitors change the brand accent.
- Press **Space** or **R** to replay the assembly; press **A** to toggle the slower build speed.
- **Skip Build** reveals the complete site immediately.
- At the end, exactly 760 cursor-shaped marks gather into the word **FOLLOW**.
- After assembling, the cursor agents gather around the visitor's pointer and frame interactive links.

## Technology

Plain HTML, CSS and JavaScript in a single `index.html`. No framework, no Three.js, no WebGL and no external animation library. The cursor swarm and final 760-cursor formation use browser-native DOM animation and a 2D canvas.

## Run locally

Serve this folder over HTTP:

```bash
python -m http.server 8000
```

Then open `http://localhost:8000`.

## Publish

The repository's GitHub Actions workflow publishes the root folder to GitHub Pages whenever a change is pushed to `main`.

Live URL: https://henry-cee.github.io/henry-cee-portfolio/

## Personalisation still to add

- Henry's own portrait, to replace the HC monogram in the circular portrait frame.
- Confirmed public email and social links, if he wants them displayed.