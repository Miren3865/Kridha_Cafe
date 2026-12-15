/** Small 3D touches of the customer menu that need a little script. */
import React, { useEffect, useRef } from 'react';
import { MenuItem } from '../../types';
import { getMenuItemImage } from '../../utils/menuImages';

/** The café's own menu pictures in their light version: the PNG of the same name, cropped square around the product. */
export const lightImage = (url: string) => url.replace(/^\/images\/menu\/([\w-]+)\.png$/, '/images/menu/light/$1.webp');

export const customerImage = (item: MenuItem) => lightImage(getMenuItemImage(item));

/** The photo spins in an arc from the card down into the cart bar. */
export const flyToCart = (photo: HTMLElement | null) => {
  if (!photo?.animate || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const from = photo.getBoundingClientRect();
  const copy = photo.cloneNode(true) as HTMLElement;
  copy.className = '';
  copy.setAttribute('aria-hidden', 'true');
  copy.style.cssText = `position:fixed;left:${from.left}px;top:${from.top}px;width:${from.width}px;height:${from.height}px;object-fit:cover;border-radius:16px;z-index:40;pointer-events:none;margin:0`;
  document.body.appendChild(copy);
  // the bag in the cart bar: the page is at most 448px wide and centred
  const bagX = Math.max(0, (window.innerWidth - 448) / 2) + 50;
  const bagY = window.innerHeight - 50;
  const dx = bagX - (from.left + from.width / 2);
  const dy = bagY - (from.top + from.height / 2);
  const turn = (deg: number) => `perspective(600px) rotateY(${deg}deg)`;
  const flight = copy.animate(
    [
      { transform: `translate(0,0) ${turn(0)} scale(1)`, opacity: 1 },
      { transform: `translate(${dx * 0.4 + 50}px,${Math.min(dy * 0.3, 0) - 45}px) ${turn(200)} scale(.85)`, opacity: 1, offset: 0.4 },
      { transform: `translate(${dx}px,${dy}px) ${turn(540)} scale(.16)`, opacity: 0.7 },
    ],
    { duration: 560, easing: 'cubic-bezier(.45,.05,.6,1)' }
  );
  flight.onfinish = flight.oncancel = () => copy.remove();
};

/** One watcher for all cards: marks those outside the screen, so that they roll in when they enter. */
let edges: IntersectionObserver | null = null;
const watchEdges = () =>
  (edges ??= new IntersectionObserver(
    (entries) =>
      entries.forEach((e) => {
        const above = e.boundingClientRect.top < 0;
        e.target.classList.toggle('is-above', !e.isIntersecting && above);
        e.target.classList.toggle('is-below', !e.isIntersecting && !above);
      }),
    { rootMargin: '-24px 0px' }
  ));

/** For the box around a card ("c3d-roll"). */
export const useRollIn = () => {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    watchEdges().observe(el);
    return () => edges?.unobserve(el);
  }, []);
  return box;
};

/** Handlers that lean a card towards the finger while it is touched. */
export const tiltHandlers = {
  onPointerDown: (e: React.PointerEvent<HTMLElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - box.left) / box.width - 0.5;
    const y = (e.clientY - box.top) / box.height - 0.5;
    e.currentTarget.style.setProperty('--ry', `${x * 12}deg`);
    e.currentTarget.style.setProperty('--rx', `${y * -12}deg`);
  },
  onPointerUp: (e: React.PointerEvent<HTMLElement>) => level(e.currentTarget),
  onPointerCancel: (e: React.PointerEvent<HTMLElement>) => level(e.currentTarget),
  onPointerLeave: (e: React.PointerEvent<HTMLElement>) => level(e.currentTarget),
};

const level = (el: HTMLElement) => {
  el.style.removeProperty('--rx');
  el.style.removeProperty('--ry');
};
