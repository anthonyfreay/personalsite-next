'use client';

import { useCallback, useState } from 'react';
import { useRouter } from 'next/navigation';
import PhotoLightbox from './PhotoLightbox';

/**
 * A session's own page, reached by its address, opens straight into the viewer.
 * Closing it goes to the cards.
 */
export default function SessionViewer({ images, parent }) {
  const router = useRouter();
  const [open, setOpen] = useState(true);

  const close = useCallback(() => {
    setOpen(false);
    router.replace(parent);
  }, [router, parent]);

  if (!open) return null;

  return <PhotoLightbox images={images} index={0} onClose={close} captioned counter />;
}
