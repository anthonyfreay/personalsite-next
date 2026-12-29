'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { reconcilePicks } from '@/lib/galleries/reconcile-picks';
import { findGallery } from '@/lib/galleries/registry';
import styles from './Curate.module.css';
import homeStyles from './CurateHome.module.css';

/**
 * The landing page carousel: pick photos from a contact sheet of every
 * gallery, order them, preview, save.
 *
 * Click a photo in the sheet to add it to the end of the selection, and again
 * to take it out. Drag in the selection to reorder, or use the star to make a
 * photo the opening frame (the first one is what the page opens on). Nothing
 * is written until Save, which rewrites src/lib/galleries/home.js.
 *
 * The preview is an iframe on /curate/preview, which renders the real
 * carousel. An iframe, not a scaled div, because the carousel switches layout
 * on the viewport's orientation: only a frame with its own viewport shows the
 * horizontal and the vertical layout faithfully. It previews the unsaved
 * selection.
 */

// Logical viewport sizes the preview is rendered at, then scaled down to fit.
const PREVIEWS = {
  landscape: { label: 'Landscape', width: 1280, height: 720, scale: 0.44 },
  portrait: { label: 'Portrait', width: 390, height: 844, scale: 0.66 },
};

// The slot reserved for the preview is as big as the larger of the two, so
// toggling orientation never resizes the column and reflows the contact sheet
// beside it. Each preview is centred inside it.
const SLOT_WIDTH = Math.max(...Object.values(PREVIEWS).map((p) => p.width * p.scale));
const SLOT_HEIGHT = Math.max(...Object.values(PREVIEWS).map((p) => p.height * p.scale));

// Wait for the selection to settle before reloading the iframe.
const PREVIEW_DELAY_MS = 400;

const isSameOrder = (a, b) => a.length === b.length && a.every((src, i) => src === b[i]);

// What to tell the user after their unsaved picks were reconciled.
const reconcileNote = ({ moved, dropped }) =>
  [moved && `${moved} moved`, dropped && `${dropped} removed`].filter(Boolean).join(', ');

const previewUrl = (picks) =>
  `/curate/preview?picks=${encodeURIComponent(picks.join(','))}`;

