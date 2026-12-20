/** What stands on the ground in front of the café in a festival theme: rangoli and diyas, a bonfire, a Christmas tree, … */
import React from 'react';
import { Floor, Prop } from '../../data/customerThemes';

const WIDTH = 390;
const HEIGHT = 110;

const glow = (i: number) => ({ className: 'kc-twinkle', style: { animationDelay: `${-(i % 5) * 0.45}s` } });
const around = (count: number) => Array.from({ length: count }, (_, i) => (i * 360) / count);

const Flame: React.FC<{ y?: number; size?: number; i?: number }> = ({ y = 0, size = 1, i = 0 }) => (
  <g transform={`translate(0 ${y}) scale(${size})`}>
    <circle cy="-6" r="13" fill="#ffb52e" fillOpacity=".3" {...glow(i)} />
    <path d="M0 -15c5 6 5 12 0 15-5-3-5-9 0-15z" fill="#ff9d2e" />
    <path d="M0 -9c2.5 4 2.5 7 0 9-2.5-2-2.5-5 0-9z" fill="#fff1b8" />
  </g>
);

const Diya: React.FC<{ x: number; y: number; size?: number; i?: number }> = ({ x, y, size = 1, i = 0 }) => (
  <g transform={`translate(${x} ${y}) scale(${size})`}>
    <Flame y={-8} size={0.85} i={i} />
    <path d="M-13 -9Q0 -5 13 -9 11 0 4 0H-4Q-11 0 -13 -9z" fill="#b9481f" />
    <path d="M-13 -9Q0 -5 13 -9 0 -13 -13 -9z" fill="#e27a3d" />
    <path d="M-8 -4l3 2 3-2 3 2 3-2 3 2" stroke="#ffd98a" fill="none" />
  </g>
);

const FlowerRow: React.FC<{ from: number; to: number; y: number; r?: number }> = ({ from, to, y, r = 3 }) => (
  <>
    {Array.from({ length: Math.round((to - from) / (r * 1.7)) + 1 }, (_, i) => (
      <circle key={i} cx={from + i * r * 1.7} cy={y} r={r} fill={i % 2 ? '#ff9f1c' : '#ffcf33'} />
    ))}
  </>
);

/** Brass plate seen from the front. */
const plate = <path d="M-34 -8H34Q28 0 14 0H-14Q-28 0 -34 -8z" fill="#d9992b" />;
const sweet = (x: number, y: number, c = '#f2a73b') => <circle key={`${x}${y}`} cx={x} cy={y} r="7" fill={c} stroke="#c97d1c" strokeWidth=".8" />;
const Book = (
  <>
    <path d="M-26 0L-14 -12 14 -12 26 0M-18 -14L18 0M18 -14L-18 0" stroke="#7a4420" strokeWidth="4" fill="none" />
    <path d="M0 -16Q-16 -26 -32 -18V-36Q-16 -44 0 -34 16 -44 32 -36V-18Q16 -26 0 -16z" fill="#fff4d6" stroke="#b5301f" strokeWidth="2.5" />
    <path d="M0 -34V-16M-26 -32q11-4 21 1M-26 -26q11-4 21 1M26 -32q-11-4-21 1M26 -26q-11-4-21 1" stroke="#a8875a" fill="none" />
  </>
);
const Dhol = (
  <g transform="translate(0 -22) rotate(-8)">
    <path d="M-28 -17Q0 -27 28 -17V17Q0 27 -28 17z" fill="#b3402a" />
    <path d="M-28 -15L-14 19 0 -21 14 19 28 -15M-28 15L-14 -19 0 22 14 -19 28 15" stroke="#ffe3a0" strokeWidth="1.6" fill="none" />
    <ellipse cx="-28" rx="6" ry="17" fill="#f7ead0" stroke="#7a4420" strokeWidth="2" />
    <ellipse cx="28" rx="6" ry="17" fill="#f7ead0" stroke="#7a4420" strokeWidth="2" />
    <path d="M-40 -30L-29 -6M40 -30L29 -6" stroke="#d9a45b" strokeWidth="3" strokeLinecap="round" />
  </g>
);
const Lotus = (c = '#ff8fb8') => (
  <g fill={c}>
    <path fill="#3f8f4a" d="M-34 -3Q0 -11 34 -3 0 6 -34 -3z" />
    <path opacity=".75" d="M0 -3C-16 -2 -28 -10 -30 -22 -16 -22 -6 -14 0 -3zM0 -3C16 -2 28 -10 30 -22 16 -22 6 -14 0 -3z" />
    <path opacity=".9" d="M0 -3C-13 -10 -20 -22 -16 -35 -6 -29 0 -18 0 -3zM0 -3C13 -10 20 -22 16 -35 6 -29 0 -18 0 -3z" />
    <path d="M0 -3C-9 -15 -9 -29 0 -42 9 -29 9 -15 0 -3z" stroke="#fff" strokeOpacity=".4" />
  </g>
);
const Balloons = (heart: boolean) => (
  <>
    {[[-16, -58, '#ff4d6d'], [15, -68, heart ? '#ff8fa8' : '#ffd23f'], [2, -42, heart ? '#e63964' : '#36cfc9']].map(([x, y, c], i) => (
      <g key={i}>
        <path d={`M${x} ${y}Q${Number(x) / 2} -20 0 0`} stroke="#fff" strokeOpacity=".7" fill="none" />
        {heart ? (
          <path transform={`translate(${x} ${y})`} d="M0 14C-18 2 -17 -13 -8 -13 -3 -13 0 -9 0 -6 0 -9 3 -13 8 -13 17 -13 18 2 0 14z" fill={String(c)} />
        ) : (
          <ellipse cx={x} cy={y} rx="13" ry="16" fill={String(c)} />
        )}
        <ellipse cx={Number(x) - 5} cy={Number(y) - 6} rx="2.5" ry="4" fill="#fff" opacity=".6" />
      </g>
    ))}
  </>
);
const Sugarcane = (
  <>
    {[-9, 0, 9].map((lean) => (
      <g key={lean} transform={`rotate(${lean})`}>
        <path d="M0 0V-78" stroke="#8a5a7a" strokeWidth="5" />
        <path d="M-3 -14H3M-3 -30H3M-3 -46H3M-3 -62H3" stroke="#e6d19a" strokeWidth="1.5" />
        <path d="M0 -76Q-14 -100 -26 -88M0 -76Q12 -102 26 -90M0 -76Q0 -98 6 -104" stroke="#5aa84a" strokeWidth="3.5" fill="none" strokeLinecap="round" />
      </g>
    ))}
  </>
);
const Fire = (
  <>
    <circle cy="-30" r="44" fill="#ff8a1f" fillOpacity=".25" {...glow(1)} />
    <path d="M-30 0L22 -12M30 0L-22 -12M-18 0L10 -18" stroke="#6b3d1e" strokeWidth="7" strokeLinecap="round" />
    <path d="M0 -74C6 -54 26 -46 24 -24 23 -8 10 -4 0 -4S-23 -8 -24 -24C-24 -38 -12 -42 -12 -56 -6 -52 -2 -60 0 -74z" fill="#ff5a1f" {...glow(2)} />
    <path d="M2 -52C6 -38 16 -34 15 -20 14 -8 6 -5 0 -5S-14 -9 -14 -20C-13 -30 -4 -34 2 -52z" fill="#ffb01f" />
    <path d="M1 -30C4 -22 8 -19 7 -12 6 -6 3 -5 0 -5S-7 -7 -7 -13C-6 -19 -1 -21 1 -30z" fill="#fff1a8" {...glow(3)} />
  </>
);

