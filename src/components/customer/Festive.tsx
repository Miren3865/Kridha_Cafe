/** The decorations of a season or festival theme: what falls in the dark headers and what hangs from the top. */
import React, { useState } from 'react';
import { CustomerTheme, Falling, Sky } from '../../data/customerThemes';
import { FestiveGround } from './FestiveGround';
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
      <path stroke="#fff" strokeOpacity=".55" strokeWidth=".35" fill="none" d="M12 9Q18 60 -10 130" />
      <path fill={c} d="M12 0l9 9-9 10-9-10zM12 18l3.5 4.5h-7z" />
      <path stroke="#fff" strokeOpacity=".8" strokeWidth=".7" fill="none" d="M12 0v19M3 9q9-5 18 0" />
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
  confetti: (c) => <rect x="7" y="4" width="8" height="15" rx="1.5" fill={c} />,
  spark: (c) => <polygon fill={c} points={star(4, 3)} />,
  twinkle: (c) => <polygon fill={c} points={star(4, 2.2)} />,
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
const RISING: Falling[] = ['spark'];
/** These come and go where they are. */
const IN_PLACE: Falling[] = ['gulal', 'firework', 'kite', 'twinkle'];
const SIZE: Partial<Record<Falling, number>> = { kite: 38, feather: 22, confetti: 11, drop: 18, spark: 10, twinkle: 13, firework: 120, gulal: 150, marigold: 16, bel: 20 };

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
  const burst = IN_PLACE.includes(kind);
  const place = (left: number) => {
    const colour = colours[Math.floor(Math.random() * colours.length)];
    return { left, top: kind === 'firework' ? between(2, 34) : kind === 'kite' || kind === 'twinkle' ? between(0, 50) : between(-5, 75), colour, turn: between(0, 360), cloud: kind === 'gulal' ? gulalCloud(colour) : null };
  };
  // the first time one in every part of the width, so they never start in a heap
  const [at, setAt] = useState(() => place(((index + Math.random()) / count) * 100));
  const [own] = useState(() => {
    const time = kind === 'drop' ? between(0.9, 1.5) : kind === 'kite' ? between(9, 15) : burst ? between(3.5, 6.5) : between(8, 17);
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
        className={`kc-burst ${kind === 'gulal' ? '' : `kc-${kind}`}`}
        onAnimationIteration={again}
        style={{ ...style, ...box, background: at.cloud?.background, '--kc-strong': behindText ? 0.45 : 0.95 } as React.CSSProperties}
      >
        {at.cloud || kind === 'gulal' ? (
          <svg className="block h-full w-full" viewBox="0 0 100 100">
            {at.cloud?.grains.map((g, i) => <circle key={i} cx={g.x} cy={g.y} r={g.r} fill={at.colour} />)}
          </svg>
        ) : (
          <svg className="block h-full w-full overflow-visible" viewBox="0 0 24 24" style={{ transform: kind === 'firework' ? `rotate(${at.turn}deg)` : undefined, opacity: behindText ? 0.5 : 1 }}>
            {kind !== 'gulal' && SHAPES[kind](at.colour)}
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
  const pieces = kind === 'drop' ? count * 2 : kind === 'firework' || kind === 'kite' ? Math.ceil(count / 2) : kind === 'gulal' ? Math.ceil(count * 0.7) : count;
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
    case 'kandil': // the paper sky lanterns of Diwali, between strings of lights
      return (
        <>
          {string}
          {along(24).map((x, i) => (
            <circle key={x} cx={x} cy={onString(x) + 3} r="3" fill={colour(i)} {...twinkle(i)} />
          ))}
          {[SWAG, SWAG * 2].map((x, i) => (
            <g key={x} transform={`translate(${x} 4)`}>
              <path d="M0 0v7" stroke="#fff" strokeOpacity=".7" />
              <circle cy="22" r="24" fill="#ffb52e" fillOpacity=".3" {...twinkle(i)} />
              <path d="M0 7L14 22 0 37-14 22z" fill={i ? '#ff3f7f' : '#ff7a1a'} />
              <path d="M0 7L6 22 0 37-6 22z" fill="#ffe28a" {...twinkle(i + 2)} />
              <path d="M-7 31l-3 15M-2 36l-1 15M3 36l1 15M8 30l3 15" stroke={i ? '#ffd23f' : '#ff3f7f'} strokeWidth="2.5" />
            </g>
          ))}
        </>
      );
    case 'dhwaj': // saffron temple flags
      return (
        <>
          {string}
          {along(14).map((x, i) => (
            <path key={x} transform={`translate(${x} ${onString(x)})`} d="M-10 0H10V24L0 15-10 24z" fill={i % 2 ? '#ff9933' : '#ff7a1a'} />
          ))}
        </>
      );
    case 'prayerFlags':
      return (
        <>
          {string}
          {along(17).map((x, i) => (
            <g key={x} transform={`translate(${x} ${onString(x)})`}>
              <path d="M-9 0H9V18H-9z" fill={['#3f7fe0', '#ffffff', '#e63946', '#3fa65a', '#ffd23f'][i % 5]} />
              <path d="M-5 5H5M-5 9H5M-5 13H3" stroke="#000" strokeOpacity=".3" />
            </g>
          ))}
        </>
      );
    case 'matki': // dahi handi: the pot of curd tied high on a rope
      return (
        <>
          <path d="M0 6Q195 34 390 6" fill="none" stroke="#e0b878" strokeWidth="3" />
          {along(26).map((x, i) => {
            const t = x / WIDTH;
            return <circle key={x} cx={x} cy={6 + 56 * t * (1 - t)} r="5" fill={colour(i % 2)} />;
          })}
          <g transform="translate(195 20)">
            <path d="M0 0L-13 16M0 0L13 16" stroke="#e0b878" strokeWidth="2" />
            <path d="M-12 18H12C30 26 26 50 10 52H-10C-26 50 -30 26 -12 18z" fill="#b5562d" />
            <path d="M-15 13H15V19H-15z" fill="#cf7440" />
            <path d="M-14 14Q-8 6 0 10 8 5 14 14 16 24 10 22 9 18 6 18H-14z" fill="#fffaf0" />
            <path d="M-21 34l6 5 6-5 6 5 6-5 6 5 6-5 5 5" stroke="#fff3da" strokeWidth="2" fill="none" />
          </g>
        </>
      );
    case 'jhula': // the flower swing of Shravan
      return (
        <>
          {along(42).map((x, i) => (
            <circle key={x} cx={x} cy={onString(x)} r="5" fill={colour(i)} />
          ))}
          <path d="M160 0V88M230 0V88" stroke="#e0b878" strokeWidth="2.5" />
          {[160, 230].flatMap((x) => [14, 26, 38, 50, 62, 74].map((y, i) => <circle key={`${x}${y}`} cx={x} cy={y} r="4.5" fill={colour(i)} />))}
          <path d="M150 86H240V94H150z" fill="#b5743a" />
          <path d="M156 80H234V87H156z" fill="#e0307a" />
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

const SKY: Record<Sky, React.ReactNode> = {
  sun: (
    <>
      <circle r="34" fill="#ffd23f" fillOpacity=".3" className="kc-twinkle" />
      <circle r="19" fill="#ffc233" />
    </>
  ),
  moon: (
    <>
      <circle r="38" fill="#fff6d6" fillOpacity=".22" className="kc-twinkle" />
      <circle r="22" fill="#fff6d6" />
      <path d="M-8 -8a5 5 0 1 0 .1 0M7 4a6 6 0 1 0 .1 0M4 -13a3 3 0 1 0 .1 0" fill="#e6d7a8" />
    </>
  ),
  crescent: (
    <>
      <circle r="32" fill="#fff6d6" fillOpacity=".18" className="kc-twinkle" />
      <path d="M6 -19a20 20 0 1 0 13 27A16 16 0 0 1 6 -19z" fill="#fff0bf" />
    </>
  ),
};

/** The whole decorated front of the café, over its photo: night and moon, what flies, what stands on the ground, what hangs. */
export const FestiveScene: React.FC<Props & { count?: number; photo?: boolean }> = ({ theme: given, count, photo = true }) => {
  const inUse = useCustomerTheme();
  const theme = given ?? inUse;
  return (
    <>
      {theme.dark && photo && (
        <span aria-hidden className="pointer-events-none absolute inset-x-0 top-0 -bottom-40 bg-gradient-to-b from-[#060a24]/90 via-[#060a24]/55 to-[#060a24]/40" />
      )}
      {theme.sky && (
        <svg aria-hidden viewBox={`0 0 ${WIDTH} 110`} className="pointer-events-none absolute inset-x-0 top-0 block w-full overflow-visible">
          <g transform="translate(250 46)">{SKY[theme.sky]}</g>
        </svg>
      )}
      {count !== 0 && <FestiveFalling theme={theme} count={count} />}
      {(theme.floor || theme.props) && <FestiveGround floor={theme.floor ?? []} props={theme.props ?? []} />}
      <FestiveGarland theme={theme} />
    </>
  );
};

/** The season's line or the festival's wish, e.g. "Merry Christmas!". */
export const FestiveGreeting: React.FC<Props & { className?: string }> = ({ theme: given, className = '' }) => {
  const inUse = useCustomerTheme();
  const theme = given ?? inUse;
  if (!theme.greeting) return null;
  return <p className={`font-bold text-glow-881 ${className}`}>{theme.greeting}</p>;
};
