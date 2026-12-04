/** Scroll to a section and move keyboard focus there, so keyboard and screen-reader users land where they look. */
export function scrollToSection(id: string, reducedMotion: boolean) {
  const target = document.getElementById(id);
  if (!target) return;
  target.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'start' });
  if (!target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1');
  target.focus({ preventScroll: true });
}
