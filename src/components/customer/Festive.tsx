/** The decorations of a season or festival theme: what falls in the dark headers and what hangs from the top. */
import React, { useState } from 'react';
import { CustomerTheme, Falling } from '../../data/customerThemes';
import { useCustomerTheme } from '../../services/customerTheme';
import './festive.css';

const star = (points: number, inner: number) =>
  Array.from({ length: points * 2 }, (_, i) => {
    const r = i % 2 ? inner : 11;
    const a = (i / points) * Math.PI - Math.PI / 2;
    return `${(12 + r * Math.cos(a)).toFixed(1)},${(12 + r * Math.sin(a)).toFixed(1)}`;
  }).join(' ');

/** Each drawn in a 24 by 24 box. */
const SHAPES: Record<Exclude<Falling, 'gulal'>, (colour: string) => React.ReactNode> = {
  snow: (c) => (
    <g stroke={c} strokeWidth="1.8" strokeLinecap="round" fill="none">
      {[0, 60, 120].map((turn) => (
        <path key={turn} transform={`rotate(${turn} 12 12)`} d="M12 2v20M9 4.5l3 3 3-3M9 19.5l3-3 3 3" />
      ))}
    </g>
  ),
  petal: (c) => <path fill={c} d="M12 2c6 4 8 11 0 20C4 13 6 6 12 2z" />,
  drop: (c) => <path stroke={c} strokeWidth="1.6" strokeLinecap="round" d="M12 1v20" />,
  kite: (c) => (
    <>
      <path fill={c} d="M12 0l8 8-8 9-8-9zM12 16l3 4H9z" />
      <path stroke="#fff" strokeOpacity=".7" strokeWidth=".8" fill="none" d="M12 0v17M4 8q8-4 16 0" />
    </>
  ),
  heart: (c) => <path fill={c} d="M12 21C2 14 1 9 3.5 5.5 6 2.5 10 3 12 7c2-4 6-4.5 8.5-1.5C23 9 22 14 12 21z" />,
  firework: (c) => (
    <>
      {Array.from({ length: 12 }, (_, i) => (
        <g key={i} transform={`rotate(${i * 30} 12 12)`}>
          <path d={`M12 ${i % 2 ? 8 : 7}V${i % 2 ? 4 : 2.5}`} stroke={c} strokeWidth=".55" strokeLinecap="round" />
          <circle cx="12" cy={i % 2 ? 2.8 : 1} r=".6" fill="#fff" />
        </g>
      ))}
    </>
  ),
  marigold: (c) => (
    <>
      {[0, 45, 90, 135, 180, 225, 270, 315].map((turn) => (
        <circle key={turn} transform={`rotate(${turn} 12 12)`} cx="12" cy="5.5" r="4" fill={c} />
      ))}
      <circle cx="12" cy="12" r="6" fill={c} />
      <circle cx="12" cy="12" r="5" fill="#000" opacity=".13" />
      <circle cx="12" cy="12" r="2.4" fill="#fff" opacity=".35" />
    </>
  ),
  lotus: (c) => (
    <g fill={c}>
      <path opacity=".65" d="M12 20C4 20 1 15 1 10c5 0 9 4 11 10zM12 20c8 0 11-5 11-10-5 0-9 4-11 10z" />
      <path opacity=".85" d="M12 20C6 17 5 11 6 6c4 2 6 8 6 14zM12 20c6-3 7-9 6-14-4 2-6 8-6 14z" />
      <path d="M12 20c-4-6-4-12 0-17 4 5 4 11 0 17z" />
    </g>
  ),
  bel: (c) => (
    <>
      <path stroke={c} strokeWidth="1.3" d="M12 13v10" />
      {[0, -68, 68].map((turn) => (
        <path key={turn} transform={`rotate(${turn} 12 14)`} d="M12 14c-5-4-4-9 0-13 4 4 5 9 0 13z" fill={c} />
      ))}
    </>
  ),
  leaf: (c) => (
    <>
      <path fill={c} d="M3 21C2 9 10 2 22 2c0 12-7 20-19 19z" />
      <path stroke="#000" strokeOpacity=".25" d="M3 21L17 7" />
    </>
  ),
  rakhi: (c) => (
    <>
      <path stroke={c} strokeWidth="1.4" fill="none" d="M0 12q3-3 6 0M24 12q-3 3-6 0" />
      {[0, 60, 120, 180, 240, 300].map((turn) => (
        <circle key={turn} transform={`rotate(${turn} 12 12)`} cx="12" cy="7.5" r="2.6" fill={c} />
      ))}
      <circle cx="12" cy="12" r="3.6" fill="#fff6d6" />
      <circle cx="12" cy="12" r="1.8" fill="#e63964" />
    </>
  ),
  coin: (c) => (
    <>
      <circle cx="12" cy="12" r="10" fill={c} />
      <circle cx="12" cy="12" r="7.5" fill="none" stroke="#8a5a00" strokeOpacity=".6" />
      <path d="M8.5 8h7M8.5 10.5h7M9 8c5 0 5 5 0 5l5 4" fill="none" stroke="#8a5a00" strokeWidth="1.3" />
    </>
  ),
  moon: (c) => <path fill={c} d="M16 2a10 10 0 1 0 6 15A9 9 0 0 1 16 2z" />,
  wheat: (c) => (
    <>
      <path stroke={c} strokeWidth="1.2" d="M12 6v18" />
      {[4, 8, 12].map((y) => (
        <path key={y} fill={c} d={`M12 ${y + 4}c-5 0-5-4-4-6 3 1 4 3 4 6zM12 ${y + 4}c5 0 5-4 4-6-3 1-4 3-4 6z`} />
      ))}
      <path fill={c} d="M12 6c-2-2-2-4 0-6 2 2 2 4 0 6z" />
    </>
  ),
  diya: (c) => (
    <>
      <circle cx="12" cy="9" r="8" fill={c} opacity=".3" />
      <path d="M12 2c4 5 4 9 0 11-4-2-4-6 0-11z" fill="#ffe7a3" />
      <path d="M1 13h22c-1 6-6 8-11 8S2 19 1 13z" fill="#c8552b" />
      <path d="M1 13h22l-1 2.5H2z" fill={c} />
    </>
  ),
  confetti: (c) => <rect x="7" y="4" width="8" height="15" rx="1.5" fill={c} />,
  spark: (c) => <polygon fill={c} points={star(4, 3)} />,
  star: (c) => <polygon fill={c} points={star(5, 4.6)} />,
  feather: (c) => (
    <>
      <path stroke="#8fd9a8" strokeWidth="1.2" d="M12 12v12" />
      <ellipse cx="12" cy="9" rx="7" ry="9" fill="#3aa87a" />
      <ellipse cx="12" cy="9" rx="4.6" ry="6" fill={c} />
      <ellipse cx="12" cy="9.5" rx="2.6" ry="3.6" fill="#1f3fa8" />
    </>
  ),
};

