'use client';

import { useState, useCallback, memo } from 'react';
import GalleryImage from './GalleryImage';
import Lightbox from 'yet-another-react-lightbox';
import 'yet-another-react-lightbox/styles.css';
import styles from './ImageGallery.module.css';

/**
 * @param images        manifest entries, already run through withHd()
 * @param captionOnHover  reveal each image's alt text on hover. Opt-in, because
 *   it only makes sense where the alt names a subject (e.g. /live names the
 *   artist). Hover-capable pointers only - see the media query in the CSS.
 */
const ImageGallery = memo(({ images, captionOnHover = false }) => {
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [activeImage, setActiveImage] = useState(0);

  const openLightbox = useCallback((index) => {
    setActiveImage(index);
    setLightboxOpen(true);
  }, []);

  const closeLightbox = useCallback(() => {
    setLightboxOpen(false);
  }, []);

  const lightboxImages = images.map(image => ({
    ...image,
    src: image.hdSrc
  }));

  /*
    With captions on, the lightbox repeats the hover label on the open photo -
    on every device, since it is the only place a touch visitor sees the name.
    It replaces the default image slide because the caption has to sit inside
    the white frame, and the default slide gives no element sized to the
    photo: the image is letterboxed inside a full-viewport container.

    The frame shrink-wraps the image, which is capped at the slide rect the
    same way the default slide caps it - so no upscaling past the file's own
    size. It must not depend on manifest width/height: most /live entries
    predate those fields, and gating on them left most photos unlabelled.
  */
  const renderSlide = useCallback(({ slide, rect }) => {
    const label = slide.caption ?? slide.alt;
    if (!label) return undefined;
    return (
      <div
        className={styles.lightboxFrame}
        style={{ '--slide-w': `${rect.width}px`, '--slide-h': `${rect.height}px` }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- lightbox HD file, optimizer is off */}
        <img src={slide.src} alt={slide.alt} draggable={false} />
        <span className={styles.lightboxCaption} aria-hidden="true">{label}</span>
      </div>
    );
  }, []);

  return (
    <div>
      <div className={styles.gallery}>
        {images.map((image, index) => (
          <div
            key={image.src}
            className={`${styles.tile} cursor-pointer`}
            onClick={() => openLightbox(index)}
          >
            <GalleryImage
              // The 675px base file, not -hd. With the optimizer off there is
              // no downscaling step, so whatever is named here is what every
              // tile downloads - and -hd would ship 14MB of /live to a phone
              // showing 191px tiles. 675 slightly undershoots a 450 CSS px
              // retina tile; the lightbox still opens the full -hd.
              src={image.src}
              alt={image.alt}
              width={image.width ?? 1080}
              height={image.height ?? 1620}
              color={image.color}
              priority={index < 4}
              eager={index < 8}
              sizes="(max-width: 640px) 50vw, (max-width: 1023px) 33vw, 450px"
            />
            {/*
              The hover label and the alt text are different jobs, and on /live
              they stopped wanting the same string: alt describes the frame for
              screen readers and the image sitemap, while the label names the
              subject. They agree for an artist portrait, so `caption` is
              optional and falls back to `alt` -- only entries that need to
              differ carry one (the crowd frames, labelled "Crowd Work").

              The guard is load-bearing either way: the caption paints a dark
              gradient behind its text, so an empty label would fade in an
              empty shadow bar on hover.

              aria-hidden: for the fallback case this duplicates the alt text,
              which screen readers already announce. Purely a visual affordance.
            */}
            {captionOnHover && (image.caption ?? image.alt) && (
              <span className={styles.hoverCaption} aria-hidden="true">
                {image.caption ?? image.alt}
              </span>
            )}
          </div>
        ))}
      </div>

      {lightboxOpen && (
        <div>
          <Lightbox
            slides={lightboxImages}
            open={lightboxOpen}
            index={activeImage}
            controller={{ closeOnBackdropClick: true }}
            close={closeLightbox}
            className={styles.lightbox}
            animation={{ swipe: 0 }}
            render={captionOnHover ? { slide: renderSlide } : undefined}
          />
        </div>
      )}
    </div>
  );
});

ImageGallery.displayName = 'ImageGallery';

export default ImageGallery;
