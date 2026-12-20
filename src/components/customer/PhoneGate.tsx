import React, { useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { ArrowRight, Phone, QrCode, User } from 'lucide-react';
import { CustomerSession, NAME_MAX, PHONE_PATTERN, cleanName, isValidName, loadLastVisit, startSession } from '../../services/customerSession';
import { LanguageSwitch } from '../common/LanguageSwitch';
import { lastNameOf } from '../../services/customerHistory';
import { FestiveGreeting, FestiveScene, FestiveSky } from './Festive';
import { useCustomerTheme } from '../../services/customerTheme';
import { DISPLAY_FONT, TableChip } from './ui';

/** The café from the street. */
export const CAFE_FRONT = '/images/cafe/front.webp';
/** Where the glass door is in that photo. */
const DOOR = '49% 62%';
/** Its two glass leaves in the photo, in % of the photo: they meet at `SEAM`. */
const DOORWAY = { left: 36.2, right: 61.2, top: 46.4, height: 31.8 };
const SEAM = 49.1;
/** Walking in, in seconds: up to the door, which opens on the way, and into the light. */
const WALK = 1.7;
/** A festival's decoration moves aside first. */
const MAKE_WAY = 0.6;

/** One leaf of the glass door, cut out of the photo; it swings inwards on its outer edge. */
const DoorLeaf: React.FC<{ from: number; to: number; hinge: 'left' | 'right'; delay: number }> = ({ from, to, hinge, delay }) => {
  const width = to - from;
  const doorway = DOORWAY.right - DOORWAY.left;
  return (
    <motion.span
      className="absolute inset-y-0"
      style={{
        left: `${((from - DOORWAY.left) / doorway) * 100}%`,
        width: `${(width / doorway) * 100}%`,
        transformOrigin: `${hinge} center`,
        transformPerspective: 260,
        backgroundImage: `url(${CAFE_FRONT})`,
        backgroundSize: `${10000 / width}% ${10000 / DOORWAY.height}%`,
        backgroundPosition: `${(from / (100 - width)) * 100}% ${(DOORWAY.top / (100 - DOORWAY.height)) * 100}%`,
      }}
      initial={{ rotateY: 0 }}
      animate={{ rotateY: hinge === 'left' ? 82 : -82 }}
      transition={{ duration: 0.85, delay, ease: [0.4, 0, 0.3, 1] }}
    />
  );
};

const greeting = () => {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
};

/** One of the café's steps: dark stone with a strip of light under it, brighter once it is filled in. */
const Step: React.FC<{ htmlFor: string; width: string; lit: boolean; wrong: boolean; children: React.ReactNode }> = ({ htmlFor, width, lit, wrong, children }) => (
  <label htmlFor={htmlFor} style={{ width }} className="cafe-step mx-auto flex items-center gap-3 rounded-lg px-4 py-3.5" data-state={wrong ? 'wrong' : lit ? 'lit' : 'off'}>
    {children}
  </label>
);

/** What the open door shows: lamps over the counter and the lit shelves of the home page, in the theme's colours. */
const Inside: React.FC = () => (
  <svg viewBox="0 0 250 424" preserveAspectRatio="none" className="absolute inset-0 h-full w-full">
    <radialGradient id="inside-light" cy=".35">
      <stop offset="0" stopColor="var(--color-glow-881)" stopOpacity=".75" />
      <stop offset="1" stopColor="var(--color-glow-745)" stopOpacity="0" />
    </radialGradient>
    <path d="M0 0H250V424H0z" fill="var(--color-night-282)" />
    <path d="M0 0H250V424H0z" fill="url(#inside-light)" />
    {[150, 215].map((y) => (
      <g key={y}>
        {[45, 78, 111, 144, 177, 210].map((x, i) => (
          <path key={x} d={`M${x - 8} ${y - 28}H${x + 8}L${x + 5} ${y}H${x - 5}z`} fill={['#8a5430', '#ff8fb8', '#fff6ea', '#7fbf6a', '#ffb14a', '#6b3d1e'][(i + y) % 6]} />
        ))}
        <path d={`M28 ${y}H222V${y + 5}H28z`} fill="var(--color-night-227)" />
        <path d={`M28 ${y + 6}H222`} stroke="var(--color-glow-924)" strokeWidth="2.5" />
      </g>
    ))}
    {[60, 125, 190].map((x) => (
      <g key={x}>
        <circle cx={x} cy="72" r="34" fill="var(--color-glow-924)" opacity=".28" />
        <path d={`M${x} 0V52`} stroke="var(--color-night-227)" strokeWidth="2" />
        <path d={`M${x - 15} 70Q${x} 34 ${x + 15} 70z`} fill="var(--color-night-227)" />
        <circle cx={x} cy="72" r="7" fill="#fffbe8" />
      </g>
    ))}
    <path d="M0 424L30 345H220L250 424z" fill="var(--color-glow-745)" opacity=".55" />
    <path d="M14 270H236V364H14z" fill="var(--color-night-227)" />
    <path d="M6 260H244V272H6z" fill="var(--color-glow-829)" />
    <path d="M14 358H236" stroke="var(--color-glow-924)" strokeWidth="3" />
  </svg>
);

/**
 * First screen after scanning: the customer stands in front of the café. The name and the number are
 * its lit steps, and "Come in" walks through the glass door.
 */
export const PhoneGate: React.FC<{
  tableName: string;
  onStart: (session: CustomerSession) => void;
  /** In the installed app: scan another table. */
  onScan?: () => void;
}> = ({ tableName, onStart, onScan }) => {
  const [last] = useState(loadLastVisit); // a returning customer finds both filled in
  const [name, setName] = useState(last.name);
  const [phone, setPhone] = useState(last.phone);
  const [busy, setBusy] = useState(false);
  const [walking, setWalking] = useState(false);
  const [error, setError] = useState<{ field: 'name' | 'phone' | 'form'; text: string } | null>(null);
  const { falling, garland, floor, props, sky } = useCustomerTheme();
  const still = useReducedMotion();
  const wait = falling || garland || floor || props || sky ? MAKE_WAY : 0;
  const nameOk = isValidName(name);
  const phoneOk = PHONE_PATTERN.test(phone);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    if (!nameOk) {
      setError({ field: 'name', text: 'Please enter your name.' });
      return;
    }
    if (!phoneOk) {
      setError({ field: 'phone', text: 'Please enter a valid 10 digit mobile number.' });
      return;
    }
    if (!navigator.onLine) {
      setError({ field: 'form', text: 'No internet. Please connect and try again.' });
      return;
    }
    setBusy(true);
    setError(null);
    (document.activeElement as HTMLElement | null)?.blur(); // the keyboard goes away first
    try {
      const session = await startSession(phone, name);
      setWalking(true);
      setTimeout(() => onStart(session), still ? 300 : (wait + WALK) * 1000);
    } catch (err) {
      console.error(err);
      setError({ field: 'form', text: 'Could not continue. Please order at the counter.' });
      setBusy(false);
    }
  };

  return (
    // the photo takes the room the steps leave; only a very short screen scrolls
    <form onSubmit={submit} className={`relative h-dvh flex flex-col bg-night-227 text-white ${walking ? 'overflow-hidden' : 'overflow-y-auto overflow-x-hidden'}`}>
      <div className="relative flex-1 min-h-[13rem]">
        <motion.div
          className="absolute inset-x-0 top-0"
          style={{ transformOrigin: DOOR }}
          initial={{ scale: 1.12 }}
          animate={{ scale: walking && !still ? 3.6 : 1 }}
          transition={walking ? { duration: WALK, delay: wait, ease: [0.6, 0, 0.6, 1] } : { duration: 1.6, ease: [0.2, 0.8, 0.2, 1] }}
        >
          <img src={CAFE_FRONT} alt="Kridha Cafe, Katargam, Surat" fetchPriority="high" className="block w-full aspect-[3/4] object-cover" />
          <FestiveSky away={walking} />
          {walking && !still && (
            <span
              aria-hidden
              className="absolute overflow-hidden"
              style={{ left: `${DOORWAY.left}%`, width: `${DOORWAY.right - DOORWAY.left}%`, top: `${DOORWAY.top}%`, height: `${DOORWAY.height}%` }}
            >
              <Inside />
              <DoorLeaf from={DOORWAY.left} to={SEAM} hinge="left" delay={wait + 0.6} />
              <DoorLeaf from={SEAM} to={DOORWAY.right} hinge="right" delay={wait + 0.6} />
            </span>
          )}
          <span aria-hidden className="absolute inset-x-0 -bottom-px h-1/4 bg-gradient-to-t from-night-227 to-transparent" />
        </motion.div>
        {/* reaches down to the steps of the café, so that what stands on the ground does */}
        <div className="absolute inset-x-0 top-0 -bottom-11">
          <FestiveScene away={walking} />
        </div>
      </div>

      <div className={`absolute inset-x-0 top-0 z-10 flex items-center justify-between p-4 transition-opacity duration-300 ${walking ? 'opacity-0' : ''}`}>
        <span className="flex items-center gap-2">
          <span className="rounded-full bg-night-227/80">
            <TableChip name={tableName} />
          </span>
          {onScan && (
            <button type="button" onClick={onScan} aria-label="Scan another table" className="flex h-9 w-9 items-center justify-center rounded-full bg-night-227/80 text-glow-883 ring-1 ring-white/15">
              <QrCode className="h-4 w-4" />
            </button>
          )}
        </span>
        <LanguageSwitch className="bg-night-227/80!" />
      </div>

      <motion.div
        initial={{ opacity: 0, y: 30 }}
        animate={walking ? { opacity: 0, y: 60 } : { opacity: 1, y: 0 }}
        transition={{ duration: walking ? 0.3 : 0.6, ease: 'easeOut' }}
        className="relative shrink-0 px-5 pt-14 pb-4 bg-gradient-to-b from-transparent via-night-227 via-30% to-night-227"
      >
        <FestiveGreeting className="mb-1 text-center text-lg [text-shadow:0_1px_8px_rgba(0,0,0,0.9)]" />
        <h1 className="text-center text-[2rem] leading-tight font-semibold text-glow-924" style={DISPLAY_FONT}>
          {greeting()}
        </h1>
        <p className="mt-1 mb-5 text-center text-sm text-night-855">Tell us your name and mobile number to come in.</p>

        <div className="space-y-4">
          <Step htmlFor="name" width="88%" lit={nameOk} wrong={error?.field === 'name'}>
            <User className="w-5 h-5 shrink-0 text-glow-881" />
            <input
              id="name"
              type="text"
              autoComplete="name"
              autoCapitalize="words"
              enterKeyHint="next"
              maxLength={NAME_MAX + 10}
              value={name}
              onChange={(e) => {
                setError(null);
                setName(e.target.value.replace(/^\s+/, '').replace(/\s{2,}/g, ' ').slice(0, NAME_MAX));
              }}
              onBlur={() => setName((n) => cleanName(n))}
              placeholder="Your name"
              aria-label="Your name"
              className="flex-1 min-w-0 bg-transparent text-lg font-bold outline-none placeholder:font-semibold placeholder:text-night-706"
            />
          </Step>

          <Step htmlFor="phone" width="94%" lit={phoneOk} wrong={error?.field === 'phone'}>
            <Phone className="w-5 h-5 shrink-0 text-glow-881" />
            <span className="text-lg font-bold text-night-855">+91</span>
            <input
              id="phone"
              type="tel"
              inputMode="numeric"
              autoComplete="tel-national"
              value={phone}
              onChange={(e) => {
                setError(null);
                const next = e.target.value.replace(/\D/g, '').slice(0, 10);
                setPhone(next);
                // a returning customer: their name comes with their number
                if (PHONE_PATTERN.test(next) && !isValidName(name))
                  lastNameOf(next).then((known) => known && setName((typed) => (isValidName(typed) ? typed : known)));
              }}
              placeholder="98765 43210"
              aria-label="Mobile number"
              className="flex-1 min-w-0 bg-transparent text-lg font-bold tracking-[0.08em] outline-none placeholder:font-semibold placeholder:text-night-706"
            />
          </Step>

          <button
            type="submit"
            disabled={busy}
            className="cafe-step-go w-full flex items-center justify-center gap-2 rounded-lg py-4 text-lg font-extrabold text-night-227"
          >
            <span>{busy ? 'Opening the door…' : 'Come in'}</span>
            {!busy && <ArrowRight className="w-5 h-5" />}
          </button>
        </div>

        <p role="alert" className="min-h-5 mt-4 text-center text-sm font-bold text-[#ffb4a2]">
          {error?.text}
        </p>
        <p className="text-center text-xs leading-relaxed text-night-706 [@media(max-height:640px)]:hidden">
          Your name and number are shared only with Kridha, for your order.
        </p>
      </motion.div>

      {walking && (
        <motion.span
          aria-hidden
          className="absolute inset-0 z-20 bg-[radial-gradient(circle_at_50%_40%,var(--color-glow-745),var(--color-night-227)_70%)]"
          initial={{ opacity: 0 }}
          animate={{ opacity: still ? 0 : 1 }}
          transition={{ duration: 0.35, delay: wait + WALK - 0.35, ease: 'easeIn' }}
        />
      )}
    </form>
  );
};