/** These go up instead of down. */
const RISING: Falling[] = ['kite', 'spark', 'diya'];
const SIZE: Partial<Record<Falling, number>> = {
  kite: 26, feather: 22, confetti: 11, drop: 18, spark: 12, firework: 110, gulal: 150, marigold: 16, lotus: 22, bel: 20, rakhi: 24, coin: 16, wheat: 22, diya: 20,
};

const between = (from: number, to: number) => from + Math.random() * (to - from);

/** A thrown handful of gulal: soft clouds of powder over each other, with grains flying out. */
const gulalCloud = (colour: string) => ({
  background: Array.from({ length: 7 }, (_, i) => {
    const at = `${between(30, 70).toFixed(0)}% ${between(30, 70).toFixed(0)}%`;
    return `radial-gradient(circle at ${at}, ${colour}${i < 3 ? 'e6' : '99'} 0%, ${colour}66 ${between(8, 14).toFixed(0)}%, ${colour}00 ${between(22, 34).toFixed(0)}%)`;
  }).join(', '),
  grains: Array.from({ length: 26 }, () => {
    const angle = between(0, Math.PI * 2);
    const far = between(22, 49);
    return { x: 50 + far * Math.cos(angle), y: 50 + far * Math.sin(angle), r: between(0.4, 1.3) };
  }),
});

