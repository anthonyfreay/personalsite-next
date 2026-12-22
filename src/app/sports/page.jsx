import GalleryHeading from '@/components/GalleryHeading';
import SportsClient from './SportsClient';
import { sports as allImages } from '@/lib/galleries';
import {
  imageGalleryJsonLd,
  breadcrumbJsonLd,
  siteGraphJsonLd,
} from '@/lib/structured-data';
import { shareTitle } from '@/lib/constants';

export const metadata = {
  title: 'Sports | Anthony Freay',
  description: 'Sports photography by Anthony Freay. Football, tennis and cycling, from the stands and the roadside.',
  alternates: {
    canonical: 'https://www.anthonyfreay.com/sports',
  },
  openGraph: {
    title: shareTitle('Sports'),
    description: 'Sports photography by Anthony Freay. Football, tennis and cycling, from the stands and the roadside.',
    images: [{ url: 'https://www.anthonyfreay.com/covers/sports_og.jpg', width: 1200, height: 630 }],
    url: 'https://www.anthonyfreay.com/sports',
  },
  twitter: {
    title: shareTitle('Sports'),
    description: 'Sports photography by Anthony Freay. Football, tennis and cycling, from the stands and the roadside.',
    images: ['https://www.anthonyfreay.com/covers/sports_og.jpg'],
  },
};

export default function Sports() {
  const jsonLd = siteGraphJsonLd([
    imageGalleryJsonLd({
      name: 'Sports Photography by Anthony Freay',
      description: 'Sports photography by Anthony Freay. Football, tennis and cycling, from the stands and the roadside.',
      path: '/sports',
      images: allImages,
    }),
    breadcrumbJsonLd([
      { name: 'Home', path: '/' },
      { name: 'Work', path: '/work' },
      { name: 'Sports', path: '/sports' },
    ]),
  ]);

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <GalleryHeading path="/sports" title="Sports Photography" />
      <p className="sr-only">
        Sports photography by Anthony Freay, a New York City-based photographer.
        This gallery spans La Liga football at Sevilla&apos;s Ramón Sánchez-Pizjuán and
        France internationals, tennis at the US Open, and road cycling — shot from the
        stands, the sideline and the roadside.
      </p>
      <SportsClient />
    </>
  );
}
