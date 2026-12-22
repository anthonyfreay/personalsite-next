import GalleryHeading from '@/components/GalleryHeading';
import ImageGallery from '@/components/ImageGallery';
import { bw, withHd } from '@/lib/galleries';
import {
  imageGalleryJsonLd,
  breadcrumbJsonLd,
  siteGraphJsonLd,
} from '@/lib/structured-data';
import { shareTitle } from '@/lib/constants';

export const metadata = {
  title: 'Black & White | Anthony Freay',
  description: 'A collection of black and white photography by Anthony Freay. Rich, timeless, and classic shots.',
  alternates: {
    canonical: 'https://www.anthonyfreay.com/bw',
  },
  openGraph: {
    title: shareTitle('Black & White'),
    description: 'A collection of black and white photography by Anthony Freay. Rich, timeless, and classic shots.',
    images: [{ url: 'https://www.anthonyfreay.com/covers/bw_og.jpg', width: 1200, height: 630 }],
    url: 'https://www.anthonyfreay.com/bw',
  },
  twitter: {
    title: shareTitle('Black & White'),
    description: 'A collection of black and white photography by Anthony Freay. Rich, timeless, and classic shots.',
    images: ['https://www.anthonyfreay.com/covers/bw_og.jpg'],
  },
};

function BlackWhite() {
  const jsonLd = siteGraphJsonLd([
    imageGalleryJsonLd({
      name: 'Black & White Photography by Anthony Freay',
      description: 'A collection of black and white photography by Anthony Freay. Rich, timeless, and classic shots.',
      path: '/bw',
      images: imageData,
    }),
    breadcrumbJsonLd([
      { name: 'Home', path: '/' },
      { name: 'Work', path: '/work' },
      { name: 'B & W', path: '/bw' },
    ]),
  ]);

  return (
    <div className="flex flex-col min-h-screen">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <GalleryHeading path="/bw" title="Black & White Photography" />
      <p className="sr-only">
        A collection of black and white photography by Anthony Freay, a NYC-based photographer.
        These timeless, high-contrast images capture concerts, street scenes, and candid moments
        across New York City and beyond.
      </p>
      <div className="w-full my-2.5 flex-1">
        <ImageGallery images={imageData} />
      </div>
    </div>
  );
}

const imageData = withHd(bw);

export default BlackWhite;
