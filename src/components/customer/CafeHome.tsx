import React, { useState } from 'react';
import { motion } from 'motion/react';
import { ArrowRight, BookOpen, ClipboardList, QrCode, Search, UserPen } from 'lucide-react';
import { MenuItem } from '../../types';
import { LanguageSwitch } from '../common/LanguageSwitch';
import { Stepper } from './MenuParts';
import { CAFE_FRONT } from './PhoneGate';
import { FestiveGreeting, FestiveScene, FestiveSky } from './Festive';
import { Stage3D } from './Stage3D';
import { ProductKind, categoryView } from './three/views';
import { DISPLAY_FONT, TableChip, rupees } from './ui';

const still = (category?: string) => `/images/icons/${categoryView(category)}.webp`;

/** The empty part under the product in its picture (share of the height), so that each one stands on the shelf. */
const UNDER: Partial<Record<ProductKind, number>> = { brownie: 0.149, farali: 0.173, gelato: 0.125, salad: 0.173, softy: 0.125, sweet: 0.161 };
const SHELF_SCALE = 1.35;
const onShelf = (category: string): React.CSSProperties => ({
  transform: `translateY(${(UNDER[categoryView(category)] ?? 0.098) * SHELF_SCALE * 100}%) scale(${SHELF_SCALE})`,
});

interface Props {
  tableName: string;
  name?: string;
  /** Best first. */
  loved: MenuItem[];
  /** true: `loved` comes from real sales; false: just a few items to begin with. */
  fromSales: boolean;
  categories: string[];
  ready: boolean;
  loadError: boolean;
  cart: Record<string, number>;
  orders: number;
  /** The order on its way, if any. */
  live?: React.ReactNode;
  onChange: (id: string, delta: number) => void;
  onCategory: (category: string) => void;
  onMenu: () => void;
  /** Opens the menu with the search box ready to type in. */
  onSearch: () => void;
  onOrders: () => void;
  /** In the installed app, which does not ask for the name and number at every visit. */
  onScan?: () => void;
  onChangeNumber?: () => void;
}

/**
 * Inside the café: its sign above, the most loved items on the counter, and every category standing
 * on a lit shelf. The full menu opens from here.
 */
