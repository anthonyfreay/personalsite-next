// Dev-only gallery curation tool. Not part of the public site.
//
// Galleries tab: reorder photos or drop them from a gallery, then write the new
// order back to src/lib/galleries/<gallery>.js as a reviewable diff. Home tab:
// choose and order the landing page carousel, written to home.js. Runs only under
// `npm run dev`; a production build renders the 404 page instead.

import { notFound } from 'next/navigation';
import { GALLERIES } from '@/lib/galleries/manifest-io';
import CurateTabs from './CurateTabs';

export const metadata = {
  title: 'Curate',
  robots: { index: false, follow: false },
};

export default function CuratePage() {
  if (process.env.NODE_ENV !== 'development') notFound();

  return <CurateTabs galleries={GALLERIES} />;
}
