/** The decorations of a season or festival theme: what falls in the dark headers and what hangs from the top. */
import React from 'react';
import { CustomerTheme, Falling, useCustomerTheme } from '../../services/customerTheme';
import './festive.css';

const star = (points: number, inner: number) =>
  Array.from({ length: points * 2 }, (_, i) => {
    const r = i % 2 ? inner : 11;
    const a = (i / points) * Math.PI - Math.PI / 2;
    return `${(12 + r * Math.cos(a)).toFixed(1)},${(12 + r * Math.sin(a)).toFixed(1)}`;
  }).join(' ');

/** Each drawn in a 24 by 24 box. */
const SHAPES: Record<Falling, (colour: string) => React.ReactNode> = {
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
  colour: (c) => <circle cx="12" cy="12" r="9" fill={c} />,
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
const RISING: Falling[] = ['kite', 'spark'];
const SIZE: Partial<Record<Falling, number>> = { kite: 26, feather: 22, colour: 10, confetti: 11, drop: 18, spark: 12 };
/** Spread without a pattern the eye can see, and the same on every draw. */
const spread = (i: number, by: number) => (i * by) % 1;

interface Props {
  /** The admin's preview passes the theme it shows; on the customer's phone it is the one in use. */
  theme?: CustomerTheme;
}

/** Fills its box, behind the text. */
export const FestiveFalling: React.FC<Props & { count?: number }> = ({ theme: given, count = 14 }) => {
  const inUse = useCustomerTheme();
  const theme = given ?? inUse;
  const kind = theme.falling;
  if (!kind) return null;
  const rain = kind === 'drop';
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      {Array.from({ length: rain ? count * 2 : count }, (_, i) => {
        const time = rain ? 0.9 + spread(i, 0.37) * 0.6 : 9 + spread(i, 0.37) * 8;
        const size = (SIZE[kind] ?? 14) * (0.7 + spread(i, 0.73) * 0.6);
        const style = {
          left: `${spread(i + 0.5, 0.618) * 100}%`,
          opacity: 0.45 + spread(i, 0.29) * 0.45,
          '--kc-time': `${time}s`,
          '--kc-wait': `${-spread(i, 0.618) * time}s`,
        } as React.CSSProperties;
        return (
          <span key={i} className={`kc-fall ${RISING.includes(kind) ? 'kc-rise' : ''} ${rain ? 'kc-rain' : ''}`} style={style}>
            <svg width={size} height={size} viewBox="0 0 24 24">
              {SHAPES[kind](theme.colours[i % theme.colours.length])}
            </svg>
          </span>
        );
      })}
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
