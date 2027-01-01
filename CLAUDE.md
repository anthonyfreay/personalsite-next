# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

- `npm run dev` - start local dev server (http://localhost:3000)
- `npm run build` - production build, then regenerates `public/sitemap.xml`
- `npm run start` - start built app
- `npm test` - run the tests in `tests/` with Node's built-in runner (no dependency; needs Node 22.12+ to import the `.js` modules)
- `npm run lint` - run ESLint (flat config, `eslint-config-next/core-web-vitals`)
- `npm run generate-sitemap` - regenerate `public/sitemap.xml` without a full build

Tests cover the curate writers, the gallery registry and the carousel's focus geometry; there are no component or browser tests. `tests/` is excluded from Vercel uploads.

## Architecture

Next.js 16 App Router site, all JS/JSX (no TypeScript). Path alias `@/*` maps to `src/*` (see `jsconfig.json`).

### One registry, one gallery page

`src/lib/galleries/registry.js` is the only list of galleries: names, page text, layout, covers and whether each is `listed`. Its order is the order of the menus, `/work`, the 404 page, the sitemap and `/curate`. `src/app/[gallery]/page.jsx` builds every gallery from it, with `dynamicParams = false`, so there are no per-gallery page folders.

An unlisted gallery is still built and served, carries `noindex`, and is left out of the menus, `/work`, the 404 page and the sitemap. Look a gallery up with `findGallery()`, not through `ROUTES`, which holds listed galleries only. Adding, unlisting and removing are covered in [PHOTO-WORKFLOW.md](PHOTO-WORKFLOW.md).

Set a gallery's layout with `layout` in `registry.js`; `src/lib/galleries/layout.js` derives each component's options from it, and `/curate` reads the same, so its preview matches the real page. Grid or masonry is set by hand, by design: it is never derived from the photos, so adding one cannot change how a page looks.

Two gallery components in `src/components`:
- `ImageGallery.jsx` - CSS grid with even rows (bw, live-music, portraits: all portrait). Takes `images`; only this one supports `captionOnHover`.
- `MasonryImageGallery.jsx` - takes one `images` list (cars, events, places, sports: portrait and landscape). The masonry is **CSS multi-column** (`column-count` in `MasonryImageGallery.module.css`), not a JS library: column count must stay a media query so the server renders the right layout. It previously used `react-masonry-css`, which read `window.innerWidth` on mount and caused a 0.082 CLS hydration shift.

Every viewer is `PhotoLightbox.jsx` (`yet-another-react-lightbox`), so change it there.

### Sessions (one gallery, a page per couple)

A registry entry with `sessions` (only `engagement`) is split: each manifest entry carries `session`, all photos share one folder, and the order of `sessions` is the card order. A card shows its session's first photo in manifest order, and a session with no photos gets no card or page. Helpers are in `src/lib/galleries/sessions.js`.

`SessionCards` opens the viewer over the cards with `history.pushState`, not a route change: loading the page removed the cards before the viewer was up. It sets the couple's tab title and canonical link itself, because Next does not on a `pushState`. `app/[gallery]/[session]/page.jsx` serves only visitors arriving by that address. Closing there goes to the cards; the browser's Back button is left alone.

### Image data convention

A manifest entry is `{ alt, src, color }`, plus `width`/`height` of the `-hd` file when they differ from the 1080x1620 portrait default, and an optional `caption`. `color` is the dominant colour used as the tile placeholder. `hdSrc` is never stored: `withHd()` (`src/lib/galleries/index.js`) derives it by suffixing the filename with `-hd` before the extension. The 675px base `src` renders in the grid and `hdSrc` is swapped in for the lightbox. Both files must exist in `public/<category>/`; `add-photos` guarantees that.

All photos are 3:2 (`add-photos` rejects anything else), which is why every layout can assume a row holds either two portraits or one landscape.

### Adding or changing photos

Use `npm run add-photos` — never add files to `public/` or hand-write manifest
entries. It derives both sizes from one full-resolution export, computes the
`-hd` dimensions and dominant colour the tiles need, and registers the photo.
`--force` re-derives an existing photo while keeping its alt text; `--check`
verifies manifests and disk agree both ways. Full procedure in
[PHOTO-WORKFLOW.md](PHOTO-WORKFLOW.md).

### Gallery manifests

Each gallery's photos live once, in `src/lib/galleries/<gallery>.js` (one entry per line, no comments inside the array, because `manifest-io.js` rewrites the file line by line). That one list feeds the page, the JSON-LD and the image sitemap (`scripts/generate-sitemap.mjs` imports `galleriesByRoute`), so there is nothing to sync by hand. `moved-images.json` records photos moved between galleries so old URLs redirect.

`next.config.js` sets `images.unoptimized: true` — Next/Image does no server-side optimization, so images must already be sized/compressed appropriately in `public/`.

This has been flipped once and reverted, so it is worth stating why. Enabling
the optimizer gives the galleries real srcsets and makes the `sizes` attributes
meaningful, but 272 photos over ten `deviceSizes` and two `formats` generates
thousands of Vercel image transformations — enough to exhaust the quota and
return `402 OPTIMIZED_IMAGE_REQUEST_PAYMENT_REQUIRED` for every uncached
`/_next/image` in production. It is a billing decision, not just a config one.

Because there is no downscaling step, **the grid renders the 675px base `src`
and only the lightbox uses `hdSrc`** — pointing a tile at `-hd` ships the full
1620px file to every visitor (41MB of `/events`, 14MB of `/live-music`). The `sizes`
attributes on the galleries are inert while this is off; they are kept so the
optimizer path still works if it is ever paid for.

### Landing page carousel (`/`)

`src/app/HomeCarousel.jsx` is a native scroll-snap carousel of gallery photos: horizontal on landscape viewports, vertical on portrait (a CSS `(orientation: portrait)` query). The photos are an ordered list of `src` strings in `src/lib/galleries/home.js` (first entry is the opening frame); `resolveHomePhotos()` looks each up in its gallery and throws if one is no longer registered. Clicking the photo in focus opens its gallery (engagement goes to the cards, not a session) and a neighbour is centred first (`photo-click.js`); the photo last looked at is kept in `history.state` so Back returns to it. Photos from unlisted galleries, and all of `/curate/preview`, have no link. Going on past the last photo fades back to the opening view (`useLoopToStart.js`); the way to `/work` is the navbar's Enter.

The footer is `FooterLine` from `SiteRule.jsx`, fixed at the bottom on landscape desktop. Portrait screens and phones held sideways have none on `/`, by choice.

Foot-guns, all learned the hard way:

- **Never put a transform on the snapping `<li>`.** Scroll-snap stops are computed from transformed geometry, so the centre frame stops landing in the centre. Transforms go on the inner `span.photo`.
- **The focus effect (shrink, fade, pack neighbours) is baked into keyframes and driven by a `ScrollTimeline`** (`focus-effect.js` holds the geometry as pure functions). A scroll-event handler jittered on iOS Safari because iOS scrolls off the main thread; that handler remains only as a fallback.
- **Touch and portrait screens only fade, with no shrink or shift, by choice.** On iOS the scroll-linked resize was sometimes drawn for an old position (neighbours jumped), the script version shook, and holding the strip still near each stop made photos reach full size before landing. Do not bring resizing back there without testing on a real iPhone.
- **Reduce Motion skips the effect entirely.** If the carousel looks flat on a phone, check that setting first.
- Neighbours are hidden until `data-ready` is set, otherwise the server renders every frame full size and they visibly shrink after hydration.
- The home navbar is a separate variant (`isHomePath()` in `constants.js`, which also covers `/curate/preview`).

### Curate (dev only)

`/curate` (`npm run dev`) reorders and moves photos between galleries and, in its **Home** tab, picks the landing-page photos on a contact sheet with a landscape/portrait preview. Its API routes (`src/app/api/curate/**`) write source files, so they refuse outside `next dev` and refuse non-loopback hosts (`dev-request.js`). `/curate/preview` is the dev-only iframe target for the Home preview and 404s in production. Gallery moves rename files and rewrite `home.js` so picks stay valid.

`next.config.js` lists the dev machine's LAN IP in `allowedDevOrigins` so a phone can load the dev server; Next 16 otherwise blocks `/_next/*` from other hosts and the page renders but never hydrates. Update the IP if the log prints "Blocked cross-origin request".

### Site metadata

Global `<head>` metadata, Vercel Analytics/Speed Insights, and Google Analytics are wired in `src/app/layout.jsx`. Shared constants (site name/title/description/URL, nav `ROUTES`, GA id) live in `src/lib/constants.js` — `Navbar` and route metadata should source from here rather than hardcoding. Gallery pages get theirs from `galleryMetadata()` (`src/lib/galleries/metadata.js`) and build JSON-LD from the helpers in `src/lib/structured-data.js`.

Link-preview (`openGraph`/`twitter`) titles go through `shareTitle()`, which joins with the full-width bar U+FF5C, not an ASCII `|`: Messages trims the site name next to a normal pipe. Tab titles keep the plain pipe. Preview cards are in `public/covers/` (1200x630; `/contact` is a 1200x1200 square).

### Contact form

`src/components/ContactForm.jsx` uses `@formspree/react`'s `useForm` with a hardcoded form ID (`mzdadlpl`). Update this ID if the Formspree project changes.

### Redirects

- `/resume` and `/resume/` → `/resume_anthony_freay.pdf`, defined in `next.config.js`.
- Non-www → www canonicalization for `anthonyfreay.com`, defined in `vercel.json` (Vercel-level redirect, not Next.js).
- Photos moved between galleries by `/curate` are renamed, so their old URLs redirect via `src/lib/galleries/moved-images.json`, which `next.config.js` expands into one 308 per photo per size. It is JSON rather than inline rules because the curate route handler appends to it at runtime.

### Styling

Tailwind CSS 4 (via `@tailwindcss/postcss`) for layout/utility classes, plus CSS Modules (`*.module.css`) per-component for animations and custom styles (e.g. `ImageGallery.module.css` fade-in keyframes, `Navbar.module.css`).

Two rules that are easy to get wrong here:

- **Theme values live in `@theme` in `src/app/globals.css`.** There is no `tailwind.config.js` — v4 does not auto-load one, and the old config sat dead for a long time with every class it defined (`bg-brand-light`, `text-accent-1`, …) emitting no CSS.
- **Any global CSS must go inside `@layer base`.** v4 emits utilities into `@layer utilities`, and an *unlayered* rule beats a layered one regardless of specificity. An unlayered `* { margin: 0 }` silently overrides every margin utility on the site. `globals.css` already wraps its resets accordingly.
- **`line-height: normal` on `<html>` is deliberate.** Tailwind v4's preflight sets 1.5, which grew the navbar 65px to 73px and shifted every page down. It was reverted as a redesign, not a migration; delete the line only as a considered typography change.

- **Gallery wrappers use `w-full`, not `max-w-full mx-auto`.** `mx-auto` on a flex child sets auto cross-axis margins, which suppresses `align-items: stretch` — the wrapper then shrink-to-fits and the gallery's width ends up driven by image intrinsic widths instead of the viewport. Centering belongs on the grid itself (`max-width` + `margin: 0 auto`).

Most layout is done in CSS Modules rather than utilities; when in doubt, follow the surrounding component.

When changing gallery layout, check at several viewport widths (2560 / 2000 / 1440 / 900 / 412). Several bugs here only appear above ~1800px, where `max-width` caps start to bind.

Measuring performance: dev-mode Lighthouse numbers are unusable (JS payload is ~7x production), so build and `next start` first. Run-to-run LCP varies by over a second on this site, so compare medians of four or more runs on the same machine; two runs once showed a regression that was noise.

## Agent skills

### Issue tracker

GitHub Issues on `anthonyfreay/personalsite-next`, via the `gh` CLI. See `docs/agents/issue-tracker.md`.

### Triage labels

The five default labels: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`. See `docs/agents/triage-labels.md`.

### After a merge

When the user says a PR is merged, follow `docs/agents/post-merge.md`: clear the closed issues' workflow labels, return to an up-to-date `main` and delete the branch.

### Domain docs

Single-context: one `GLOSSARY.md` and `docs/adr/` at the repo root. See `docs/agents/domain.md`.

<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
