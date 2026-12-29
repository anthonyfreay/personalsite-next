import Image from 'next/image';
import Link from 'next/link';
import SessionViewer from '@/components/SessionViewer';
import headingStyles from '@/components/GalleryHeading.module.css';
import { galleriesByRoute, withHd } from '@/lib/galleries';
import { sessionMetadata } from '@/lib/galleries/metadata';
import { findGallery, galleries } from '@/lib/galleries/registry';
import { sessionsWithPhotos } from '@/lib/galleries/sessions';
import {
  imageGalleryJsonLd,
  breadcrumbJsonLd,
  siteGraphJsonLd,
} from '@/lib/structured-data';

// Every session with photos is prebuilt; any other address is a 404.
export const dynamicParams = false;

const sessionsOf = (slug) =>
  sessionsWithPhotos(findGallery(slug), galleriesByRoute[`/${slug}`]);

// Both segments: a parent page's params, unlike a layout's, are not passed down.
export const generateStaticParams = () =>
  galleries.flatMap(({ slug: gallery }) =>
    sessionsOf(gallery).map(({ slug: session }) => ({ gallery, session }))
  );

const findSession = async (params) => {
  const { gallery, session } = await params;
  return {
    gallery: findGallery(gallery),
    session: sessionsOf(gallery).find((entry) => entry.slug === session),
  };
};

export async function generateMetadata({ params }) {
  const { gallery, session } = await findSession(params);
  return sessionMetadata(gallery, session);
}

export default async function SessionPage({ params }) {
  const { gallery, session } = await findSession(params);
  const parent = `/${gallery.slug}`;
  const path = `${parent}/${session.slug}`;
  const images = withHd(session.photos).map((image) => ({ ...image, caption: session.label }));
  const [first] = images;

  const jsonLd = siteGraphJsonLd([
    imageGalleryJsonLd({
      name: `${session.label} — ${gallery.jsonLdName}`,
      description: sessionMetadata(gallery, session).description,
      path,
      images,
    }),
    breadcrumbJsonLd([
      { name: 'Home', path: '/' },
      { name: 'Work', path: '/work' },
      { name: gallery.label, path: parent },
      { name: session.label, path },
    ]),
  ]);

  return (
    <div className="flex flex-col min-h-screen">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <h1 className={headingStyles.heading}>
        {session.label}
        <span className="sr-only"> — {gallery.heading}</span>
      </h1>
      {/* Behind the viewer, and all there is without JavaScript. */}
      <div className="flex flex-col items-center gap-3 p-4">
        <Image
          src={first.src}
          alt={first.alt}
          width={first.width ?? 1080}
          height={first.height ?? 1620}
          priority
          className="h-auto max-h-[70vh] w-auto max-w-full"
        />
        <Link href={parent}>All {gallery.label.toLowerCase()} sessions</Link>
      </div>
      <SessionViewer images={images} parent={parent} />
    </div>
  );
}
