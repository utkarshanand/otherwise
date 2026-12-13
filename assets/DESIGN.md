# Otherwise — visual system

The homepage is an expressive independent practice: neutral paper, ink, electric blue, asymmetric composition and project-specific artwork. About and the exploration index retain the earlier archival palette until intentionally redesigned. Individual tools retain their own functional visual identities.

- `otherwise.css`: shared tokens, typography and accessibility defaults; do not add page-specific rules here.
- `home.css` / `home.js`: homepage composition and local, event-driven artwork interaction. No continuous rendering loops or external runtime dependencies.
- `about.css` / `explorations.css`: page-specific styles. Keep selectors scoped to actual markup; remove obsolete rules when redesigning.
- Preserve keyboard focus, reduced-motion support, responsive layouts and direct project links. Avoid duplicating old styles as overrides when replacing a design.
- Keep historical demos and redirects until their public URLs and dependencies have been deliberately audited. Git history is the archive for superseded homepage implementations.

Browser visual regression review pending.
