'use client';

import { useState } from 'react';
import CurateClient from './CurateClient';
import CurateHome from './CurateHome';
import styles from './Curate.module.css';

/**
 * Galleries and Home are two editors over the same manifests, so they share
 * one page. Both stay mounted once opened and are only hidden: switching tabs
 * must not throw away unsaved edits in the one you left.
 */
export default function CurateTabs({ galleries }) {
  const [tab, setTab] = useState('galleries');
  // Home loads every photo in every gallery; skip that until it is wanted.
  const [homeOpened, setHomeOpened] = useState(false);

  const choose = (next) => {
    if (next === 'home') setHomeOpened(true);
    setTab(next);
  };

  return (
    <>
      <div className={styles.tabs} role="tablist" aria-label="Curate">
        {[
          ['galleries', 'Galleries'],
          ['home', 'Home'],
        ].map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            className={styles.tab}
            onClick={() => choose(id)}
          >
            {label}
          </button>
        ))}
      </div>

      <div hidden={tab !== 'galleries'}>
        <CurateClient galleries={galleries} />
      </div>
      {homeOpened && (
        <div hidden={tab !== 'home'}>
          <CurateHome active={tab === 'home'} />
        </div>
      )}
    </>
  );
}
