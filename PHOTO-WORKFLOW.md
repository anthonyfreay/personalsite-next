# Photo Workflow

Everything for getting photos onto the site. **Export once from Lightroom at full resolution** — `npm run add-photos` derives every size the site serves and registers the photo. Do not resize in Lightroom, and do not add files to `public/` by hand.

---

## Quick reference

```bash
npm run add-photos -- <gallery> <file-or-folder>...   # add new photos
npm run add-photos -- <gallery> <folder> --force      # re-derive existing photos
npm run add-photos -- --check                         # verify manifests match disk
npm run add-photos -- <gallery> <folder> --dry-run    # preview, write nothing
```

Galleries are listed in `src/lib/galleries/registry.js`; see [Galleries](#galleries-add-unlist-remove) to change them.

---

## Add a new photo

**1. Export from Lightroom.** Full resolution, JPEG, sRGB, quality 90+, **cropped 3:2** (either orientation). No resizing, no watermark, no sharpening for screen — the script handles all of it.

The galleries are built on one frame shape: anything that is not 3:2 is rejected, and the photo is not derived or registered. Re-crop and re-export.

The **filename becomes the URL**, so name it before exporting. The convention is `<camera-stem>-<gallery>` — the suffix is the gallery the photo belongs to (`A7406517-cars`, `DSC05585-bw`, `A7400474-live-music`); avoid spaces.

Slugs used to carry a topic suffix instead (`-music`, `-scapes`, `-color`, `-portrait`), which drifted from the folder the photo actually lived in. Those were renamed; `next.config.js` redirects the old image URLs so nothing that was indexed 404s. Do not reintroduce them.

**2. Run the script.**

```bash
npm run add-photos -- live-music ~/Desktop/lr-export          # a folder
npm run add-photos -- events shot.jpg --alt "Cake"      # one photo, with alt text
```

**3. Write the alt text.** It defaults to a humanised filename, which is not good enough — it is indexed, and becomes the image sitemap title, the JSON-LD `Photograph` name, and the hover caption on `/live-music`.

Edit `src/lib/galleries/<gallery>.js`:

```js
{ alt: 'Tyler, the Creator', src: '/live-music/DSC05584-live-music.webp', width: 1080, height: 1620, color: '#1a0f0f' },
```

For `/live-music`, alt should be **just the artist name** — it is shown on hover.

### When the label is not the description (`caption`)

`/live-music` tiles reveal a label on hover, and for an artist portrait that is the
same string as the alt text, so one field serves both. Where they differ — a
crowd or atmosphere frame that names no artist — add an optional `caption`:

```js
{ alt: 'Hand raised in the crowd under pink and blue light', caption: 'Crowd Work', src: '/live-music/A7400768-live-music.webp', width: 1080, height: 1620, color: '#7828b8' },
```

| field | drives |
|---|---|
| `alt` | the `<img>` accessible name, and the image sitemap `<image:title>` |
| `caption` | the hover label only |

`caption` is optional and falls back to `alt`, so an entry that does not need
one carries nothing extra.

Resist the temptation to put the label in `alt` instead. It is the shorter
edit, but a screen reader would then announce a category rather than a
photograph, and every crowd frame would share one identical sitemap title —
which image search treats as low value. Alt describes the frame; caption names
what the viewer is looking at.

An empty `alt` suppresses the hover label entirely and omits the sitemap
title, which is supported but rarely what you want: it also makes the photo
invisible to screen readers.

**4. Check and preview.**

```bash
npm run add-photos -- --check
npm run dev
```

**5. Commit** the two `public/` files and the manifest change together.

### Ordering

New photos are appended, so they land at the end of the gallery. To place one elsewhere, move its line in the manifest — the array order is the render order.

Ordering matters visually, and differently per breakpoint. Above 900px the
masonry galleries (`cars`, `places`, `events`, `sports`) fill four CSS columns
top-to-bottom, so a run of same-shaped photos leaves one column much longer
than the others — alternating landscape and portrait keeps it balanced.

Below 900px those four switch to a two-column row grid where a landscape spans
the full width (`spanWideOnMobile` in `src/lib/galleries/layout.js`). Rows
always stay full there, so ordering only affects rhythm: a run of consecutive
landscapes reads as a stack of full-bleed frames. An odd number of portraits
in a gallery leaves exactly one half-empty cell, which nothing in the ordering
can remove.

---

## Update an existing photo

Re-edited in Lightroom, or fixing a crop:

```bash
npm run add-photos -- places ~/Desktop/re-export --force
```

**Keep the filename identical.** The path is a live URL that is in the sitemap and indexed by Google; changing it loses that history and leaves a 404 behind.

`--force` re-derives both files, updates the dimensions and dominant colour in place, and **keeps the existing alt text** — hand-written captions are not overwritten. The entry stays in its position, so gallery order is unchanged.

---

## Re-export a whole gallery

Useful for fixing the size inconsistency below, or a global re-edit.

```bash
# 1. Export every photo in that gallery, filenames matching the current ones
# 2. Re-derive them all
npm run add-photos -- cars ~/Desktop/cars-reexport --force

# 3. Confirm nothing was lost or renamed
npm run add-photos -- --check
git status --short          # expect only modified files, no additions/deletions
```

If `git status` shows **added** or **deleted** files, a filename drifted — fix it before committing, or URLs break.

### Known inconsistency worth fixing

Landscape photos were exported two different ways:

| galleries | landscape sizing | `-hd` long edge |
|---|---|---|
| `bw`, `live-music`, `portraits`, `events` | long edge | **1620px** ✅ |
| `cars`, most of `places` | width | 1080px ⚠️ |

The width-constrained ones are 1.5× short of what the full-screen lightbox wants, so landscape shots there look softer when opened. Re-exporting `cars` and `places` with `--force` brings them onto the long-edge standard the script now uses.

This does not affect the grid — Next downscales `-hd` to whatever the tile needs either way. It only affects the lightbox.

---

## Remove a photo

1. Delete its line from `src/lib/galleries/<gallery>.js`
2. Delete both files: `public/<gallery>/<slug>.webp` and `<slug>-hd.webp`
3. `npm run add-photos -- --check` — flags an entry without files, or a file nothing references

A removed photo leaves a 404 at a URL Google may have indexed. For a photo that was live a long time, consider a redirect in `next.config.js` instead.

---

## Move a photo to another gallery

Use `/curate`: select one or more tiles, pick a target from **Send to…**, and
Save. They append to the bottom of the target gallery.

A move is three changes kept in step, which is why it is worth doing through
the tool rather than by hand:

| | |
|---|---|
| files | both sizes renamed to the target's suffix and moved into its folder |
| manifests | the entry leaves the source array and is appended to the target, `src` rewritten and `caption` dropped |
| redirects | the old URL 308s to the new one, both sizes, via `src/lib/galleries/moved-images.json` |

The redirect is the part that is easy to forget by hand. Gallery image URLs are
in the sitemap and indexed, and a rename would otherwise 404 one.

Alt text travels with the photo. It is not rewritten, so check it still reads
correctly in its new home — `/live-music` in particular wants the artist name, where
other galleries want a description.

Sends are staged: tiles mark as outgoing and Revert still restores them.
Nothing is written until Save, which updates both manifests in one request. If
anything about the move is invalid — a name collision in the target, a missing
file — the whole save is rejected before a single file is touched.

---

## What the script produces

Per photo, both **long-edge constrained** so landscape and portrait get equal treatment:

| file | long edge | used for |
|---|---|---|
| `<slug>.webp` | 675px | the canonical URL — sitemap and JSON-LD point here |
| `<slug>-hd.webp` | 1620px | what the grid and lightbox actually render |

The grid does not pay for the larger file: Next downscales `-hd` to the tile size. The extra pixels exist for the full-screen lightbox.

And the manifest entry:

```js
{ alt: '…', src: '/live-music/DSC05584-live-music.webp', width: 1080, height: 1620, color: '#1a0f0f' }
```

- `width`/`height` are the **`-hd`** dimensions. Tiles reserve this aspect ratio, which is what keeps CLS at 0.
- `color` is the dominant colour, painted while the photo loads so the grid looks settled rather than blank.

That one manifest feeds the gallery UI, the JSON-LD, and the image sitemap. There is nothing to keep in sync by hand.

### Deliberate behaviours

- **EXIF rotation is applied, then stripped.** Orientation is baked into the pixels rather than depending on the viewer, and no camera or GPS metadata ships.
- **Never upscales.** A source smaller than 1620 on the long edge produces a smaller `-hd` and warns, rather than inventing pixels.
- **Re-runs are safe.** Photos already registered are skipped unless `--force` is passed.
- **WebP quality 82** for both sizes (`QUALITY` in `scripts/add-photos.mjs`).

---

## Link preview cards and /work tiles

Both are **saved images**. Adding, reordering, moving or removing photos never
updates them; remake them by hand when you want them to change.

| what | file | set in |
|---|---|---|
| preview for `/` | `covers/home_og.jpg`, a screenshot of `/work` | `src/app/page.jsx` |
| preview for a gallery | `covers/<gallery>_og.jpg`, three photos side by side | `ogImage` in `registry.js` |
| `/work` tile | a gallery photo or `covers/<gallery>_cover.jpg` | `cover.image` in `registry.js` |

All preview cards here are 1200×630.

### When to remake

| you did this | check |
|---|---|
| added photos | nothing, unless you want one on a card or tile |
| removed a photo, or moved it to another gallery | the gallery's card (it still shows the photo) and its `cover.image` |
| changed a `/work` tile, a gallery's name or the gallery order | the `/` screenshot |

If `cover.image` points at a gallery photo, moving that photo renames the file
and breaks the tile. `npm test` catches it; pick another photo. Removing it in
`/curate` only unregisters it, so the test stays green until the file is deleted.

### A gallery's three-photo card

Name the gallery, then three of its photos, left to right, without `.webp`:

```bash
node -e '
const sharp = require("sharp");
const [gallery, ...slugs] = process.argv.slice(1);
Promise.all(slugs.map(async (slug, i) => ({
  input: await sharp(`public/${gallery}/${slug}-hd.webp`).resize(400, 630).toBuffer(),
  left: i * 400,
  top: 0,
})))
  .then((panels) => sharp({ create: { width: 1200, height: 630, channels: 3, background: "#000" } })
    .composite(panels).jpeg({ quality: 85 }).toFile(`public/covers/${gallery}_og.jpg`));
' live-music A7400474-live-music DSC05584-live-music DSC02184-live-music
```

Each panel is cropped from the middle of the photo, so portraits work best.
Open the file to check it before committing.

Do **not** use `add-photos -- --cover` for a gallery card: it takes one photo
and would replace the three-photo layout.

### The `/` screenshot

Do this after the change to `/work` is deployed.

1. Open https://www.anthonyfreay.com/work in Chrome.
2. Open DevTools (⌥⌘I), then the device toolbar (⇧⌘M).
3. Set the size to **1200 × 630** and the device pixel ratio to **1** (add it
   from the ⋮ menu if hidden).
4. Press ⇧⌘P and run **Capture screenshot**.
5. Convert it over the old card, then check it:

```bash
sips -s format jpeg -s formatOptions 85 ~/Downloads/<screenshot>.png --out public/covers/home_og.jpg
```

### A single-photo tile

`npm run add-photos -- --cover <gallery> <file>` writes a square
`<gallery>_cover.webp` for `/work`; point `cover.image` at it. It also
overwrites `<gallery>_og.jpg` with a single-photo card. If the three-photo card
was committed, `git restore public/covers/<gallery>_og.jpg` brings it back;
otherwise remake it **after** running this.

### Seeing a new preview

Messages keeps the preview it made when a link was sent. After deploying, send
the link with `?v=2` on the end to see the new one.

---

## Engagement sessions

`/engagement` is split by couple. The couples are the `sessions` of its entry in
`registry.js`, newest first, which is the card order.

**Add photos** to one couple at a time, from a folder of exports:

```bash
npm run add-photos -- engagement ~/exports --session alison-and-ned
```

Name exports `<camera-stem>-engagement`. A name ending in `-hd` is refused,
because that marks the large copy the script writes.

**Arrange** in `/curate`: pick `/engagement`, then the couple. Number 1 is the
card photo. **Send to** moves a photo to another couple or another gallery.
Cutting a photo leaves its two files in `public/engagement/`; delete them, or
`--check` fails. If the photo had been moved from another gallery, also delete
its entry in `moved-images.json`, or `npm test` fails.

**Add a couple:** add `{ slug, label }` to `sessions`, then add their photos.
For a link preview, make a card (three photos of theirs, see
[above](#link-preview-cards-and-work-tiles), saved as
`covers/engagement-<slug>_og.jpg`) and set `ogImage` on the session. Without
one the couple's page uses the gallery's card.

---

## Galleries: add, unlist, remove

`src/lib/galleries/registry.js` is the one list. The menus, `/work`, the 404
page, the sitemap, `/curate` and `add-photos` follow it, in its order.

**Add**

1. Add an entry to the registry. The slug must not be a route or a file name
   already in use, such as `home` (`npm test` checks). Set `layout` by hand: `grid` for all
   portrait, `masonry` if it mixes in landscape. Start with `listed: false`.
2. Create `src/lib/galleries/<slug>.js` containing `export const images = [`
   and `];` on two lines.
3. In `src/lib/galleries/index.js`, import it and add it to `manifests`.
4. `npm run add-photos -- <slug> <folder>`.
5. Make its tile first, if it needs its own, then its card: the tile command
   overwrites the card (see [above](#link-preview-cards-and-work-tiles)).
   Point `ogImage` and `cover.image` at them, set `listed: true`, and run
   `npm test`.

**Unlist**: set `listed: false`. The page keeps its address and asks search
engines not to index it. It is **not private**: anyone with the link can see
it. Its photos still work in `/curate` and as home page picks.

**Remove or rename**: old addresses are your call each time, and nothing
redirects them for you.

1. Move the photos worth keeping with `/curate` (this records redirects).
2. Delete the registry entry, the manifest, its lines in `index.js`,
   `public/<slug>/` and its covers.
3. In `next.config.js`, redirect `/<slug>` and any remaining image addresses.
4. Check `moved-images.json` and the legacy redirects for destinations inside
   `/<slug>/`, then run `npm test` and `add-photos -- --check`.

---

## The home page hero is separate

The landing page carousel does not use this script's files separately: it shows photos that already live in a gallery, listed by `src` in `src/lib/galleries/home.js` (first entry is the opening frame). Add the photo to its gallery first, then pick it in the **Home** tab of `/curate` (`npm run dev`, then `/curate`), which previews the carousel in both orientations and writes `home.js`. `/curate` keeps `home.js` valid when it moves or unregisters a photo, and `add-photos --check` verifies every pick is still registered.

---

## Troubleshooting

**"NxM is 1.3334 (~4:3); galleries take 3:2 only"** — the export is the wrong shape. Re-crop to 3:2 in Lightroom and re-export; the script will not crop for you, because deciding what leaves the frame is not its call. Other photos in the same run still go through, and the run exits non-zero.

**"source is only NxM; -hd wants 1620"** — the export was too small. Re-export at full resolution; the script will not upscale.

**`--check` reports a missing file** — a manifest entry has no image. Either the file was deleted, or a filename drifted between export and manifest.

**`--check` reports unreferenced** — an image in `public/` that no manifest mentions. Either register it (`--force` on that gallery) or delete it; unreferenced files ship to production and are never shown.

**A photo does not appear** — check the manifest entry exists and `src` matches the filename exactly, including case. Then restart `npm run dev`.
