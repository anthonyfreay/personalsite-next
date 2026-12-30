# Anthony Freay Personal Site (Next.js)

Portfolio site for [anthonyfreay.com](https://www.anthonyfreay.com), built with the Next.js App Router.

The site showcases photography work across multiple galleries (live music, engagement, black & white, portraits, places, cars, events, sports), plus a contact page with Formspree integration.

## Stack

- `next` 16 (App Router)
- `react` 19
- Tailwind CSS 4 (v4 entrypoint: `@import "tailwindcss"` + `@theme` in `src/app/globals.css`; there is no `tailwind.config.js`) + CSS modules
- `yet-another-react-lightbox` for gallery fullscreen views
- `@formspree/react` for contact form submissions
- `@vercel/analytics` + `@vercel/speed-insights`
- `@next/third-parties` for Google Analytics
- `lucide-react` + `react-icons` for icons

## Project Structure

- `src/app` - route pages and metadata; `[gallery]` builds every gallery, `[gallery]/[session]` each couple's page
- `src/components` - shared UI components (`Navbar`, `SiteRule`, galleries, contact form)
- `src/lib/constants.js` - site-level metadata/constants, nav routes, link-preview titles
- `src/lib/galleries` - `registry.js` (the list of galleries), one photo manifest per gallery, and `home.js` (the landing-page picks)
- `public` - static assets (gallery images, covers, favicon, resume, sitemap)
- `scripts/add-photos.mjs` - photo pipeline (see Adding photos)
- `scripts/generate-sitemap.mjs` - builds `public/sitemap.xml` with image entries
- `tests/` - Node built-in tests for the curate writers, gallery registry, sessions, sitemap and carousel geometry

## Route Map

- `/` - photo carousel (horizontal on landscape screens, vertical on portrait), linking to `/work`
- `/work` - gallery index
- `/live-music` - live music gallery (nav label: Live Music)
- `/bw` - black & white gallery
- `/portraits` - portrait gallery
- `/engagement` - one card per couple; `/engagement/<couple>` is that session
- `/places` - travel/street gallery (masonry)
- `/cars` - automotive gallery (masonry)
- `/events` - event gallery (masonry)
- `/sports` - sports gallery (masonry)
- `/contact` - bio + contact form

Additional redirect:

- `/resume` -> `/resume_anthony_freay.pdf` (see `next.config.js`)
- `/curate` is dev-only (`npm run dev`); see below

## Local Development

### Prerequisites

- Node.js 22.12+ (needed by `npm test`)
- npm

### Install

```bash
npm install
```

### Run

```bash
npm run dev
```

Open `http://localhost:3000`.

## Scripts

- `npm run dev` - start local dev server
- `npm run build` - production build, then generate sitemap
- `npm run start` - start built app
- `npm test` - run the tests in `tests/`
- `npm run add-photos` - add or update gallery photos
- `npm run lint` - run ESLint
- `npm run generate-sitemap` - manually generate `public/sitemap.xml`

## SEO & Analytics

- Global metadata is configured in `src/app/layout.jsx` and `src/lib/constants.js`.
- Route-level metadata is defined in each route's `page.jsx`; gallery metadata comes from `registry.js`.
- JSON-LD is embedded on the home and gallery pages.
- Google Analytics is added via `GoogleAnalytics` in `src/app/layout.jsx`.
- Vercel Analytics and Speed Insights are enabled in `src/app/layout.jsx`.

## Contact Form

- Contact form uses Formspree in `src/components/ContactForm.jsx`.
- The Formspree form ID is currently hardcoded in `useForm('mzdadlpl')`.

If you change Formspree projects, update that ID before deploying.

## Adding photos

Export once from Lightroom at full resolution; `npm run add-photos` derives
every size the site serves and registers the photo.

```bash
npm run add-photos -- live-music ~/Desktop/exports        # add a folder of photos
npm run add-photos -- places ~/re-export --force    # re-derive existing ones
npm run add-photos -- --check                       # manifests match disk?
```

**See [PHOTO-WORKFLOW.md](PHOTO-WORKFLOW.md)** for the full procedure — adding,
updating, re-exporting a whole gallery, removing, and what the script produces.

## Curating (dev only)

`npm run dev`, then open `/curate` to reorder photos within a gallery, move
them between galleries, and choose the landing-page carousel photos in the
**Home** tab (contact sheet, landscape/portrait preview, saves
`src/lib/galleries/home.js`). It writes source files, so it only works under
`next dev` from localhost.

## Content Maintenance Notes

Gallery images live in one place per gallery, `src/lib/galleries/<gallery>.js`,
and that single list feeds the UI, the JSON-LD and the image sitemap. There is
nothing to keep in sync by hand - use `npm run add-photos` (above) rather than
editing `public/` directly, and `npm run add-photos -- --check` verifies the
manifests and the files on disk still agree in both directions.

## Deployment

This repo is configured for Vercel (`vercel.json`):

- Build command: `npm run build`
- Output directory: `.next`

On each production build, the sitemap is regenerated and written to `public/sitemap.xml`.