export const CafeHome: React.FC<Props> = ({
  tableName, name, loved, fromSales, categories, ready, loadError, cart, orders, live, onChange, onCategory, onMenu, onSearch, onOrders, onScan, onChangeNumber,
}) => {
  const [picked, setPicked] = useState('');
  const at = Math.max(0, loved.findIndex((i) => i.id === picked));
  const star = loved[at];

  const shelves: string[][] = [];
  for (let i = 0; i < categories.length; i += 3) shelves.push(categories.slice(i, i + 3));

  return (
    <motion.div
      initial={{ opacity: 0, scale: 1.05 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.5, ease: 'easeOut' }}
      className="flex-1 flex flex-col bg-night-227 text-white"
    >
      {/* the sign over the door */}
      <header className="relative overflow-hidden">
        <div className="relative aspect-[390/250] overflow-hidden">
          <img src={CAFE_FRONT} alt="Kridha Cafe" className="absolute max-w-none w-full left-0 top-0" />
          <FestiveSky />
          <span aria-hidden className="absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-night-227 to-transparent" />
          <FestiveScene />
        </div>
        <div className="absolute inset-x-0 top-0 flex items-center justify-between p-4">
          <span className="rounded-full bg-night-227/80">
            <TableChip name={tableName} />
          </span>
          <LanguageSwitch shortOnPhone className="h-10! min-w-10 justify-center bg-night-227/80!" />
        </div>
      </header>

      <FestiveGreeting className="px-5 pt-5 pb-1 text-base" />
      <div className="flex items-end justify-between gap-4 px-5">
        <div className="min-w-0">
          <h1 className="text-3xl font-semibold leading-tight text-glow-924 truncate" style={DISPLAY_FONT}>
            {name ? `Hi, ${name.split(' ')[0]}` : 'Welcome!'}
          </h1>
          <p className="text-sm text-night-855">What are you craving today?</p>
        </div>
        {orders > 0 && (
          <button onClick={onOrders} className="shrink-0 flex items-center gap-1.5 rounded-lg bg-white/10 px-3 py-2.5 text-sm font-bold text-glow-924">
            <ClipboardList className="w-4 h-4" />
            <span>My orders</span> <span>{orders}</span>
          </button>
        )}
      </div>

      {onScan && onChangeNumber && (
        <div className="mt-3 flex flex-wrap gap-2 px-5 text-xs font-bold text-night-855">
          <button onClick={onScan} className="flex items-center gap-1.5 rounded-lg bg-white/10 px-3 py-2.5">
            <QrCode className="h-4 w-4 text-glow-881" /> <span>Scan another table</span>
          </button>
          <button onClick={onChangeNumber} className="flex items-center gap-1.5 rounded-lg bg-white/10 px-3 py-2.5">
            <UserPen className="h-4 w-4 text-glow-881" /> <span>Change number</span>
          </button>
        </div>
      )}

      {live && <div className="mt-2 flex flex-col px-1">{live}</div>}

      {loadError && <p className="px-5 py-12 text-center text-sm text-[#ffb4a2]">Menu could not be loaded. Please order at the counter.</p>}

      {/* someone who knows what they want does not have to scroll past everything */}
      {ready && !loadError && (
        <div className="mt-5 flex items-stretch gap-3 px-5">
          <button onClick={onSearch} className="cafe-step flex flex-1 min-w-0 items-center gap-3 rounded-lg px-4 py-3 text-left">
            <Search className="w-5 h-5 shrink-0 text-glow-881" />
            <span className="truncate text-base text-night-706">Search shakes, coffee, snacks…</span>
          </button>
          <button onClick={onMenu} className="flex shrink-0 items-center gap-2 rounded-lg bg-white/10 px-4 text-sm font-bold text-glow-924">
            <BookOpen className="w-5 h-5" />
            <span>Menu</span>
          </button>
        </div>
      )}

      {/* the counter */}
      {star && (
        <section className="mt-8">
          <h2 className="px-5 text-2xl font-semibold" style={DISPLAY_FONT}>
            {fromSales ? 'Most loved at Kridha' : 'Good to start with'}
          </h2>
          {fromSales && <p className="px-5 text-sm text-night-855">What our guests order the most</p>}

          <div className="relative h-60">
            <span aria-hidden className="absolute right-[12%] bottom-4 h-40 w-40 rounded-full bg-glow-881/20 blur-3xl" />
            <Stage3D
              view={categoryView(star.category)}
              order={at}
              ready={ready}
              className="absolute right-0 inset-y-0 w-[56%]"
              fallback={<img src={still(star.category)} alt="" className="h-4/5 w-full object-contain" />}
            />
            <motion.div
              key={star.id}
              initial={{ opacity: 0, x: -14 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.3 }}
              className="absolute left-5 inset-y-0 w-[46%] flex flex-col justify-center items-start"
            >
              {fromSales && (
                <span className="text-6xl font-semibold leading-none text-glow-881" style={DISPLAY_FONT}>
                  {at + 1}
                </span>
              )}
              <h3 className="mt-2 text-xl font-extrabold leading-snug line-clamp-3 break-words">{star.name}</h3>
              <p className="mt-1 mb-3 text-xl font-bold text-glow-924">{rupees(star.price)}</p>
              <Stepper item={star} qty={cart[star.id] || 0} onChange={(d) => onChange(star.id, d)} />
            </motion.div>
          </div>
          <div className="cafe-light mx-5" />

          <ul className="px-5 pt-2">
            {loved.map((item, i) =>
              i === at ? null : (
                <li key={item.id} className="flex items-center gap-3 border-b border-white/10 py-2.5 last:border-0">
                  <button
                    onClick={() => setPicked(item.id)}
                    className="flex flex-1 min-w-0 items-center gap-3 text-left"
                  >
                    {fromSales && (
                      <span className="w-6 shrink-0 text-2xl font-semibold text-glow-881" style={DISPLAY_FONT}>
                        {i + 1}
                      </span>
                    )}
                    <img src={still(item.category)} alt="" loading="lazy" className="h-12 w-12 shrink-0 object-contain scale-[1.45]" />
                    <span className="min-w-0">
                      <span className="block text-[15px] font-bold leading-snug line-clamp-2">{item.name}</span>
                      <span className="block text-sm font-semibold text-glow-924">{rupees(item.price)}</span>
                    </span>
                  </button>
                  <Stepper item={item} qty={cart[item.id] || 0} onChange={(d) => onChange(item.id, d)} small />
                </li>
              )
            )}
          </ul>
        </section>
      )}

      {/* the shelves */}
      {shelves.length > 0 && (
        <section className="mt-8 px-5">
          <h2 className="text-2xl font-semibold" style={DISPLAY_FONT}>
            Everything we make
          </h2>
          {shelves.map((shelf) => (
            <div key={shelf[0]} className="mt-9">
              <div className="grid grid-cols-3 gap-2">
                {shelf.map((c) => (
                  <button key={c} onClick={() => onCategory(c)} aria-label={c} className="cafe-product flex h-28 items-end justify-center">
                    <img src={still(c)} alt="" width={320} height={248} loading="lazy" decoding="async" style={onShelf(c)} className="h-auto w-auto max-h-full max-w-full origin-bottom" />
                  </button>
                ))}
              </div>
              <div className="cafe-light" />
              <div className="mt-2.5 grid grid-cols-3 gap-2" aria-hidden>
                {shelf.map((c) => (
                  <span key={c} onClick={() => onCategory(c)} className="text-center text-xs font-bold leading-tight text-night-937 break-words">
                    {c}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </section>
      )}

      {/* room for the cart bar only when there is one */}
      <div className={`px-5 pt-9 ${Object.keys(cart).some((id) => cart[id] > 0) ? 'pb-32' : 'pb-10'}`}>
        <button onClick={onMenu} className="cafe-step-go flex w-full items-center justify-center gap-2 rounded-lg py-4 text-lg font-extrabold text-night-227">
          <span>See full menu</span> <ArrowRight className="w-5 h-5" />
        </button>
        <p className="mt-9 text-center text-xl text-glow-924" style={DISPLAY_FONT}>
          Good food, happier mood
        </p>
        <p className="mt-1 text-center text-sm text-night-706">Kridha Cafe, Katargam, Surat</p>
      </div>
    </motion.div>
  );
};
