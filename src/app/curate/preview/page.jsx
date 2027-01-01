// Dev-only: the landing page for an explicit list of photos, so the Home tab of
// /curate can preview a selection that has not been saved. It is rendered in an
// iframe, whose own viewport is what the carousel's orientation query sees, so
// the preview is the real component at a real size rather than a lookalike.
//
// `?picks=` is a comma-separated list of photo srcs. Runs only under
// `npm run dev`; a production build renders the 404 page instead.

import { notFound } from 'next/navigation';
import HomeCarousel from '@/app/HomeCarousel';
import { resolveHomePhotos } from '@/lib/galleries';

export const metadata = {
  title: 'Curate preview',
  robots: { index: false, follow: false },
};

export default async function CuratePreviewPage({ searchParams }) {
  if (process.env.NODE_ENV !== 'development') notFound();

  const { picks = '' } = await searchParams;
  const sources = String(picks).split(',').filter(Boolean);

  // No links: a click would swap the preview for a gallery page.
  const photos = resolveHomePhotos(sources).map((photo) => ({ ...photo, gallery: null }));
  return <HomeCarousel photos={photos} />;
}
