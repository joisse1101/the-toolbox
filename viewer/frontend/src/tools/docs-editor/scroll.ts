// Brings an element into view, without movement for a user who asked for less of it.
export function scrollTo(element: Element | null | undefined, block: ScrollLogicalPosition) {
  if (!element) return;
  const isStill = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  element.scrollIntoView({ block, behavior: isStill ? 'auto' : 'smooth' });
}
