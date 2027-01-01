/**
 * What a click on a carousel photo should do: 'open' its gallery, 'centre' it
 * first because it is not the one in focus, or leave it to the 'browser', which
 * is opening it in a new tab or window.
 */
export const photoClickIntent = (event, index, currentIndex) => {
  const { button, metaKey, ctrlKey, shiftKey, altKey } = event;
  if (button !== 0 || metaKey || ctrlKey || shiftKey || altKey) return 'browser';
  return index === currentIndex ? 'open' : 'centre';
};