/** Each stands at (0, 0) and is about 70 wide and 80 high. */
const PROPS: Record<Prop, React.ReactNode> = {
  snowman: (
    <>
      <circle cy="-18" r="19" fill="#fff" /><circle cy="-46" r="14" fill="#f4faff" /><circle cy="-67" r="10" fill="#fff" />
      <path d="M-13 -74H13V-77H8V-92H-8V-77H-13z" fill="#26323f" /><path d="M-8 -80H8" stroke="#e63946" strokeWidth="4" />
      <path d="M-11 -58Q0 -52 11 -58M8 -57l4 16" stroke="#e63946" strokeWidth="5" fill="none" />
      <path d="M0 -67l12 2-12 2z" fill="#ff8a1f" /><path d="M-13 -48L-30 -60M13 -48L30 -58" stroke="#6b4a2e" strokeWidth="2.5" />
      <circle cx="-4" cy="-70" r="1.6" /><circle cx="4" cy="-70" r="1.6" /><circle cy="-47" r="1.8" /><circle cy="-39" r="1.8" />
    </>
  ),
  mug: (
    <>
      <path d="M18 -32c16 0 16 20 0 20" stroke="#c9482f" strokeWidth="5" fill="none" /><path d="M-20 -38H20L16 -4Q15 0 10 0H-10Q-15 0 -16 -4z" fill="#e25a3c" />
      <ellipse cy="-38" rx="20" ry="4.5" fill="#6b3d1e" />
      <path d="M-8 -46c-5-7 5-9 0-18M4 -46c-5-7 5-9 0-18" stroke="#fff" strokeOpacity=".75" strokeWidth="2.5" fill="none" strokeLinecap="round" {...glow(1)} />
    </>
  ),
  palm: (
    <>
      <path d="M-4 0Q4 -34 0 -64L6 -64Q12 -34 6 0z" fill="#9a6b3f" />
      <path d="M3 -64Q-18 -80 -32 -58 -14 -68 3 -62zM3 -64Q24 -82 36 -60 18 -68 3 -62zM3 -64Q-8 -94 -26 -84 -8 -82 3 -62zM3 -64Q14 -96 30 -86 12 -82 3 -62z" fill="#3f9a4d" />
      <circle cx="-2" cy="-59" r="4" fill="#7a4a24" /><circle cx="8" cy="-59" r="4" fill="#7a4a24" />
    </>
  ),
  juice: (
    <>
      <path d="M2 -44L12 -76 22 -78" stroke="#ff5d7d" strokeWidth="3.5" fill="none" /><path d="M-18 -52H18L13 0H-13z" fill="#fff" opacity=".5" />
      <path d="M-16 -42H16L12.5 -2H-12.500z" fill="#ff9f1c" /><rect x="-9" y="-38" width="9" height="9" rx="2" fill="#fff" opacity=".6" /><rect x="2" y="-30" width="9" height="9" rx="2" fill="#fff" opacity=".5" />
      <circle cx="-17" cy="-54" r="10" fill="#ffd23f" stroke="#fff6c9" strokeWidth="2.5" />
    </>
  ),
  umbrella: (
    <>
      <path d="M0 -76V-6Q0 2 8 1 14 0 13 -7" stroke="#7a4a24" strokeWidth="3.5" fill="none" />
      <path d="M-40 -42C-38 -86 38 -86 40 -42 32 -50 22 -50 14 -42 8 -50 -8 -50 -14 -42 -22 -50 -32 -50 -40 -42z" fill="#e6484f" />
      <path d="M-14 -42C-12 -62 -6 -72 0 -75 6 -72 12 -62 14 -42 8 -50 -8 -50 -14 -42z" fill="#ffd23f" />
    </>
  ),
  firki: (
    <g transform="translate(0 -26) rotate(-18)">
      <path d="M-44 0H44" stroke="#8a5a2e" strokeWidth="5" strokeLinecap="round" /><rect x="-20" y="-13" width="40" height="26" fill="#ff3f7f" />
      <path d="M-16 -13v26M-10 -13v26M-4 -13v26M2 -13v26M8 -13v26M14 -13v26" stroke="#ffb3cc" /><rect x="-26" y="-22" width="7" height="44" rx="3" fill="#e0a052" /><rect x="19" y="-22" width="7" height="44" rx="3" fill="#e0a052" />
      <path d="M0 -13Q40 -50 70 -110" stroke="#fff" strokeOpacity=".8" fill="none" />
    </g>
  ),
  sweets: <>{[[-21, -14], [-7, -14], [7, -14], [21, -14], [-14, -25], [0, -25], [14, -25], [-7, -36], [7, -36], [0, -46]].map(([x, y]) => sweet(x, y))}{plate}</>,
  modak: (
    <>
      {[[-20, -8], [0, -8], [20, -8], [-10, -25], [10, -25], [0, -42]].map(([x, y]) => (
        <path key={`${x}${y}`} transform={`translate(${x} ${y})`} d="M0 -20C2 -13 11 -10 10 -3 9 1 -9 1 -10 -3 -11 -10 -2 -13 0 -20zM0 -18V-1M-5 -10Q-7 -5 -5 -1M5 -10Q7 -5 5 -1" fill="#fff3da" stroke="#d9b77a" />
      ))}
      {plate}
    </>
  ),
  sugarcane: Sugarcane,
  pongal: (
    <>
      <path d="M-26 0L26 -8M26 0L-26 -8" stroke="#6b3d1e" strokeWidth="5" strokeLinecap="round" /><Flame y={-3} size={1.2} i={1} /><g transform="translate(-14 0)"><Flame y={-3} i={2} /></g><g transform="translate(14 0)"><Flame y={-3} i={3} /></g>
      <path d="M-15 -56H15C34 -44 30 -14 14 -12H-14C-30 -14 -34 -44 -15 -56z" fill="#b5562d" /><path d="M-24 -38Q0 -30 24 -38" stroke="#fff3da" strokeWidth="3" fill="none" />
      <path d="M-20 -58C-20 -70 -8 -66 -6 -72 2 -78 8 -68 14 -70 24 -68 22 -56 18 -54 18 -44 14 -44 13 -54H-12C-13 -42 -19 -46 -20 -58z" fill="#fffaf0" />
    </>
  ),
  lamp: (
    <>
      <path d="M-20 0Q-16 -8 -5 -9V-56H5V-9Q16 -8 20 0z" fill="#d9992b" /><path d="M-7 -24H7M-7 -40H7" stroke="#a86f14" strokeWidth="4" />
      <path d="M-22 -60H22Q16 -50 0 -50T-22 -60z" fill="#f0b93a" /><path d="M0 -60V-82" stroke="#d9992b" strokeWidth="4" /><path d="M0 -90l5 9H-5z" fill="#f0b93a" />
      <g transform="translate(-18 0)"><Flame y={-59} size={0.7} i={1} /></g><g transform="translate(18 0)"><Flame y={-59} size={0.7} i={3} /></g><g transform="translate(-8 0)"><Flame y={-59} size={0.6} i={2} /></g><g transform="translate(8 0)"><Flame y={-59} size={0.6} i={4} /></g>
    </>
  ),
  kalash: (
    <>
      {[-60, -32, 0, 32, 60].map((turn) => <path key={turn} transform={`translate(0 -46) rotate(${turn})`} d="M0 0C9 -10 8 -22 0 -30 -8 -22 -9 -10 0 0z" fill={turn % 60 ? '#57a85c' : '#3f8f4a'} />)}
      <path d="M0 -86C12 -76 16 -62 10 -50H-10C-16 -62 -12 -76 0 -86z" fill="#8a5430" /><path d="M-13 -50H13V-44H-13z" fill="#f0b93a" />
      <path d="M-11 -44H11C32 -36 28 -6 12 -4V0H-12V-4C-28 -6 -32 -36 -11 -44z" fill="#d9992b" /><path d="M-24 -24Q0 -16 24 -24" stroke="#c22f1f" strokeWidth="3.5" fill="none" />
      <path d="M0 -20v12M-6 -14H6" stroke="#c22f1f" strokeWidth="2.5" />
    </>
  ),
  veena: (
    <g transform="translate(0 -20) rotate(-24)">
      <path d="M-30 0H42" stroke="#8a4a22" strokeWidth="7" strokeLinecap="round" /><circle cx="-30" r="17" fill="#b5652e" /><circle cx="-30" r="10" fill="#f2cf9a" /><circle cx="28" cy="12" r="10" fill="#c97d3c" />
      <path d="M42 0q12 -2 8 -12" stroke="#8a4a22" strokeWidth="5" fill="none" /><path d="M-34 -2H44M-34 1H44" stroke="#ffe9b0" /><path d="M-10 -5V5M0 -5V5M10 -5V5M20 -5V5" stroke="#ffd98a" />
    </g>
  ),
  book: Book,
  trishul: (
    <>
      <path d="M0 0V-84" stroke="#c9ced6" strokeWidth="5" /><path d="M0 -100l6 18H-6z" fill="#e6eaf0" />
      <path d="M-20 -94C-24 -66 -12 -60 0 -60S24 -66 20 -94" stroke="#e6eaf0" strokeWidth="5" fill="none" strokeLinecap="round" />
      <path d="M-13 -54L13 -34V-54L-13 -34z" fill="#b5402a" stroke="#ffd98a" strokeWidth="1.5" /><path d="M0 -44Q16 -36 20 -24M0 -44Q-14 -34 -18 -24" stroke="#ffd98a" fill="none" /><circle cx="20" cy="-23" r="2.5" fill="#ffd98a" /><circle cx="-18" cy="-23" r="2.5" fill="#ffd98a" />
      <path d="M-18 0Q0 -12 18 0z" fill="#6b7280" />
    </>
  ),
  gulalPlate: (
    <>
      {[['#ff2e8a', -22], ['#ffcf1f', -7], ['#19c5dd', 8], ['#5fd13a', 23]].map(([c, x]) => <path key={c} d={`M${Number(x) - 13} -6Q${x} -46 ${Number(x) + 13} -6z`} fill={String(c)} />)}
      <path d="M-42 -8H42Q34 2 16 2H-16Q-34 2 -42 -8z" fill="#d9992b" />
    </>
  ),
  bonfire: Fire,
  pichkari: (
    <g transform="translate(-6 -18) rotate(-34)">
      <rect x="-26" y="-9" width="48" height="18" rx="5" fill="#19a5dd" /><path d="M-26 0H-46M-46 -9V9" stroke="#ffcf1f" strokeWidth="5" strokeLinecap="round" /><path d="M22 -5L36 -2V2L22 5z" fill="#ff6a1f" />
      <path d="M-12 -9V9M0 -9V9M12 -9V9" stroke="#fff" strokeOpacity=".6" strokeWidth="2" />
      <g fill="#ff2e8a" {...glow(2)}><circle cx="46" cy="-1" r="4" /><circle cx="58" cy="-8" r="3.5" /><circle cx="58" cy="6" r="3" /><circle cx="70" cy="-2" r="4.5" /><circle cx="76" cy="-13" r="3" /><circle cx="78" cy="10" r="3" /></g>
    </g>
  ),
  balloons: Balloons(false),
  heartBalloons: Balloons(true),
  gudi: (
    <>
      <path d="M0 0V-92" stroke="#b07a3a" strokeWidth="4.5" /><path d="M-13 -90H13L9 -106Q0 -110 -9 -106z" fill="#d9992b" />
      <path d="M-14 -88H14Q20 -60 12 -34 6 -44 0 -34 -6 -44 -12 -34 -20 -60 -14 -88z" fill="#e0307a" /><path d="M-15 -78H15M-16 -66H16" stroke="#ffd23f" strokeWidth="3" />
      <path d="M-14 -88Q-24 -62 -14 -48M14 -88Q24 -62 14 -48" stroke="#ff9f1c" strokeWidth="5" strokeDasharray="1 5" strokeLinecap="round" fill="none" /><path d="M-10 -90q-12 2 -14 12M10 -90q12 2 14 12" stroke="#4e9f4d" strokeWidth="4" fill="none" />
    </>
  ),
  thali: <><path d="M-26 -8Q-18 -24 -10 -8z" fill="#e63922" /><path d="M10 -8Q18 -22 26 -8z" fill="#fff6d6" />{plate}<Diya x={0} y={-8} size={0.9} /></>,
  rakhiThali: (
    <>
      {plate}<Diya x={-20} y={-8} size={0.75} />{sweet(20, -14)}{sweet(27, -13)}
      <path d="M-30 -42Q0 -22 30 -42" stroke="#e63946" strokeWidth="3" fill="none" />
      {around(8).map((turn) => <circle key={turn} transform={`translate(0 -33) rotate(${turn})`} cy="-10" r="5" fill="#ffcf33" />)}<circle cy="-33" r="8.5" fill="#e63964" /><circle cy="-33" r="4" fill="#fff6d6" />
    </>
  ),
  bow: (
    <g transform="translate(0 -44) rotate(14)">
      <path d="M-8 -44Q34 -26 24 0 34 26 -8 44" stroke="#d9992b" strokeWidth="6" fill="none" strokeLinecap="round" /><path d="M-8 -44L-8 44" stroke="#fff6d6" strokeWidth="1.5" />
      <path d="M-34 0H40" stroke="#8a4a22" strokeWidth="3" /><path d="M54 0L38 -6V6z" fill="#e6eaf0" /><path d="M-34 0l-8 -6h8zM-34 0l-8 6h8z" fill="#ff7a1a" />
    </g>
  ),
  gada: (
    <g transform="rotate(12)">
      <path d="M0 0V-46" stroke="#b97e14" strokeWidth="6" strokeLinecap="round" /><path d="M-7 -46H7" stroke="#ffd98a" strokeWidth="5" /><circle cy="-66" r="22" fill="#f0b93a" />
      <path d="M0 -88V-44M-12 -84Q-22 -66 -12 -48M12 -84Q22 -66 12 -48" stroke="#b97e14" strokeWidth="2" fill="none" /><path d="M0 -98l5 11H-5z" fill="#f0b93a" />
    </g>
  ),
  axe: (
    <g transform="rotate(10)"><path d="M0 0V-88" stroke="#8a5a2e" strokeWidth="6" strokeLinecap="round" /><path d="M2 -84Q20 -90 34 -96 42 -66 34 -38 20 -46 2 -52z" fill="#dfe4ea" stroke="#9aa3ad" strokeWidth="1.5" /><path d="M-4 -46H4M-4 -90H4" stroke="#ffcf33" strokeWidth="4" /></g>
  ),
  dhol: Dhol,
  goldPot: (
    <>
      {[[-18, -52], [-6, -55], [7, -55], [18, -52], [-11, -62], [1, -65], [12, -62], [-30, -4], [31, -4], [40, -3]].map(([x, y]) => (
        <g key={x}><circle cx={x} cy={y} r="7.5" fill="#ffd23f" stroke="#c98a12" strokeWidth="1.3" /><circle cx={x} cy={y} r="4" fill="none" stroke="#c98a12" strokeWidth=".8" /></g>
      ))}
      <path d="M-20 -50H20V-43H14C34 -34 30 -4 14 -2V0H-14V-2C-30 -4 -34 -34 -14 -43H-20z" fill="#d9992b" /><path d="M-25 -24Q0 -15 25 -24" stroke="#c22f1f" strokeWidth="4" fill="none" />
    </>
  ),
  banyan: (
    <>
      <path d="M-12 0Q-6 -28 -10 -50H10Q6 -28 14 0z" fill="#7a4e2a" /><path d="M-26 -52V-8M-34 -56V-20M26 -52V-8M34 -56V-18" stroke="#8a6238" strokeWidth="2" />
      <path d="M-46 -56C-50 -78 -28 -86 -18 -84 -10 -100 14 -100 20 -86 36 -90 52 -74 46 -56 30 -46 -32 -46 -46 -56z" fill="#3c8a4c" /><path d="M-8 -20H9M-8 -25H9M-8 -30H8" stroke="#ff3b3b" strokeWidth="1.8" />
    </>
  ),
  rath: (
    <>
      <path d="M0 -108L4 -98H-4z" fill="#ffcf33" /><path d="M0 -100C20 -88 28 -70 32 -54H-32C-28 -70 -20 -88 0 -100z" fill="#e63922" /><path d="M0 -100C6 -86 9 -70 10 -54H-10C-9 -70 -6 -86 0 -100z" fill="#ffcf33" />
      <path d="M-30 -54H30V-26H-30z" fill="#b3402a" /><path d="M-12 -26V-42Q0 -54 12 -42V-26z" fill="#3a1410" /><Diya x={0} y={-27} size={0.6} /><path d="M-38 -26H38V-16H-38z" fill="#f0b93a" />
      {[-25, 0, 25].map((x) => <g key={x} transform={`translate(${x} -11)`}><circle r="11" fill="#ffcf33" stroke="#8a4a22" strokeWidth="2.5" />{[0, 45, 90, 135].map((t) => <path key={t} transform={`rotate(${t})`} d="M0 -10V10" stroke="#8a4a22" strokeWidth="1.5" />)}</g>)}
      <path d="M38 -20Q80 -14 130 -2" stroke="#e6d19a" strokeWidth="2.5" fill="none" />
    </>
  ),
  javara: (
    <>
      {Array.from({ length: 13 }, (_, i) => <path key={i} d={`M${(i - 6) * 3.6} -24Q${(i - 6) * 4} -46 ${(i - 6) * 6} ${-58 + Math.abs(i - 6) * 2}`} stroke={i % 2 ? '#6cc04a' : '#4e9f3d'} strokeWidth="3" fill="none" />)}
      <path d="M-28 -28H28L20 0H-20z" fill="#b5562d" /><path d="M-30 -30H30V-23H-30z" fill="#cf7440" />
    </>
  ),
  lotus: Lotus(),
  flute: (
    <g transform="translate(0 -22) rotate(-16)">
      <path d="M-46 0H46" stroke="#d9a441" strokeWidth="8" strokeLinecap="round" /><path d="M-36 -4V4M-30 -4V4M34 -4V4" stroke="#e63964" strokeWidth="3" /><g fill="#5a3512">{[-14, -4, 6, 16, 26].map((x) => <circle key={x} cx={x} r="1.8" />)}</g>
      <g transform="translate(-34 -4) rotate(-12)"><path d="M0 0V-30" stroke="#4e9f5d" strokeWidth="2" /><ellipse cy="-42" rx="12" ry="16" fill="#3aa87a" /><ellipse cy="-42" rx="8" ry="10" fill="#ffc93c" /><ellipse cy="-41" rx="4.5" ry="6" fill="#1f3fa8" /></g>
    </g>
  ),
  butterPot: (
    <>
      <path d="M-14 -50H14C34 -40 32 -4 12 0H-12C-32 -4 -34 -40 -14 -50z" fill="#b5562d" /><path d="M-18 -56H18V-48H-18z" fill="#cf7440" /><path d="M-18 -56C-16 -70 -6 -64 0 -72 6 -64 18 -70 18 -56 20 -44 13 -42 12 -50H-18z" fill="#fffaf0" />
      <path d="M-27 -28l7 6 7-6 7 6 6-6 7 6 7-6 7 6 6-6" stroke="#fff3da" strokeWidth="2.5" fill="none" />
    </>
  ),
  gear: (
    <g transform="translate(0 -32)">{around(8).map((turn) => <rect key={turn} transform={`rotate(${turn})`} x="-6" y="-31" width="12" height="14" rx="2" fill="#c9ced6" />)}<circle r="22" fill="#c9ced6" /><circle r="9" fill="#5d6570" /><path d="M-30 30L24 -24" stroke="#e0a052" strokeWidth="5" strokeLinecap="round" /><path d="M14 -34L34 -14 26 -8 8 -26z" fill="#7d8590" /></g>
  ),
  garbo: (
    <>
      <circle cy="-36" r="42" fill="#ffb52e" fillOpacity=".22" {...glow(1)} /><path d="M-13 -56H13C36 -46 34 -6 13 0H-13C-34 -6 -36 -46 -13 -56z" fill="#c2452a" /><path d="M-17 -62H17V-55H-17z" fill="#e2683f" />
      <g fill="#ffe28a" {...glow(3)}>{[[-18, -36], [-6, -38], [6, -38], [18, -36], [-12, -24], [0, -24], [12, -24], [-6, -12], [6, -12]].map(([x, y]) => <path key={`${x}${y}`} transform={`translate(${x} ${y})`} d="M0 -4.500L3.5 0 0 4.5 -3.5 0z" />)}</g>
      <path d="M-26 -46Q0 -42 26 -46" stroke="#fff" strokeWidth="2" strokeDasharray="3 3" fill="none" /><Diya x={0} y={-61} size={0.85} />
    </>
  ),
  dandiya: (
    <>
      {[[-28, '#ff3f7f', '#ffd23f'], [28, '#19a5dd', '#ffd23f']].map(([turn, a, b]) => (
        <g key={turn} transform={`translate(0 -36) rotate(${turn})`}><path d="M0 -40V40" stroke={String(a)} strokeWidth="7" strokeLinecap="round" /><path d="M0 -38V38" stroke={String(b)} strokeWidth="7" strokeDasharray="5 8" /><circle cy="42" r="4.5" fill="#e63922" /><path d="M0 44v10M-3 44l-3 9M3 44l3 9" stroke="#ffd23f" strokeWidth="1.5" /></g>
      ))}
    </>
  ),
  ravan: (
    <>
      <path d="M-24 -44H24L32 0H-32z" fill="#a8281f" /><path d="M-24 -44H24V-36H-24zM-30 -12H30V-5H-30z" fill="#ffcf33" /><path d="M-24 -42L-46 -20M24 -42L46 -20" stroke="#a8281f" strokeWidth="9" strokeLinecap="round" />
      {[-48, -37, -26, -15, 15, 26, 37, 48].map((x) => <g key={x} transform={`translate(${x} -55)`}><circle r="7" fill="#d99a66" /><path d="M-6 -5L0 -15 6 -5z" fill="#ffcf33" /><path d="M-4 3Q0 1 4 3" stroke="#2a1410" strokeWidth="2" fill="none" /></g>)}
      <circle cy="-57" r="13" fill="#e0a673" /><path d="M-13 -64L-8 -84 0 -92 8 -84 13 -64z" fill="#ffcf33" /><path d="M0 -84v12" stroke="#e63922" strokeWidth="4" /><path d="M-9 -51Q-4 -56 0 -52 4 -56 9 -51" stroke="#2a1410" strokeWidth="3.5" fill="none" /><circle cx="-5" cy="-60" r="2" /><circle cx="5" cy="-60" r="2" />
      <g transform="translate(-22 0)"><Flame size={1.6} i={1} /></g><g transform="translate(20 0)"><Flame size={1.8} i={3} /></g><Flame size={1.3} i={2} />
    </>
  ),
  kheer: <><path d="M-30 -30H30C28 -8 14 -4 10 -4V0H-10V-4C-14 -4 -28 -8 -30 -30z" fill="#dfe4ea" /><ellipse cy="-30" rx="30" ry="7" fill="#fffaf0" stroke="#b8c0ca" strokeWidth="2" /><path d="M-12 -31l5 2M0 -33l5 2M10 -30l5 1" stroke="#7fae4a" strokeWidth="3" strokeLinecap="round" /><path d="M-4 -28l4 1" stroke="#e08a2e" strokeWidth="3" /></>,
  chalni: (
    <>
      <path d="M0 0V-26" stroke="#b97e14" strokeWidth="6" strokeLinecap="round" /><circle cy="-52" r="29" fill="#fff6d6" fillOpacity=".35" stroke="#e0a52e" strokeWidth="5" />
      <path d="M-24 -62H24M-28 -52H28M-24 -42H24M-10 -78V-26M0 -80V-24M10 -78V-26M-19 -72V-32M19 -72V-32" stroke="#ffe9b0" strokeWidth="1" /><circle cy="-52" r="29" fill="none" stroke="#e63946" strokeWidth="2.5" strokeDasharray="3 7" />
    </>
  ),
  anar: (
    <>
      <path d="M-13 0L0 -24 13 0z" fill="#e0307a" /><path d="M-9 -8H9M-5 -16H5" stroke="#ffd23f" strokeWidth="2.5" />
      <g fill="none" strokeLinecap="round" strokeWidth="2.2"><path {...glow(1)} stroke="#ffe28a" d="M0 -25V-92M0 -25Q-6 -78 -20 -84M0 -25Q6 -78 20 -84" /><path {...glow(3)} stroke="#ffb52e" strokeDasharray="4 5" d="M0 -25Q-14 -70 -32 -60M0 -25Q14 -70 32 -60M0 -25Q-20 -56 -38 -36M0 -25Q20 -56 38 -36" /></g>
      <g fill="#fff6c9" {...glow(2)}>{[[0, -96], [-21, -86], [21, -86], [-34, -61], [34, -61], [-40, -36], [40, -36], [-10, -74], [11, -70]].map(([x, y]) => <circle key={`${x}${y}`} cx={x} cy={y} r="2.2" />)}</g>
    </>
  ),
  soop: (
    <>
      <path d="M-22 -24C-26 -44 -10 -50 -8 -34M-2 -26C-2 -46 14 -44 10 -28" stroke="#ffd23f" strokeWidth="8" fill="none" strokeLinecap="round" /><circle cx="20" cy="-26" r="9" fill="#ff8a1f" /><circle cx="5" cy="-22" r="8" fill="#e63922" />
      <path d="M-38 -24H38L28 0H-28z" fill="#c98f4a" /><path d="M-35 -18H35M-32 -10H32M-24 -24L-18 0M-8 -24L-6 0M8 -24L6 0M24 -24L18 0" stroke="#8a5a2e" strokeWidth="1.5" />
    </>
  ),
  tulsi: (
    <>
      <path d="M0 -44V-88" stroke="#6b4a2e" strokeWidth="3" /><g fill="#4e9f4d">{[[-12, -60], [12, -62], [-15, -74], [15, -76], [-8, -86], [8, -88], [0, -70], [0, -96]].map(([x, y]) => <ellipse key={`${x}${y}`} cx={x} cy={y} rx="10" ry="7" />)}</g>
      <path d="M-22 -46H22V-38H-22zM-28 -8H28V0H-28z" fill="#e2683f" /><path d="M-18 -38H18V-8H-18z" fill="#c2452a" /><path d="M-7 -8V-22Q0 -30 7 -22V-8z" fill="#5a1a10" /><Diya x={0} y={-8} size={0.42} /><path d="M-18 -33H18" stroke="#fff3da" strokeWidth="2" strokeDasharray="2 3" />
    </>
  ),
  conch: <g transform="translate(0 -24) rotate(-20)"><path d="M-36 4C-26 -22 8 -30 30 -10 40 2 22 10 14 20 2 30 -20 18 -36 4z" fill="#fff6ea" stroke="#d9b99a" strokeWidth="2" /><path d="M30 -10C18 -10 6 0 14 20" fill="#ffc2b0" /><path d="M-20 -8Q-14 4 -18 14M-8 -16Q0 0 -6 20M6 -20Q12 -8 6 2" stroke="#d9b99a" strokeWidth="2" fill="none" /></g>,
  charkha: (
    <>
      <path d="M-46 -4H46" stroke="#8a5a2e" strokeWidth="6" /><path d="M-18 -4L-14 -34 -10 -4M34 -4V-24" stroke="#8a5a2e" strokeWidth="4" fill="none" /><circle cx="-14" cy="-38" r="28" fill="none" stroke="#b5743a" strokeWidth="5" />
      {[0, 45, 90, 135].map((t) => <path key={t} transform={`translate(-14 -38) rotate(${t})`} d="M0 -27V27" stroke="#b5743a" strokeWidth="2.5" />)}<path d="M-14 -66L34 -26M-14 -10L34 -22" stroke="#fff" /><ellipse cx="34" cy="-24" rx="9" ry="5" fill="#fff" />
    </>
  ),
  flagpole: (
    <>
      <path d="M-20 0H8V-7H-20zM-14 -7H2V-13H-14z" fill="#e6eaf0" /><path d="M-6 -12V-106" stroke="#cfd5dc" strokeWidth="3.5" /><circle cx="-6" cy="-107" r="3" fill="#ffcf33" />
      <path d="M-4 -103Q14 -110 32 -103T62 -103V-89Q46 -82 32 -89T-4 -89z" fill="#ff9933" /><path d="M-4 -89Q14 -96 32 -89T62 -89V-75Q46 -68 32 -75T-4 -75z" fill="#fff" /><path d="M-4 -75Q14 -82 32 -75T62 -75V-61Q46 -54 32 -61T-4 -61z" fill="#138808" />
      <g transform="translate(28 -83)" stroke="#000080" fill="none"><circle r="5.5" strokeWidth="1.3" />{[0, 30, 60, 90, 120, 150].map((t) => <path key={t} transform={`rotate(${t})`} d="M0 -5V5" strokeWidth=".6" />)}</g>
    </>
  ),
  eggs: <>{[[-22, '#ffb3d1', -8], [0, '#bfe3ff', 0], [22, '#c9f0b5', 8]].map(([x, c, t]) => <g key={x} transform={`translate(${x} -17) rotate(${t})`}><path d="M0 -21C13 -14 16 17 0 17S-13 -14 0 -21z" fill={String(c)} /><path d="M-11 0l5 -4 6 4 6 -4 5 4" stroke="#fff" strokeWidth="2.5" fill="none" /></g>)}<path d="M-42 0l6-12 4 12 6-9 5 9 7-12 6 12 6-10 6 10 7-12 5 12 6-9 4 9 6-11 4 11z" fill="#5aa84a" /></>,
  tree: (
    <>
      <path d="M-6 0H6V-14H-6z" fill="#7a4a24" /><path d="M0 -100L20 -72H11L30 -44H18L38 -12H-38L-18 -44H-30L-11 -72H-20z" fill="#1f7a45" /><path d="M-13 -70Q4 -62 16 -74M-22 -42Q4 -32 24 -48M-31 -15Q4 -8 32 -20" stroke="#ffd166" strokeWidth="2.5" fill="none" />
      {[[-8, -58, '#ff5b4d'], [9, -54, '#ffd166'], [-18, -30, '#7fc8ff'], [0, -28, '#ff5b4d'], [18, -28, '#fff'], [-22, -17, '#ffd166'], [8, -82, '#ff5b4d']].map(([x, y, c], i) => <circle key={i} cx={x} cy={y} r="4" fill={String(c)} {...glow(i)} />)}
      <path d="M0 -112l3.5 8 8.5 .8-6.5 5.6 2 8.6-7.5-4.6-7.5 4.6 2-8.6-6.5-5.6 8.5-.8z" fill="#ffe066" />
    </>
  ),
  gifts: <><path d="M-34 0V-28H-4V0z" fill="#e63946" /><path d="M-19 0V-28M-34 -14H-4" stroke="#ffe9b0" strokeWidth="4" /><path d="M-19 -28q-12 -12 -12 -2 4 4 12 2 8 2 12 -2 0 -10 -12 2z" fill="#ffe9b0" /><path d="M0 0V-20H32V0z" fill="#2fa65a" /><path d="M16 0V-20" stroke="#fff" strokeWidth="4" /><path d="M16 -20q-10 -11 -11 -2 4 3 11 2 7 1 11 -2 -1 -9 -11 2z" fill="#fff" /></>,
  bouquet: <>{[[-16, -54, '#ff5c8a'], [0, -62, '#ffd1dc'], [16, -54, '#ffcf33'], [-8, -44, '#c77dff'], [9, -43, '#ff5c8a']].map(([x, y, c], i) => <g key={i} transform={`translate(${x} ${y})`}><path d="M0 0V24" stroke="#4e9f4d" strokeWidth="3" />{around(6).map((t) => <circle key={t} transform={`rotate(${t})`} cy="-6" r="5" fill={String(c)} />)}<circle r="4" fill="#fff6d6" /></g>)}<path d="M-26 -38Q0 -24 26 -38L6 0H-6z" fill="#fff1e0" /><path d="M-11 -14H11" stroke="#e63964" strokeWidth="5" /></>,
  bathukamma: <>{[[34, -8, '#ff8a3d'], [28, -22, '#ffcf33'], [22, -36, '#ff3f9a'], [16, -50, '#ffffff'], [10, -63, '#ff8a3d'], [5, -74, '#ffcf33']].map(([w, y, c]) => <g key={y}>{Array.from({ length: Math.round(Number(w) / 4.5) + 1 }, (_, i, n = Math.round(Number(w) / 4.5)) => <circle key={i} cx={-Number(w) + (i * 2 * Number(w)) / n} cy={y} r="7.5" fill={String(c)} stroke="#000" strokeOpacity=".12" />)}</g>)}<path d="M-44 -4H44Q38 4 20 4H-20Q-38 4 -44 -4z" fill="#d9992b" /></>,
};

