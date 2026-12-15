import React, { useEffect, useRef, useState } from 'react';
import type { Engine } from './three/engine';
import { StageView, wants3D } from './three/views';

let engine: Promise<Engine | null> | null = null;
let failed = false;

/** Downloads the 3D code once, when the phone has nothing more important to do. */
const loadEngine = () =>
  (engine ??= new Promise<void>((resolve) => {
    if (window.requestIdleCallback) window.requestIdleCallback(() => resolve(), { timeout: 2500 });
    else setTimeout(resolve, 400);
  })
    .then(() => import('./three/engine'))
    .then((m) => new m.Engine())
    .catch((err) => {
      console.warn('3D is not available, using pictures.', err);
      failed = true;
      return null;
    }));

interface Props {
  view: StageView;
  /** Shown until the 3D is ready, and always on phones without 3D. */
  fallback?: React.ReactNode;
  /** Must position the box ("relative" or "absolute") and give it a size. */
  className: string;
  /** Keep false while the screen still loads something the customer is waiting for. */
  ready?: boolean;
}

/** A 3D picture. Purely decorative: every screen works the same without it. One per screen. */
export const Stage3D: React.FC<Props> = ({ view, fallback, className, ready = true }) => {
  const host = useRef<HTMLDivElement>(null);
  const latest = useRef(view);
  latest.current = view;
  const [live, setLive] = useState(false);

  useEffect(() => {
    const el = host.current;
    if (!el || !ready || failed || !wants3D()) return;
    let gone = false;
    let mounted: Engine | null = null;
    loadEngine()
      .then(async (e) => {
        if (!e || gone) return;
        mounted = e;
        e.onLost = () => {
          failed = true;
          setLive(false);
        };
        if ((await e.mount(el, latest.current)) && !gone) {
          e.show(latest.current);
          setLive(true);
        }
      })
      .catch((err) => console.warn('3D picture could not be shown.', err));
    return () => {
      gone = true;
      mounted?.unmount(el);
    };
  }, [ready]);

  useEffect(() => {
    if (live) void engine?.then((e) => e?.show(view));
  }, [view, live]);

  return (
    <div className={className} aria-hidden>
      {fallback && (
        <div
          className={`absolute inset-0 flex items-center justify-center transition-opacity duration-300 ${live ? 'opacity-0' : ''}`}
        >
          {fallback}
        </div>
      )}
      <div ref={host} className={`absolute inset-0 touch-pan-y transition-opacity duration-300 ${live ? '' : 'opacity-0'}`} />
    </div>
  );
};
