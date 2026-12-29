import GalleryHeading from '@/components/GalleryHeading';
import ImageGallery from '@/components/ImageGallery';
import MasonryImageGallery from '@/components/MasonryImageGallery';
import { galleriesByRoute, withHd } from '@/lib/galleries';
import { layoutOptions } from '@/lib/galleries/layout';
import { galleryMetadata } from '@/lib/galleries/metadata';
import { galleries, findGallery } from '@/lib/galleries/registry';
import {
  imageGalleryJsonLd,
  breadcrumbJsonLd,
  siteGraphJsonLd,
} from '@/lib/structured-data';

// Every gallery, listed or not, is prebuilt; any other address is a 404.
export const dynamicParams = false;

export const generateStaticParams = () => galleries.map(({ slug }) => ({ gallery: slug }));

export async function generateMetadata({ params }) {
  const { gallery } = await params;
  return galleryMetadata(findGallery(gallery));
}

export default async function GalleryPage({ params }) {
  const { gallery: slug } = await params;
  const { label, heading, description, intro, jsonLdName, layout, captionOnHover } =
    findGallery(slug);
  const path = `/${slug}`;
  const images = withHd(galleriesByRoute[path]);

  const jsonLd = siteGraphJsonLd([
    imageGalleryJsonLd({ name: jsonLdName, description, path, images }),
    breadcrumbJsonLd([
      { name: 'Home', path: '/' },
      { name: 'Work', path: '/work' },
      { name: label, path },
    ]),
  ]);

  const header = (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <GalleryHeading path={path} title={heading} />
      <p className="sr-only">{intro}</p>
    </>
  );

  // The two layouts wrap the page differently; see the note on gallery
  // wrappers in CLAUDE.md before unifying them.
  if (layout === 'masonry') {
    return (
      <>
        {header}
        <div className="flex flex-col min-h-screen">
          <div className="w-full flex-1">
            <MasonryImageGallery images={images} {...layoutOptions(slug)} />
          </div>
        </div>
      </>
    );
  }

  return (
    <div className="flex flex-col min-h-screen">
      {header}
      <div className="w-full my-2.5 flex-1">
        <ImageGallery images={images} captionOnHover={captionOnHover} />
      </div>
    </div>
  );
}