/** A flat pattern on the ground, so it is drawn round and then pressed down. */
const onGround = (children: React.ReactNode) => <g transform="translate(195 88) scale(1 .26)">{children}</g>;

const FLOORS: Record<Floor, React.ReactNode> = {
  rangoli: onGround(
    <>
      {around(16).map((t, i) => <path key={t} transform={`rotate(${t})`} d="M0 -40C14 -54 12 -68 0 -82 -12 -68 -14 -54 0 -40z" fill={i % 2 ? '#ff3f7f' : '#ffcf33'} stroke="#fff" strokeWidth="2.5" />)}
      <circle r="44" fill="#7a3fe0" stroke="#fff" strokeWidth="3" />{around(12).map((t) => <path key={t} transform={`rotate(${t})`} d="M0 -12C9 -22 8 -32 0 -41 -8 -32 -9 -22 0 -12z" fill="#19c5b8" stroke="#fff" strokeWidth="2" />)}<circle r="13" fill="#ff8a1f" stroke="#fff" strokeWidth="3" />
      {around(32).map((t) => <circle key={t} transform={`rotate(${t})`} cy="-91" r="3.5" fill="#fff" />)}
    </>
  ),
  pookalam: onGround(<>{[[88, '#e63922'], [76, '#ffcf33'], [63, '#ffffff'], [51, '#ff8a1f'], [38, '#8a2fc0'], [25, '#ffcf33'], [12, '#e63922']].map(([r, c]) => <circle key={r} r={r} fill={String(c)} stroke={String(c)} strokeWidth="7" strokeDasharray="1 8" strokeLinecap="round" />)}{around(8).map((t) => <path key={t} transform={`rotate(${t})`} d="M0 -30L10 -56 0 -72 -10 -56z" fill="#3f9a4d" />)}</>),
  river: (
    <>
      <path d="M0 78Q24 72 48 78T96 78 144 78 192 78 240 78 288 78 336 78 390 78V110H0z" fill="#1c5f8f" /><path d="M0 90Q24 84 48 90T96 90 144 90 192 90 240 90 288 90 336 90 390 90M0 101Q24 95 48 101T96 101 144 101 192 101 240 101 288 101 336 101 390 101" stroke="#8fd0f2" strokeOpacity=".55" strokeWidth="1.5" fill="none" />
      {[[30, 88], [84, 100], [136, 86], [250, 88], [306, 101], [360, 87]].map(([x, y], i) => <g key={x}><ellipse cx={x} cy={y} rx="15" ry="4" fill="#4e9f4d" /><ellipse cx={x} cy={y + 6} rx="9" ry="2" fill="#ffc145" opacity=".5" {...glow(i)} /><Diya x={x} y={y} size={0.65} i={i} /></g>)}
    </>
  ),
  field: (
    <>
      <path d="M0 90Q98 78 195 88T390 86V110H0z" fill="#3f8a3f" />
      {Array.from({ length: 39 }, (_, i) => { const y = 96 - ((i * 7) % 5) * 2; return <g key={i} transform={`translate(${i * 10 + 5} 110)`}><path d={`M0 0V${y - 118}`} stroke="#6cae3f" strokeWidth="2" /><ellipse cy={y - 121} rx="3" ry="6.5" fill={i % 3 ? '#f2c14a' : '#ffdf6b'} /></g>; })}
    </>
  ),
  snow: <path d="M0 92Q50 78 110 90T230 88 330 84 390 92V110H0z" fill="#f4faff" />,
  hill: <><path d="M0 110L60 60 96 84 160 30 226 86 276 52 390 110z" fill="#3f7f4a" /><path d="M0 110Q100 92 195 102T390 98V110z" fill="#57a85c" /></>,
  mountains: <><path d="M0 110L60 60 96 84 160 30 226 86 276 52 390 110z" fill="#3f7f4a" /><path d="M160 30L138 49 150 47 160 54 172 46 182 49zM276 52L262 61 276 64 288 58z" fill="#f4faff" /><path d="M0 110Q100 92 195 102T390 98V110z" fill="#57a85c" /></>,
  mosque: (
    <>
      <g fill="#0d2b33"><path d="M120 110V72H270V110zM148 72C146 46 176 40 195 22 214 40 244 46 242 72zM84 110V34H98V110zM292 110V34H306V110zM81 34H101L91 14zM289 34H309L299 14zM20 110V84H84V110zM306 110V84H370V110zM34 84C34 70 46 68 52 58 58 68 70 70 70 84zM320 84C320 70 332 68 338 58 344 68 356 70 356 84z" /></g>
      <g fill="#ffd98a" {...glow(2)}><path d="M184 110V92Q195 78 206 92V110zM146 104V92Q153 84 160 92V104zM230 104V92Q237 84 244 92V104zM88 60V50Q91 45 94 50V60zM296 60V50Q299 45 302 50V60zM46 106V96Q52 90 58 96V106zM332 106V96Q338 90 344 96V106z" /></g>
    </>
  ),
  diyas: null, // drawn in front of everything, see below
};

