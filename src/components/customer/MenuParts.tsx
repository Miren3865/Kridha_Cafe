/** Pieces of the customer menu screen: item card, quantity stepper, cart bar and cart sheet. */
import React, { useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Lock, Minus, NotebookPen, Plus, ShoppingBag, UtensilsCrossed, X } from 'lucide-react';
import { MenuItem } from '../../types';
import { ITEM_NOTE_MAX, ServiceType } from '../../services/customerOrders';
import { ItemSubtitle } from '../common/ItemSubtitle';
import { customerImage, flyToCart, tiltHandlers, useRollIn } from './effects';
import { ActionButton, DISPLAY_FONT, rupees, spring } from './ui';

/** "ADD" that turns into  − 2 +  with the number popping on every change. */
export const Stepper: React.FC<{ item: MenuItem; qty: number; onChange: (delta: number) => void; small?: boolean }> = ({
  item,
  qty,
  onChange,
  small = false,
}) => (
  <AnimatePresence mode="popLayout" initial={false}>
    {qty > 0 ? (
      <motion.div
        key="stepper"
        initial={{ scale: 0.6, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.6, opacity: 0 }}
        transition={spring}
        className={`flex items-center rounded-xl bg-night-247 text-glow-883 shadow-md ring-1 ring-glow-883/40 ${small ? 'gap-2 px-1.5 py-1' : 'gap-3 px-2 py-1.5'}`}
      >
        <motion.button whileTap={{ scale: 0.8 }} aria-label={`Remove one ${item.name}`} onClick={() => onChange(-1)} className="p-1">
          <Minus className="w-4 h-4" />
        </motion.button>
        <div className="w-5 h-5 overflow-hidden relative">
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.span
              key={qty}
              initial={{ y: 14, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: -14, opacity: 0 }}
              transition={{ duration: 0.18 }}
              className="absolute inset-0 flex items-center justify-center text-sm font-black"
            >
              {qty}
            </motion.span>
          </AnimatePresence>
        </div>
        <motion.button whileTap={{ scale: 0.8 }} aria-label={`Add one ${item.name}`} onClick={() => onChange(1)} className="p-1">
          <Plus className="w-4 h-4" />
        </motion.button>
      </motion.div>
    ) : (
      <motion.button
        key="add"
        initial={{ scale: 0.6, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.6, opacity: 0 }}
        transition={spring}
        onClick={() => onChange(1)}
        aria-label={`Add ${item.name}`}
        className="c3d-key [--c3d-edge:var(--color-glow-745)] flex items-center gap-1 px-4 py-2 rounded-xl bg-white text-glow-572 ring-2 ring-glow-745/70 text-xs font-black tracking-wider"
      >
        ADD <Plus className="w-3.5 h-3.5" />
      </motion.button>
    )}
  </AnimatePresence>
);

interface CardProps {
  item: MenuItem;
  qty: number;
  index: number;
  /** Must stay the same function, so that only the changed card is drawn again. */
  onChange: (id: string, delta: number) => void;
}

export const MenuItemCard: React.FC<CardProps> = React.memo(({ item, qty, index, onChange }) => {
  const photo = useRef<HTMLImageElement>(null);
  const box = useRollIn();
  const change = (delta: number) => {
    if (delta > 0) flyToCart(photo.current);
    onChange(item.id, delta);
  };
  return (
    <div ref={box} className="c3d-roll">
      <article
        {...tiltHandlers}
        style={{ '--i': Math.min(index, 8) } as React.CSSProperties}
        className={`c3d-tilt flex items-center gap-4 cafe-card rounded-2xl p-3 pr-4`}
        data-added={qty > 0}
      >
        <div className="relative w-24 h-24 shrink-0">
          <img
            ref={photo}
            src={customerImage(item)}
            alt=""
            loading="lazy"
            decoding="async"
            className={`c3d-photo w-full h-full rounded-2xl object-cover ${qty > 0 ? 'is-added' : ''}`}
          />
          <AnimatePresence>
            {qty > 0 && (
              <motion.span
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                exit={{ scale: 0 }}
                transition={spring}
                className="absolute -top-1.5 -left-1.5 min-w-6 h-6 px-1.5 rounded-full bg-glow-745 text-night-227 text-xs font-black flex items-center justify-center ring-2 ring-night-267"
              >
                {qty}
              </motion.span>
            )}
          </AnimatePresence>
        </div>
        <div className="flex-1 min-w-0 self-stretch flex flex-col justify-between py-1">
          <div>
            <h3 className="text-[15px] font-extrabold leading-snug break-words">{item.name}</h3>
            <ItemSubtitle item={item} className="text-xs text-night-782 truncate mt-0.5" />
          </div>
          <div className="flex items-center justify-between mt-2">
            <span className="text-lg font-black text-glow-924">{rupees(item.price)}</span>
            <Stepper item={item} qty={qty} onChange={change} />
          </div>
        </div>
      </article>
    </div>
  );
});

