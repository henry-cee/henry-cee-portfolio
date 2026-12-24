# Henry Cee

[Open the portfolio](https://henry-cee.github.io/henry-cee-portfolio/)

The portfolio is a static site with no build step or external runtime dependencies. Open index.html or serve this folder with a local HTTP server. Pushing to main triggers the existing GitHub Pages workflow.

## Editing

- index.html contains the biography, navigation, project descriptions, links and technology groups. Each project has one source of content, reused in its detail dialog.
- portfolio.css contains the layout, poster typography, portrait mask, colour variables and responsive styles.
- cursor-build.js handles the gallery, procedural covers, settings and scroll animation. Each cover is keyed by its article ID in paintCover. The drawing canvas is decorative and ignores pointer events.
- assets contains the original portrait, HC icon, local Latin font subsets and their SIL Open Font License texts.

## Interaction

Scroll to trace the page, or use the navigation to go directly to a section. Scroll in reverse to rewind. Sections that fit the available height can pin briefly during assembly. Taller content stays in normal reading order. The colour swatches and footer motion preference use browser storage when available. The initial motion setting follows the operating system preference.

Open any project from the gallery. Previous, Next and the keyboard arrow keys switch projects. Escape closes the dialog. Without JavaScript the project descriptions and links appear directly in the page.

Contact is through GitHub. Visitors can follow the profile or review a public issue draft before submitting a collaboration idea.

## Checks before publishing

Run `node --check cursor-build.js`. Check the home, about, projects, stack and contact links at desktop and phone widths. Check that all nine projects are accessible in grid and list views, that colour changes persist, and that disabling effects leaves all content readable.