/** These are ground of their own; everything else stands on the café's floor, so nothing floats in front of the photo. */
const OWN_GROUND: Floor[] = ['river', 'field', 'snow', 'hill', 'mountains', 'mosque'];

/** Where the things stand, from left to right. In front of the photo: small and out to the sides. */
const SPOTS: Record<number, number[]> = { 1: [195], 2: [92, 298], 3: [64, 195, 326] };
const SMALL_SPOTS: Record<number, number[]> = { 1: [195], 2: [44, 346], 3: [44, 195, 346] };
/** Pressed down in front of the photo, so they stay below the windows. */
const LOW: Partial<Record<Floor, number>> = { hill: 0.55, mountains: 0.55, mosque: 0.6, river: 0.8, field: 0.8 };

const side = (x: number) => (x < 190 ? 'kc-go-left' : x > 200 ? 'kc-go-right' : 'kc-go-down');

/** Stands on the bottom edge of its box, as wide as the box. `small`: in front of the café's photo, which has to stay clear. */
export const FestiveGround: React.FC<{ floor: Floor[]; props: Prop[]; small: boolean }> = ({ floor, props, small }) => {
  const own = floor.some((f) => OWN_GROUND.includes(f));
  const y = floor.includes('river') || floor.includes('diyas') ? 94 : 104;
  return (
    <svg aria-hidden viewBox={`0 0 ${WIDTH} ${HEIGHT}`} className="pointer-events-none absolute inset-x-0 bottom-0 block w-full overflow-visible">
      {small && (
        // the photo melts into the page's own colour: the floor, without an edge
        <g className="kc-go-down">
          <linearGradient id="kc-floor" x2="0" y2="1">
            <stop offset="0" stopColor="var(--color-night-227)" stopOpacity="0" />
            <stop offset="1" stopColor="var(--color-night-227)" />
          </linearGradient>
          {!own && <path d="M0 56H390V92H0z" fill="url(#kc-floor)" />}
          <path d={`M0 ${own ? 109 : 91.5}H390V300H0z`} fill="var(--color-night-227)" />
        </g>
      )}
      {floor.map((f) => (
        <g key={f} className="kc-go-down">
          <g transform={small ? (f === 'rangoli' || f === 'pookalam' ? 'translate(74 41) scale(.62)' : `translate(0 ${110 * (1 - (LOW[f] ?? 1))}) scale(1 ${LOW[f] ?? 1})`) : undefined}>{FLOORS[f]}</g>
        </g>
      ))}
      {props.map((p, i) => {
        const x = (small ? SMALL_SPOTS : SPOTS)[props.length][i];
        return (
          <g key={i} className={side(x)}>
            <g transform={`translate(${x} ${y}) scale(${small ? 0.62 : 1})`}>
              <ellipse rx="30" ry="4" fill="#000" opacity=".3" />
              {PROPS[p]}
            </g>
          </g>
        );
      })}
      {floor.includes('diyas') &&
        [18, 54, 90, 300, 336, 372].map((x, i) => (
          <g key={x} className={side(x)}>
            <Diya x={x} y={i % 2 ? 108 : 105} size={small ? 0.62 : 0.85} i={i} />
          </g>
        ))}
    </svg>
  );
};