/** The same item as a box: photo on top, name, price and ADD under it, two to a row. */
export const MenuItemBox: React.FC<CardProps> = React.memo(({ item, qty, index, onChange }) => {
  const photo = useRef<HTMLImageElement>(null);
  const box = useRollIn();
  const change = (delta: number) => {
    if (delta > 0) flyToCart(photo.current);
    onChange(item.id, delta);
  };
  return (
    <div ref={box} className="c3d-roll h-full">
      <article
        {...tiltHandlers}
        style={{ '--i': Math.min(index, 8) } as React.CSSProperties}
        className={`c3d-tilt h-full flex flex-col cafe-card rounded-2xl p-2.5`}
        data-added={qty > 0}
      >
        <div className="relative aspect-square">
          <img
            ref={photo}
            src={customerImage(item)}
            alt=""
            loading="lazy"
            decoding="async"
            className={`c3d-photo w-full h-full rounded-2xl object-cover ${qty > 0 ? 'is-added' : ''}`}
          />
          <AnimatePresence>
            {qty > 0 && (
              <motion.span
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                exit={{ scale: 0 }}
                transition={spring}
                className="absolute -top-1.5 -left-1.5 min-w-6 h-6 px-1.5 rounded-full bg-glow-745 text-night-227 text-xs font-black flex items-center justify-center ring-2 ring-night-267"
              >
                {qty}
              </motion.span>
            )}
          </AnimatePresence>
        </div>
        <div className="flex-1 flex flex-col px-1 pt-2.5">
          <h3 className="text-[13px] font-extrabold leading-snug line-clamp-2 break-words">{item.name}</h3>
          <ItemSubtitle item={item} className="text-xs text-night-782 truncate mt-0.5" />
          <div className="mt-auto pt-2 flex flex-wrap items-center justify-between gap-1.5">
            <span className="text-base font-black text-glow-924">{rupees(item.price)}</span>
            <Stepper item={item} qty={qty} onChange={change} small />
          </div>
        </div>
      </article>
    </div>
  );
});

/** One category in the "all categories" view: a wide board with its photo on the right, lit from below. */
export const CategoryBoard: React.FC<{ name: string; image: string; count: number; inCart: number; index: number; onOpen: () => void }> = ({
  name,
  image,
  count,
  inCart,
  index,
  onOpen,
}) => (
  <motion.button
    initial={{ opacity: 0, y: 14 }}
    animate={{ opacity: 1, y: 0 }}
    transition={{ ...spring, delay: Math.min(index, 10) * 0.03 }}
    whileTap={{ scale: 0.97 }}
    onClick={onOpen}
    className="block w-full text-left"
  >
    <span className="relative block h-32 overflow-hidden rounded-t-2xl bg-night-282">
      <img src={image} alt="" loading="lazy" decoding="async" className="absolute right-0 inset-y-0 h-full w-[62%] object-cover" />
      <span aria-hidden className="absolute inset-0 bg-gradient-to-r from-night-282 from-38% via-night-282/60 via-58% to-transparent" />
      <span className="relative flex h-full w-[56%] flex-col justify-center pl-5">
        <span className="text-[1.35rem] font-semibold capitalize leading-tight text-white break-words" style={DISPLAY_FONT}>
          {name.toLowerCase()}
        </span>
        <span className="mt-1 text-sm font-semibold text-glow-924">
          {count} {count === 1 ? 'item' : 'items'}
        </span>
      </span>
      {inCart > 0 && (
        <span className="absolute top-3 right-3 min-w-7 h-7 px-2 rounded-full bg-glow-881 text-night-227 text-sm font-black flex items-center justify-center">
          {inCart}
        </span>
      )}
    </span>
    <span className="cafe-light block" />
  </motion.button>
);

