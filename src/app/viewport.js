export const isPortraitViewport = () => window.matchMedia('(orientation: portrait)').matches;

export const prefersReducedMotion = () =>
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;
