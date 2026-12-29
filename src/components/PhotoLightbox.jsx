'use client';

import { useCallback, useMemo } from 'react';
import Lightbox from 'yet-another-react-lightbox';
import Counter from 'yet-another-react-lightbox/plugins/counter';
import 'yet-another-react-lightbox/styles.css';
import 'yet-another-react-lightbox/plugins/counter.css';
import styles from './PhotoLightbox.module.css';

/**
 * The full-screen viewer every gallery opens.
 *
 * @param images     manifest entries, already run through withHd()
 * @param captioned  print each image's `caption`, or failing that its alt, on the photo
 * @param counter    show "3 / 8"
 */
export default function PhotoLightbox({
  images,
  index,
  onClose,
  captioned = false,
  counter = false,
}) {
  // Memoised: this maps a full gallery and would otherwise run on every render.
  const slides = useMemo(() => images.map((image) => ({ ...image, src: image.hdSrc })), [images]);

  /*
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
        className={styles.frame}
        style={{ '--slide-w': `${rect.width}px`, '--slide-h': `${rect.height}px` }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- lightbox HD file, optimizer is off */}
        <img src={slide.src} alt={slide.alt} draggable={false} />
        <span className={styles.caption} aria-hidden="true">{label}</span>
      </div>
    );
  }, []);

  return (
    <Lightbox
      slides={slides}
      open
      index={index}
      controller={{ closeOnBackdropClick: true }}
      close={onClose}
      className={styles.lightbox}
      animation={{ swipe: 0 }}
      plugins={counter ? [Counter] : []}
      render={captioned ? { slide: renderSlide } : undefined}
    />
  );
}
