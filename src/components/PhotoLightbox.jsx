'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Lightbox from 'yet-another-react-lightbox';
import 'yet-another-react-lightbox/styles.css';
import styles from './PhotoLightbox.module.css';

/*
  A photo with its label, a caption or a count, printed on it. It replaces the
  default image slide because the label has to sit inside the white frame, and
  the default slide gives no element sized to the photo: the image is
  letterboxed inside a full-viewport container.

  The frame shrink-wraps the image, which is capped at the slide rect the
  same way the default slide caps it - so no upscaling past the file's own
  size. It must not depend on manifest width/height: most /live-music entries
  predate those fields, and gating on them left most photos unlabelled.
*/
const renderLabelledSlide = ({ slide, rect }) => {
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
};

// The home carousel's arrows, in place of the library's chevrons.
const renderPreviousArrow = () => <span aria-hidden="true">&larr;</span>;
const renderNextArrow = () => <span aria-hidden="true">&rarr;</span>;

// Further than a finger or mouse wanders during a tap.
const DRAG_PIXELS = 10;

/*
  A swipe that starts and ends on the same button also arrives as a click on
  it, which moved two photos. Such clicks are stopped before the button hears
  them. Keyboard and screen reader clicks (detail 0) always count.
*/
function useIgnoreDragClicks() {
  useEffect(() => {
    let startX = 0;
    const onPointerDown = (event) => {
      startX = event.clientX;
    };
    const onClick = (event) => {
      if (event.detail === 0 || Math.abs(event.clientX - startX) <= DRAG_PIXELS) return;
      if (event.target.closest('.yarl__navigation_prev, .yarl__navigation_next')) {
        event.stopPropagation();
      }
    };
    document.addEventListener('pointerdown', onPointerDown, true);
    document.addEventListener('click', onClick, true);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown, true);
      document.removeEventListener('click', onClick, true);
    };
  }, []);
}

// Changing at once lifts the library's own pacing, so a held arrow key raced.
const HELD_KEY_STEP_MS = 150;

function usePacedArrowKeys() {
  useEffect(() => {
    let lastAt = 0;
    const onKeyDown = (event) => {
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
      if (event.repeat && event.timeStamp - lastAt < HELD_KEY_STEP_MS) {
        event.stopPropagation();
        return;
      }
      lastAt = event.timeStamp;
    };
    document.addEventListener('keydown', onKeyDown, true);
    return () => document.removeEventListener('keydown', onKeyDown, true);
  }, []);
}

/**
 * The full-screen viewer every gallery opens.
 *
 * @param images     manifest entries, already run through withHd()
 * @param captioned  print each image's `caption`, or failing that its alt, on the photo
 * @param counter    print "3 / 8" there instead
 */
export default function PhotoLightbox({
  images,
  index,
  onClose,
  captioned = false,
  counter = false,
}) {
  // Memoised: this maps a full gallery and would otherwise run on every render.
  const slides = useMemo(
    () =>
      images.map((image, position) => ({
        ...image,
        src: image.hdSrc,
        ...(counter && { caption: `${position + 1} / ${images.length}` }),
      })),
    [images, counter]
  );

  // The library calls close once per Escape or click, even while it is already
  // fading out, and a caller may step back in history each time.
  const closed = useRef(false);
  const closeOnce = useCallback(() => {
    if (closed.current) return;
    closed.current = true;
    onClose();
  }, [onClose]);

  useIgnoreDragClicks();
  usePacedArrowKeys();

  // The tap areas are sized from the photo on show (see the stylesheet), whose
  // shape manifests leave out for the 1080x1620 portrait default.
  const [viewed, setViewed] = useState(index);
  const { width = 1080, height = 1620 } = images[viewed] ?? {};

  return (
    <Lightbox
      on={{ view: ({ index: position }) => setViewed(position) }}
      styles={{ root: { '--ratio': width / height, '--natural': `${width}px` } }}
      slides={slides}
      open
      index={index}
      controller={{ closeOnBackdropClick: true }}
      close={closeOnce}
      className={styles.lightbox}
      // A swipe slides; a tap, arrow or key changes the photo at once.
      animation={{ swipe: 300, navigation: 0 }}
      render={{
        iconPrev: renderPreviousArrow,
        iconNext: renderNextArrow,
        slide: captioned || counter ? renderLabelledSlide : undefined,
      }}
    />
  );
}