/** One flake, petal, kite, … Each time it is out of sight it comes back at a new random place. */
const Piece: React.FC<{ kind: Falling; colours: string[]; index: number; count: number; behindText: boolean }> = ({ kind, colours, index, count, behindText }) => {
  const burst = kind === 'gulal' || kind === 'firework';
  const place = (left: number) => {
    const colour = colours[Math.floor(Math.random() * colours.length)];
    return { left, top: between(-5, 75), colour, turn: between(0, 360), cloud: kind === 'gulal' ? gulalCloud(colour) : null };
  };
  // the first time one in every part of the width, so they never start in a heap
  const [at, setAt] = useState(() => place(((index + Math.random()) / count) * 100));
  const [own] = useState(() => {
    const time = kind === 'drop' ? between(0.9, 1.5) : burst ? between(3.5, 6.5) : between(8, 17);
    return { time, wait: -between(0, time), size: (SIZE[kind] ?? 14) * between(0.65, 1.35), opacity: between(0.5, 0.95) };
  });
  const again = (e: React.AnimationEvent) => {
    if (e.target === e.currentTarget) setAt(place(between(0, 100)));
  };
  const style = {
    left: `${at.left}%`,
    '--kc-time': `${own.time}s`,
    '--kc-wait': `${own.wait}s`,
  } as React.CSSProperties;

  if (burst) {
    const box = { width: own.size, height: own.size, marginLeft: -own.size / 2, top: `${at.top}%`, marginTop: -own.size / 4 };
    return (
      <span
        className={`kc-burst ${kind === 'firework' ? 'kc-firework' : ''}`}
        onAnimationIteration={again}
        style={{ ...style, ...box, background: at.cloud?.background, '--kc-strong': behindText ? 0.45 : 0.95 } as React.CSSProperties}
      >
        {at.cloud || kind === 'gulal' ? (
          <svg className="block h-full w-full" viewBox="0 0 100 100">
            {at.cloud?.grains.map((g, i) => <circle key={i} cx={g.x} cy={g.y} r={g.r} fill={at.colour} />)}
          </svg>
        ) : (
          <svg className="block h-full w-full" viewBox="0 0 24 24" style={{ transform: `rotate(${at.turn}deg)`, opacity: behindText ? 0.5 : 1 }}>
            {SHAPES.firework(at.colour)}
          </svg>
        )}
      </span>
    );
  }
  return (
    <span
      className={`kc-fall ${RISING.includes(kind) ? 'kc-rise' : ''} ${kind === 'drop' ? 'kc-rain' : ''}`}
      onAnimationIteration={again}
      style={{ ...style, opacity: own.opacity }}
    >
      <svg width={own.size} height={own.size} viewBox="0 0 24 24">
        {kind !== 'gulal' && SHAPES[kind](at.colour)}
      </svg>
    </span>
  );
};

interface Props {
  /** The admin's preview passes the theme it shows; on the customer's phone it is the one in use. */
  theme?: CustomerTheme;
}

/** Fills its box, behind the text. `behindText`: words stand on it, so clouds and fireworks are paler. */
export const FestiveFalling: React.FC<Props & { count?: number; behindText?: boolean }> = ({ theme: given, count = 14, behindText = false }) => {
  const inUse = useCustomerTheme();
  const theme = given ?? inUse;
  const kind = theme.falling;
  if (!kind) return null;
  const pieces = kind === 'drop' ? count * 2 : kind === 'firework' ? Math.ceil(count / 2) : kind === 'gulal' ? Math.ceil(count * 0.7) : count;
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      {Array.from({ length: pieces }, (_, i) => (
        <Piece key={`${theme.id}${i}`} kind={kind} colours={theme.colours} index={i} count={pieces} behindText={behindText} />
      ))}
    </div>
  );
};