export const MenuSkeleton: React.FC = () => (
  <div className="space-y-3">
    {[0, 1, 2, 3].map((i) => (
      <div key={i} className="cafe-card flex items-center gap-4 rounded-2xl p-3 animate-pulse">
        <div className="w-24 h-24 rounded-2xl bg-white/10" />
        <div className="flex-1 space-y-2">
          <div className="h-4 w-3/4 rounded bg-white/10" />
          <div className="h-3 w-1/3 rounded bg-white/10" />
          <div className="h-5 w-1/4 rounded bg-white/10 mt-4" />
        </div>
      </div>
    ))}
  </div>
);

/** Floating bar at the bottom while the cart has items. */
export const CartBar: React.FC<{ count: number; total: number; onOpen: () => void }> = ({ count, total, onOpen }) => (
  <motion.div
    initial={{ y: 90, rotateX: -90, opacity: 0 }}
    animate={{ y: 0, rotateX: 0, opacity: 1 }}
    exit={{ y: 90, rotateX: -90, opacity: 0 }}
    transition={spring}
    style={{ transformPerspective: 700 }}
    className="fixed bottom-0 inset-x-0 mx-auto max-w-md p-4 z-10"
  >
    <motion.button
      onClick={onOpen}
      className="c3d-key [--c3d-edge:var(--color-night-162)] w-full flex items-center justify-between bg-gradient-to-b from-night-411 to-night-291 text-white ring-1 ring-white/20 rounded-2xl pl-3 pr-5 py-3"
    >
      <span className="flex items-center gap-3">
        <motion.span
          key={count}
          initial={{ rotateX: -110, scale: 0.8 }}
          animate={{ rotateX: 0, scale: 1 }}
          transition={{ type: 'spring', stiffness: 260, damping: 14 }}
          style={{ transformPerspective: 220 }}
          className="relative w-11 h-11 rounded-xl bg-glow-745 flex items-center justify-center"
        >
          <ShoppingBag className="w-5 h-5 text-night-227" />
          <span className="absolute -top-1.5 -right-1.5 min-w-5 h-5 px-1 rounded-full bg-white text-night-227 text-[11px] font-black flex items-center justify-center">
            {count}
          </span>
        </motion.span>
        <span className="text-left">
          <span className="block text-[11px] font-bold text-night-782">
            {count} item{count > 1 ? 's' : ''} added
          </span>
          <span className="block text-lg font-black leading-tight">{rupees(total)}</span>
        </span>
      </span>
      <span className="text-sm font-extrabold text-glow-883 flex items-center gap-1">
        View order
        <motion.span animate={{ x: [0, 4, 0] }} transition={{ duration: 1.4, repeat: Infinity }}>
          →
        </motion.span>
      </span>
    </motion.button>
  </motion.div>
);

