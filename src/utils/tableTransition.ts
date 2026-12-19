/**
 * Joins the 3D map and a table's menu page into one movement. They are two screens that replace
 * each other, so each leaves something for the other:
 *  - going in, the map leaves its place on screen, and the menu's green wall grows out of it;
 *  - going back, the menu leaves its wall behind, which melts away over the map.
 */
let mapPlace: { rect: DOMRect; at: number } | null = null;

/** The map has turned green and is about to open a table. */
export const leaveMapPlace = (el: Element | null) => {
  mapPlace = el ? { rect: el.getBoundingClientRect(), at: performance.now() } : null;
};

/** The CSS inset the wall starts from inside `page`; null when the table was not opened from the 3D map. */
export const takeMapInset = (page: Element): string | null => {
  // good for a moment only, and not used up: in development React runs this twice
  if (!mapPlace || performance.now() - mapPlace.at > 1000) return null;
  const m = mapPlace.rect;
  const p = page.getBoundingClientRect();
  const px = (n: number) => `${Math.max(0, Math.round(n))}px`;
  return `inset(${px(m.top - p.top)} ${px(p.right - m.right)} ${px(p.bottom - m.bottom)} ${px(m.left - p.left)} round 16px)`;
};

const MELT_MS = 420;

/** Leaves a copy of the wall over the next screen and lets it melt away. */
export const meltWall = (wall: Element | null) => {
  if (!wall || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
  const r = wall.getBoundingClientRect();
  const copy = document.createElement('div');
  copy.className = 'ot-wall';
  copy.setAttribute('aria-hidden', 'true');
  copy.style.cssText = `position:fixed;inset:auto;left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px;z-index:60;pointer-events:none`;
  document.body.appendChild(copy);
  const melt = copy.animate([{ opacity: 1 }, { opacity: 0 }], { duration: MELT_MS, easing: 'ease-out', fill: 'forwards' });
  melt.onfinish = melt.oncancel = () => copy.remove();
};
