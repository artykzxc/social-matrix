// Keep scientific state independent from the optional WebGL view.
export function watchInteractiveScene(host: HTMLElement, signal: AbortSignal, sync: () => void): void {
  const slide = host.closest('section');
  const deck = host.closest('.reveal');
  const observer = new MutationObserver(sync);
  if (slide) observer.observe(slide, { attributes: true, attributeFilter: ['class'] });
  if (deck) observer.observe(deck, { attributes: true, attributeFilter: ['class'] });
  document.addEventListener('visibilitychange', sync, { signal });
  signal.addEventListener('abort', () => observer.disconnect(), { once: true });
}
export function interactiveSceneActive(host: HTMLElement): boolean {
  return !document.hidden && !!host.closest('section')?.classList.contains('present') &&
    !host.closest('.reveal')?.classList.contains('overview');
}