/** "Add note" under an item of the order; a tap turns it into a box to write in. */
const ItemNote: React.FC<{ item: MenuItem; note: string; disabled: boolean; onNote: (note: string) => void }> = ({ item, note, disabled, onNote }) => {
  const [writing, setWriting] = useState(false);
  if (!writing && !note) {
    return (
      <button
        type="button"
        disabled={disabled}
        onClick={() => setWriting(true)}
        className="mt-1.5 ml-1 flex items-center gap-1.5 rounded-full bg-paper-950 px-3 py-1.5 text-xs font-extrabold text-glow-457"
      >
        <NotebookPen className="h-3.5 w-3.5" /> <span>Add note</span>
      </button>
    );
  }
  return (
    <div className="mt-2 flex items-center gap-2 rounded-xl bg-paper-974 pl-3 ring-1 ring-paper-870 focus-within:ring-2 focus-within:ring-glow-745">
      <NotebookPen className="h-4 w-4 shrink-0 text-glow-654" />
      {/* 16px letters: smaller ones make an iPhone zoom the page in */}
      <input
        autoFocus={writing}
        value={note}
        disabled={disabled}
        maxLength={ITEM_NOTE_MAX}
        enterKeyHint="done"
        aria-label={`Note for ${item.name}`}
        placeholder="e.g. less sugar, no ice"
        onChange={(e) => onNote(e.target.value)}
        onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
        onBlur={() => setWriting(false)}
        className="min-w-0 flex-1 bg-transparent py-2 text-base font-semibold text-night-227 placeholder-paper-593 outline-none"
      />
      {note && (
        <button type="button" aria-label="Remove note" disabled={disabled} onClick={() => onNote('')} className="flex h-9 w-9 shrink-0 items-center justify-center text-night-576">
          <X className="h-4 w-4" />
        </button>
      )}
    </div>
  );
};

interface SheetProps {
  tableName: string;
  lines: MenuItem[];
  cart: Record<string, number>;
  notes: Record<string, string>;
  onNote: (id: string, note: string) => void;
  total: number;
  service: ServiceType | null;
  onService: (service: ServiceType) => void;
  payOnline: boolean;
  sending: boolean;
  sendError: string;
  onChange: (id: string, delta: number) => void;
  onClose: () => void;
  onSubmit: () => void;
}

