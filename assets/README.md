# assets/

Source files that are version-controlled but **never deployed**. Excluded from
Vercel uploads via `.vercelignore`. Nothing in here is reachable at runtime —
if a file needs to be served, it belongs in `public/`.

## home-originals/

Full-resolution masters (26 JPEGs, ~350MB, up to 23.9MB each) of the old home
page wallpaper slideshow. **Retired:** the landing page is now a carousel of
gallery photos (`src/lib/galleries/home.js`), the served `public/home/` tiers
and `HomeClient.jsx` are gone, and nothing reads these files. They are kept
only as source material.

Do not move them back under `public/`: they were once deployed there by
accident and were publicly downloadable. The old tier sizes, `cwebp` commands
and the reasoning behind them are in git history before the carousel PR.