const WIDTH = 390;
const SWAGS = 3;
const SWAG = WIDTH / SWAGS;
const SAG = 24;
/** How low the string hangs at x: it runs in three curves. */
const onString = (x: number) => {
  const t = (x % SWAG) / SWAG;
  return 4 + SAG * 4 * t * (1 - t);
};
const STRING = `M0 4${`q${SWAG / 2} ${SAG * 2} ${SWAG} 0`.repeat(SWAGS)}`;
/** `count` places, evenly along the string. */
const along = (count: number) => Array.from({ length: count }, (_, i) => ((i + 0.5) * WIDTH) / count);

const mangoLeaf = (x: number, turn: number, colour: string) => (
  <path key={`leaf${x}`} transform={`translate(${x} ${onString(x)}) rotate(${turn})`} d="M0 0c6 7 6 15 0 24C-6 15-6 7 0 0z" fill={colour} />
);

const Hanging: React.FC<{ theme: CustomerTheme }> = ({ theme }) => {
  const colour = (i: number) => theme.colours[i % theme.colours.length];
  const twinkle = (i: number) => ({ className: 'kc-twinkle', style: { animationDelay: `${-(i % 5) * 0.45}s` } });
  const string = <path d={STRING} fill="none" stroke="#000" strokeOpacity=".45" strokeWidth="1.5" />;
  switch (theme.garland) {
    case 'lights':
      return (
        <>
          {string}
          {along(18).map((x, i) => (
            <g key={x} transform={`translate(${x} ${onString(x)})`}>
              <rect x="-2" y="-1" width="4" height="4" rx="1" fill="#24332b" />
              <g {...twinkle(i)}>
                <circle cy="9" r="11" fill={colour(i)} opacity=".35" />
                <path d="M0 2.5c5 4 5 9 0 13-5-4-5-9 0-13z" fill={colour(i)} />
              </g>
            </g>
          ))}
        </>
      );
    case 'toran':
      return (
        <>
          {along(15).map((x, i) => mangoLeaf(x, 0, i % 2 ? '#3f8f4a' : '#57a85c'))}
          {along(42).map((x, i) => (
            <g key={x} transform={`translate(${x} ${onString(x)})`}>
              <circle r="6" fill={colour(i % 2)} />
              <circle r="3.2" fill="#000" opacity=".14" />
              <circle r="1.6" fill="#fff" opacity=".35" />
            </g>
          ))}
        </>
      );
    case 'leaves':
      return (
        <>
          <path d={STRING} fill="none" stroke="#2f6b3c" strokeWidth="2.5" />
          {along(30).map((x, i) => mangoLeaf(x, i % 2 ? 24 : -24, i % 3 ? '#5aa863' : '#3c8a4c'))}
        </>
      );
    case 'bunting':
      return (
        <>
          {string}
          {along(18).map((x, i) => (
            <path key={x} transform={`translate(${x} ${onString(x)})`} d="M-9 0H9L0 19z" fill={colour(i)} />
          ))}
        </>
      );
    case 'lanterns':
      return (
        <>
          {[34, 92, 150, 240, 298, 356].map((x, i) => (
            <g key={x} transform={`translate(${x} ${[14, 32, 18, 18, 32, 14][i]})`}>
              <path d="M0 -40V0" stroke={colour(0)} strokeOpacity=".8" />
              <circle cy="15" r="20" fill={colour(0)} fillOpacity=".16" {...twinkle(i)} />
              <path d="M-6 5Q0 -5 6 5zM-6 24H6L3 29H-3z" fill={colour(0)} />
              <path d="M-6 5H6L9 14 6 24H-6L-9 14z" fill={colour(1)} {...twinkle(i)} />
              <path d="M-6 5H6L9 14 6 24H-6L-9 14zM0 5V24" fill="none" stroke={colour(0)} strokeWidth="1.5" />
            </g>
          ))}
        </>
      );
    case 'diyas':
      return (
        <>
          {along(42).map((x, i) => (
            <circle key={x} cx={x} cy={onString(x)} r="5" fill={i % 2 ? '#ff9f1c' : '#ffcf33'} />
          ))}
          {[0.5, 1.5, 2.5].map((swag, i) => (
            <g key={swag} transform={`translate(${swag * SWAG} ${onString(swag * SWAG) + 22})`}>
              <path d="M0 -20V4" stroke="#ffcf33" strokeWidth="1.2" />
              <circle cy="1" r="16" fill="#ffb52e" fillOpacity=".28" {...twinkle(i)} />
              <path d="M0 -9c5 6 5 10 0 13-5-3-5-7 0-13z" fill="#ffe7a3" {...twinkle(i)} />
              <path d="M-14 4H14C12 13 6 15 0 15S-12 13-14 4z" fill="#c8552b" />
              <path d="M-14 4H14L12.5 7H-12.5z" fill="#ffc145" />
            </g>
          ))}
        </>
      );
    case 'bells':
      return (
        <>
          {along(42).map((x, i) => (
            <circle key={x} cx={x} cy={onString(x)} r="4.5" fill={i % 2 ? '#ff9f1c' : '#ffcf33'} />
          ))}
          {along(9).map((x) => (
            <g key={x} transform={`translate(${x} ${onString(x)})`}>
              <path d="M0 0v8" stroke="#e0a52e" strokeWidth="1.5" />
              <path d="M0 6c6 0 6 8 8 13H-8C-6 14-6 6 0 6z" fill="#f0b93a" />
              <path d="M-9 18H9v2.5H-9z" fill="#b97e14" />
              <circle cy="23" r="2.4" fill="#b97e14" />
            </g>
          ))}
        </>
      );
    case 'kites':
      return (
        <>
          {string}
          {along(12).map((x, i) => (
            <g key={x} transform={`translate(${x} ${onString(x)}) rotate(${[-14, 10, -4, 16][i % 4]})`}>
              <path d="M0 0L11 11 0 24-11 11z" fill={colour(i)} />
              <path d="M0 0V24M-11 11Q0 4 11 11" fill="none" stroke="#fff" strokeOpacity=".75" />
              <path d="M0 23l5 6H-5z" fill={colour(i + 1)} />
            </g>
          ))}
        </>
      );
    case 'snowcap':
      return (
        <path
          d="M0 0H390V16C380 16 380 26 372 26S362 14 350 14 338 30 328 30 316 12 302 12 290 22 280 22 268 10 252 10 240 28 228 28 216 12 200 12 188 20 178 20 166 10 152 10 140 30 128 30 116 14 102 14 90 24 80 24 68 10 54 10 42 28 30 28 14 18 0 18z"
          fill="#f4faff"
        />
      );
    default:
      return null;
  }
};

/** Hangs from the top edge of its box, as wide as the box. */
export const FestiveGarland: React.FC<Props> = ({ theme: given }) => {
  const inUse = useCustomerTheme();
  const theme = given ?? inUse;
  if (!theme.garland) return null;
  return (
    <svg aria-hidden viewBox={`0 0 ${WIDTH} 70`} className="pointer-events-none absolute inset-x-0 top-0 block w-full overflow-visible">
      <Hanging theme={theme} />
    </svg>
  );
};

/** The season's line or the festival's wish, e.g. "Merry Christmas!". */
export const FestiveGreeting: React.FC<Props & { className?: string }> = ({ theme: given, className = '' }) => {
  const inUse = useCustomerTheme();
  const theme = given ?? inUse;
  if (!theme.greeting) return null;
  return <p className={`font-bold text-glow-881 ${className}`}>{theme.greeting}</p>;
};