/** Bottom sheet with the order, bill and the Pay / Place order button. Drag down to close. */
export const CartSheet: React.FC<SheetProps> = ({
  tableName,
  lines,
  cart,
  notes,
  onNote,
  total,
  service,
  onService,
  payOnline,
  sending,
  sendError,
  onChange,
  onClose,
  onSubmit,
}) => {
  const count = lines.reduce((n, i) => n + cart[i.id], 0);
  /** The order button was pressed with neither Dine-in nor Takeaway picked. */
  const [asked, setAsked] = useState(false);
  const missing = asked && !service;
  return (
    <motion.div
      className="fixed inset-0 z-20 flex items-end justify-center"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
    >
      <div className="absolute inset-0 bg-night-196/60 backdrop-blur-[2px]" onClick={onClose} />
      <motion.div
        role="dialog"
        aria-label="Your order"
        className="relative w-full max-w-md max-h-[88vh] flex flex-col bg-paper-971 text-night-227 rounded-t-[2.25rem] shadow-2xl"
        initial={{ y: '100%', rotateX: -38 }}
        animate={{ y: 0, rotateX: 0 }}
        exit={{ y: '100%', rotateX: -38 }}
        transition={{ type: 'spring', stiffness: 320, damping: 34 }}
        style={{ transformPerspective: 1100, transformOrigin: '50% 100%' }}
        drag="y"
        dragConstraints={{ top: 0, bottom: 0 }}
        dragElastic={{ top: 0, bottom: 0.6 }}
        onDragEnd={(_, info) => {
          if (info.offset.y > 110 || info.velocity.y > 600) onClose();
        }}
      >
        <div className="pt-3 pb-1 flex justify-center cursor-grab">
          <div className="w-12 h-1.5 rounded-full bg-paper-846" />
        </div>
        <div className="flex items-center justify-between px-6 pt-2 pb-4">
          <div>
            <h2 className="text-2xl font-semibold" style={DISPLAY_FONT}>
              Your order
            </h2>
            <p className="text-xs font-bold text-night-661">
              {tableName} · {count} {count === 1 ? 'item' : 'items'}
            </p>
          </div>
          <motion.button
            whileTap={{ scale: 0.85, rotate: 90 }}
            aria-label="Close"
            onClick={onClose}
            className="w-10 h-10 rounded-full bg-white shadow-sm flex items-center justify-center"
          >
            <X className="w-5 h-5" />
          </motion.button>
        </div>

        <div className="overflow-y-auto px-5 space-y-2.5 pb-2" onPointerDownCapture={(e) => e.stopPropagation()}>
          {lines.length === 0 && <p className="text-sm text-night-661 py-8 text-center">Your order is empty.</p>}
          <AnimatePresence initial={false}>
            {lines.map((item) => (
              <motion.div
                key={item.id}
                layout
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0, rotateY: -70, x: -40 }}
                transition={{ duration: 0.25 }}
                style={{ transformPerspective: 600 }}
                className="overflow-hidden"
              >
                <div className="bg-white rounded-2xl p-2.5 pr-3">
                <div className="flex items-center gap-3">
                  <img src={customerImage(item)} alt="" className="c3d-photo w-12 h-12 mx-1 rounded-xl object-cover shrink-0" />
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-extrabold break-words leading-snug">{item.name}</div>
                    <div className="text-xs font-bold text-night-661">
                      {rupees(item.price)} × {cart[item.id]} ={' '}
                      <span className="text-night-227">{rupees(item.price * cart[item.id])}</span>
                    </div>
                  </div>
                  <Stepper item={item} qty={cart[item.id]} onChange={(d) => onChange(item.id, d)} small />
                </div>
                <ItemNote item={item} note={notes[item.id] || ''} disabled={sending} onNote={(note) => onNote(item.id, note)} />
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>

        <div className="p-5 pt-3 space-y-3 border-t border-paper-926 bg-paper-971">
          <div role="radiogroup" aria-label="Dine-in or Takeaway" aria-required className="space-y-2">
            <p className={`px-1 text-xs font-extrabold ${missing ? 'text-rose-600' : 'text-night-227'}`} role={missing ? 'alert' : undefined}>
              {missing ? 'Please choose Dine-in or Takeaway' : 'How would you like your order?'}
            </p>
            <div className="grid grid-cols-2 gap-2.5">
              {(
                [
                  ['dine_in', UtensilsCrossed, 'Dine-in', 'Serve at my table'],
                  ['takeaway', ShoppingBag, 'Takeaway', 'Pack as parcel'],
                ] as const
              ).map(([value, Icon, label, hint]) => {
                const on = service === value;
                return (
                  <motion.button
                    key={value}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    disabled={sending}
                    whileTap={{ scale: 0.96 }}
                    onClick={() => onService(value)}
                    className={`flex items-center gap-2.5 rounded-2xl px-3 py-2.5 text-left ring-2 transition-colors ${
                      on ? 'bg-night-247 text-glow-883 ring-glow-745' : missing ? 'bg-white ring-rose-400' : 'bg-white ring-paper-884'
                    }`}
                  >
                    <Icon className="w-5 h-5 shrink-0" />
                    <span className="min-w-0">
                      <span className="block text-sm font-extrabold leading-tight">{label}</span>
                      <span className={`block text-[11px] font-semibold ${on ? 'text-night-782' : 'text-night-576'}`}>{hint}</span>
                    </span>
                  </motion.button>
                );
              })}
            </div>
          </div>
          <div className="bg-white rounded-2xl px-4 py-3 space-y-1.5 text-sm">
            <div className="flex justify-between text-night-576 font-semibold">
              <span>Item total</span>
              <span>{rupees(total)}</span>
            </div>
            <div className="flex justify-between text-base font-black pt-1.5 border-t border-dashed border-paper-884">
              <span>To pay</span>
              <motion.span key={total} initial={{ scale: 1.15 }} animate={{ scale: 1 }}>
                {rupees(total)}
              </motion.span>
            </div>
          </div>
          {sendError && <p className="text-xs font-bold text-rose-600 text-center">{sendError}</p>}
          <ActionButton onClick={() => (service ? onSubmit() : setAsked(true))} disabled={sending || lines.length === 0} shimmer={payOnline}>
            {payOnline && <Lock className="w-4 h-4" />}
            {sending ? 'Please wait…' : payOnline ? `Pay ${rupees(total)}` : 'Place order'}
          </ActionButton>
          <p className="text-center text-[11px] font-semibold text-night-661">
            {payOnline ? 'Secure UPI payment · GPay · PhonePe · Paytm · BHIM' : 'Pay at the counter after your order'}
          </p>
        </div>
      </motion.div>
    </motion.div>
  );
};