export default function CurateHome({ active }) {
  const [photos, setPhotos] = useState([]);
  const [picks, setPicks] = useState([]);
  const [baseline, setBaseline] = useState([]);
  const [status, setStatus] = useState({ state: 'loading' });
  const [orientation, setOrientation] = useState('landscape');
  const [previewPicks, setPreviewPicks] = useState(null);
  const [reloads, setReloads] = useState(0);
  const dragFrom = useRef(null);
  // The load below finishes after renders it did not see; it reads the latest
  // selection from here.
  const selection = useRef({ picks, baseline });
  const discardEdits = useRef(false);
  useEffect(() => {
    selection.current = { picks, baseline };
  }, [picks, baseline]);

  // The site navbar is sticky, so the toolbar starts below it; measured, as in
  // the Galleries tab, because a stale constant would tuck controls under it.
  const [navOffset, setNavOffset] = useState(0);
  useEffect(() => {
    const nav = document.querySelector('nav');
    if (!nav) return undefined;
    const sync = () => setNavOffset(nav.getBoundingClientRect().height);
    sync();
    const observer = new ResizeObserver(sync);
    observer.observe(nav);
    return () => observer.disconnect();
  }, []);

  // Reloads on every return to this tab: the Galleries tab may have moved or
  // removed photos in the meantime.
  useEffect(() => {
    if (!active) return undefined;
    let current = true;
    (async () => {
      try {
        const response = await fetch('/api/curate/home');
        const data = await response.json();
        if (!current) return;
        if (!response.ok) throw new Error(data.error ?? 'Failed to load');
        const edited = !isSameOrder(selection.current.picks, selection.current.baseline);
        const kept =
          edited && !discardEdits.current
            ? reconcilePicks(
                selection.current.picks,
                new Set(data.photos.map((photo) => photo.src)),
                data.moved
              )
            : null;
        discardEdits.current = false;
        const next = kept ? kept.picks : data.picks;
        setPhotos(data.photos);
        setPicks(next);
        setBaseline(data.picks);
        setPreviewPicks(next);
        setStatus({ state: 'idle', note: kept ? reconcileNote(kept) : '' });
      } catch (error) {
        if (!current) return;
        // A Revert that could not load is over; it must not discard later edits.
        discardEdits.current = false;
        setStatus({ state: 'error', message: error.message });
      }
    })();
    return () => { current = false; };
  }, [active, reloads]);

  const bySrc = useMemo(() => new Map(photos.map((photo) => [photo.src, photo])), [photos]);
  const position = useMemo(() => new Map(picks.map((src, index) => [src, index + 1])), [picks]);
  const byGallery = useMemo(() => {
    const groups = new Map();
    photos.forEach((photo) => {
      if (!groups.has(photo.gallery)) groups.set(photo.gallery, []);
      groups.get(photo.gallery).push(photo);
    });
    return [...groups];
  }, [photos]);

  const dirty = !isSameOrder(picks, baseline);

  useEffect(() => {
    if (!dirty) return undefined;
    const warn = (event) => event.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  // Reloading the iframe on every click would flash through each intermediate
  // state; wait until the selection has been still for a moment.
  useEffect(() => {
    if (previewPicks === null) return undefined;
    const timer = setTimeout(() => setPreviewPicks(picks), PREVIEW_DELAY_MS);
    return () => clearTimeout(timer);
  }, [picks, previewPicks]);

  const toggle = useCallback((src) => {
    setPicks((current) =>
      current.includes(src) ? current.filter((value) => value !== src) : [...current, src]
    );
  }, []);

  const makeOpening = useCallback((src) => {
    setPicks((current) => [src, ...current.filter((value) => value !== src)]);
  }, []);

  const moveTo = useCallback((from, to) => {
    if (from === to) return;
    setPicks((current) => {
      const next = [...current];
      const [moved] = next.splice(from, 1);
      next.splice(to, 0, moved);
      return next;
    });
  }, []);

  const onDragOver = useCallback(
    (event, index) => {
      event.preventDefault();
      const from = dragFrom.current;
      if (from === null || from === index) return;
      moveTo(from, index);
      dragFrom.current = index;
    },
    [moveTo]
  );

  const revert = useCallback(() => {
    discardEdits.current = true;
    setReloads((n) => n + 1);
  }, []);

  const save = useCallback(async () => {
    setStatus({ state: 'saving' });
    try {
      const response = await fetch('/api/curate/home', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ picks }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? 'Failed to save');
      setBaseline(picks);
      setStatus({ state: 'saved', message: `${data.count} photos` });
    } catch (error) {
      setStatus({ state: 'error', message: error.message });
    }
  }, [picks]);

  const preview = PREVIEWS[orientation];

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <div>
          <h1 className={styles.title}>Home</h1>
          <p className={styles.subtitle}>
            Pick the photos for the landing page from any gallery, in the order they
            should appear. The first one is the opening frame. Nothing is written until
            you save.
          </p>
        </div>
      </header>

      <div className={styles.toolbar} style={{ top: navOffset }}>
        <div className={styles.actions}>
          <button
            type="button"
            className={styles.reset}
            onClick={revert}
            disabled={!dirty || status.state === 'saving' || status.state === 'loading'}
          >
            Revert
          </button>
          <button
            type="button"
            className={styles.save}
            onClick={save}
            disabled={
              !dirty || picks.length === 0 || status.state === 'saving' || status.state === 'loading'
            }
          >
            {status.state === 'saving' ? 'Saving…' : 'Save'}
          </button>
        </div>

        <p className={styles.status} role="status">
          {status.state === 'error' && <span className={styles.error}>{status.message}</span>}
          {status.state === 'loading' && 'Loading…'}
          {status.state === 'saved' && `Saved — ${status.message}`}
          {status.state === 'idle' &&
            `${picks.length} selected${dirty ? ' — unsaved' : ''}${picks.length === 0 ? ' (save needs at least one)' : ''}${status.note ? `. Updated from Galleries: ${status.note}` : ''}`}
        </p>
      </div>

      <div className={homeStyles.layout}>
        <div className={homeStyles.main}>
          <section aria-label="Selected photos">
            <h2 className={homeStyles.heading}>Selected, in order</h2>
            {picks.length === 0 ? (
              <p className={homeStyles.empty}>Nothing selected. Click photos below to add them.</p>
            ) : (
              <ol className={homeStyles.selection}>
                {picks.map((src, index) => {
                  const photo = bySrc.get(src);
                  return (
                    <li
                      key={src}
                      className={homeStyles.chosen}
                      draggable
                      onDragStart={() => { dragFrom.current = index; }}
                      onDragOver={(event) => onDragOver(event, index)}
                      onDragEnd={() => { dragFrom.current = null; }}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={src} alt={photo?.alt ?? src} draggable={false} />
                      <span className={styles.badge}>{index + 1}</span>
                      {index === 0 ? (
                        <span className={homeStyles.opening}>Opening</span>
                      ) : (
                        <button
                          type="button"
                          className={homeStyles.star}
                          onClick={() => makeOpening(src)}
                          aria-label={`Make ${photo?.alt || src} the opening frame`}
                          title="Make opening frame"
                        >
                          ★
                        </button>
                      )}
                      <button
                        type="button"
                        className={homeStyles.remove}
                        onClick={() => toggle(src)}
                        aria-label={`Remove ${photo?.alt || src}`}
                      >
                        ✕
                      </button>
                    </li>
                  );
                })}
              </ol>
            )}
          </section>

          {byGallery.map(([gallery, items]) => (
            <section key={gallery} aria-label={`/${gallery} photos`}>
              <h2 className={homeStyles.heading}>
                /{gallery}
                {findGallery(gallery)?.listed === false && ' (unlisted)'}{' '}
                <span className={homeStyles.count}>{items.length}</span>
              </h2>
              <div className={homeStyles.sheet}>
                {items.map((photo) => {
                  const place = position.get(photo.src);
                  return (
                    <button
                      key={photo.src}
                      type="button"
                      className={`${homeStyles.tile} ${place ? homeStyles.picked : ''}`}
                      onClick={() => toggle(photo.src)}
                      aria-pressed={Boolean(place)}
                      aria-label={`${place ? 'Remove' : 'Add'} ${photo.alt || photo.src}`}
                      title={photo.alt}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={photo.src} alt="" loading="lazy" draggable={false} />
                      {place && <span className={styles.badge}>{place}</span>}
                    </button>
                  );
                })}
              </div>
            </section>
          ))}
        </div>

        <aside className={homeStyles.previewColumn} style={{ top: navOffset + 56 }}>
          <div className={styles.actions}>
            {Object.entries(PREVIEWS).map(([id, { label }]) => (
              <button
                key={id}
                type="button"
                className={styles.reset}
                aria-pressed={orientation === id}
                onClick={() => setOrientation(id)}
              >
                {label}
              </button>
            ))}
          </div>
          <div className={homeStyles.previewSlot} style={{ width: SLOT_WIDTH, height: SLOT_HEIGHT }}>
            {previewPicks && previewPicks.length > 0 ? (
              <div
                className={homeStyles.previewFrame}
                style={{
                  width: preview.width * preview.scale,
                  height: preview.height * preview.scale,
                }}
              >
                <iframe
                  title="Landing page preview"
                  src={previewUrl(previewPicks)}
                  style={{
                    width: preview.width,
                    height: preview.height,
                    transform: `scale(${preview.scale})`,
                  }}
                />
              </div>
            ) : (
              <p className={homeStyles.empty}>Select photos to see the preview.</p>
            )}
          </div>
        </aside>
      </div>
    </main>
  );
}
