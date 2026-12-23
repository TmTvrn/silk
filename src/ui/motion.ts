/** Moving things about on the page. */

const still = matchMedia("(prefers-reduced-motion: reduce)");
/** Whoever is looking has asked for things to keep still. */
export const calm = (): boolean => still.matches;

/** Shakes its head: that is as far as it goes. */
export const refuse = (n: Element, by = 3): void => {
  if (calm()) return;
  n.animate([0, -by, by * 0.8, -by * 0.4, 0].map((x) => ({ transform: `translateX(${x}px)` })), { duration: 220, easing: "ease-out" });
};
