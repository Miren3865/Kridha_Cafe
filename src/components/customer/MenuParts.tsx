/** Pieces of the customer menu screen: item card, quantity stepper, cart bar and cart sheet. */
import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Lock, Minus, Plus, ShoppingBag, X } from 'lucide-react';
import { MenuItem } from '../../types';
import { getMenuItemImage } from '../../utils/menuImages';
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
        className={`flex items-center rounded-xl bg-[#14251f] text-[#f4d58d] shadow-md ${small ? 'gap-2 px-1.5 py-1' : 'gap-3 px-2 py-1.5'}`}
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
        whileTap={{ scale: 0.9 }}
        transition={spring}
        onClick={() => onChange(1)}
        aria-label={`Add ${item.name}`}
        className="flex items-center gap-1 px-4 py-2 rounded-xl bg-white text-[#b8862b] ring-2 ring-[#d4a441]/70 text-xs font-black tracking-wider shadow-sm"
      >
        ADD <Plus className="w-3.5 h-3.5" />
      </motion.button>
    )}
  </AnimatePresence>
);

export const MenuItemCard: React.FC<{ item: MenuItem; qty: number; index: number; onChange: (delta: number) => void }> = ({
  item,
  qty,
  index,
  onChange,
}) => (
  <motion.article
    layout
    initial={{ opacity: 0, y: 18 }}
    animate={{ opacity: 1, y: 0 }}
    transition={{ delay: Math.min(index, 8) * 0.04, duration: 0.35, ease: 'easeOut' }}
    className={`flex items-center gap-4 bg-white rounded-[1.6rem] p-3 pr-4 transition-shadow ${
      qty > 0
        ? 'shadow-[0_12px_30px_-18px_rgba(184,134,43,0.9)] ring-2 ring-[#d4a441]/60'
        : 'shadow-[0_10px_30px_-22px_rgba(16,32,26,0.5)] ring-1 ring-black/[0.03]'
    }`}
  >
    <div className="relative w-24 h-24 shrink-0">
      <img src={getMenuItemImage(item)} alt="" loading="lazy" className="w-full h-full rounded-2xl object-cover" />
      <AnimatePresence>
        {qty > 0 && (
          <motion.span
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            exit={{ scale: 0 }}
            transition={spring}
            className="absolute -top-1.5 -left-1.5 min-w-6 h-6 px-1.5 rounded-full bg-[#d4a441] text-[#10201a] text-xs font-black flex items-center justify-center ring-2 ring-white"
          >
            {qty}
          </motion.span>
        )}
      </AnimatePresence>
    </div>
    <div className="flex-1 min-w-0 self-stretch flex flex-col justify-between py-1">
      <div>
        <h3 className="text-[15px] font-extrabold leading-snug break-words">{item.name}</h3>
        {item.description && <p className="text-xs text-[#8a968f] truncate mt-0.5">{item.description}</p>}
      </div>
      <div className="flex items-center justify-between mt-2">
        <span className="text-lg font-black text-[#10201a]">{rupees(item.price)}</span>
        <Stepper item={item} qty={qty} onChange={onChange} />
      </div>
    </div>
  </motion.article>
);

export const MenuSkeleton: React.FC = () => (
  <div className="space-y-3">
    {[0, 1, 2, 3].map((i) => (
      <div key={i} className="flex items-center gap-4 bg-white rounded-[1.6rem] p-3 animate-pulse">
        <div className="w-24 h-24 rounded-2xl bg-[#efe6d0]" />
        <div className="flex-1 space-y-2">
          <div className="h-4 w-3/4 rounded bg-[#efe6d0]" />
          <div className="h-3 w-1/3 rounded bg-[#efe6d0]" />
          <div className="h-5 w-1/4 rounded bg-[#efe6d0] mt-4" />
        </div>
      </div>
    ))}
  </div>
);

/** Floating bar at the bottom while the cart has items. */
export const CartBar: React.FC<{ count: number; total: number; onOpen: () => void }> = ({ count, total, onOpen }) => (
  <motion.div
    initial={{ y: 120, opacity: 0 }}
    animate={{ y: 0, opacity: 1 }}
    exit={{ y: 120, opacity: 0 }}
    transition={spring}
    className="fixed bottom-0 inset-x-0 mx-auto max-w-md p-4 z-10"
  >
    <motion.button
      whileTap={{ scale: 0.98 }}
      onClick={onOpen}
      className="w-full flex items-center justify-between bg-[#14251f] text-white rounded-2xl pl-3 pr-5 py-3 shadow-[0_18px_40px_-14px_rgba(16,32,26,0.9)]"
    >
      <span className="flex items-center gap-3">
        <motion.span
          key={count}
          initial={{ scale: 0.7 }}
          animate={{ scale: [1.25, 1] }}
          transition={{ duration: 0.35 }}
          className="relative w-11 h-11 rounded-xl bg-[#d4a441] flex items-center justify-center"
        >
          <ShoppingBag className="w-5 h-5 text-[#10201a]" />
          <span className="absolute -top-1.5 -right-1.5 min-w-5 h-5 px-1 rounded-full bg-white text-[#10201a] text-[11px] font-black flex items-center justify-center">
            {count}
          </span>
        </motion.span>
        <span className="text-left">
          <span className="block text-[11px] font-bold text-[#a9beb2]">
            {count} item{count > 1 ? 's' : ''} added
          </span>
          <span className="block text-lg font-black leading-tight">{rupees(total)}</span>
        </span>
      </span>
      <span className="text-sm font-extrabold text-[#f4d58d] flex items-center gap-1">
        View order
        <motion.span animate={{ x: [0, 4, 0] }} transition={{ duration: 1.4, repeat: Infinity }}>
          →
        </motion.span>
      </span>
    </motion.button>
  </motion.div>
);

interface SheetProps {
  tableName: string;
  lines: MenuItem[];
  cart: Record<string, number>;
  total: number;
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
  total,
  payOnline,
  sending,
  sendError,
  onChange,
  onClose,
  onSubmit,
}) => {
  const count = lines.reduce((n, i) => n + cart[i.id], 0);
  return (
    <motion.div
      className="fixed inset-0 z-20 flex items-end justify-center"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
    >
      <div className="absolute inset-0 bg-[#0c1813]/60 backdrop-blur-[2px]" onClick={onClose} />
      <motion.div
        role="dialog"
        aria-label="Your order"
        className="relative w-full max-w-md max-h-[88vh] flex flex-col bg-[#faf5ea] rounded-t-[2.25rem] shadow-2xl"
        initial={{ y: '100%' }}
        animate={{ y: 0 }}
        exit={{ y: '100%' }}
        transition={{ type: 'spring', stiffness: 320, damping: 34 }}
        drag="y"
        dragConstraints={{ top: 0, bottom: 0 }}
        dragElastic={{ top: 0, bottom: 0.6 }}
        onDragEnd={(_, info) => {
          if (info.offset.y > 110 || info.velocity.y > 600) onClose();
        }}
      >
        <div className="pt-3 pb-1 flex justify-center cursor-grab">
          <div className="w-12 h-1.5 rounded-full bg-[#d8ccab]" />
        </div>
        <div className="flex items-center justify-between px-6 pt-2 pb-4">
          <div>
            <h2 className="text-2xl font-semibold" style={DISPLAY_FONT}>
              Your order
            </h2>
            <p className="text-xs font-bold text-[#8a968f]">
              {tableName} · {count} item{count === 1 ? '' : 's'}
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
          {lines.length === 0 && <p className="text-sm text-[#8a968f] py-8 text-center">Your order is empty.</p>}
          <AnimatePresence initial={false}>
            {lines.map((item) => (
              <motion.div
                key={item.id}
                layout
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0, x: -40 }}
                transition={{ duration: 0.25 }}
                className="overflow-hidden"
              >
                <div className="flex items-center gap-3 bg-white rounded-2xl p-2.5 pr-3">
                  <img src={getMenuItemImage(item)} alt="" className="w-12 h-12 rounded-xl object-cover shrink-0" />
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-extrabold break-words leading-snug">{item.name}</div>
                    <div className="text-xs font-bold text-[#8a968f]">
                      {rupees(item.price)} × {cart[item.id]} ={' '}
                      <span className="text-[#10201a]">{rupees(item.price * cart[item.id])}</span>
                    </div>
                  </div>
                  <Stepper item={item} qty={cart[item.id]} onChange={(d) => onChange(item.id, d)} small />
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>

        <div className="p-5 pt-3 space-y-3 border-t border-[#efe6d0] bg-[#faf5ea]">
          <div className="bg-white rounded-2xl px-4 py-3 space-y-1.5 text-sm">
            <div className="flex justify-between text-[#6f7d75] font-semibold">
              <span>Item total</span>
              <span>{rupees(total)}</span>
            </div>
            <div className="flex justify-between text-base font-black pt-1.5 border-t border-dashed border-[#e3d8bd]">
              <span>To pay</span>
              <motion.span key={total} initial={{ scale: 1.15 }} animate={{ scale: 1 }}>
                {rupees(total)}
              </motion.span>
            </div>
          </div>
          {sendError && <p className="text-xs font-bold text-rose-600 text-center">{sendError}</p>}
          <ActionButton onClick={onSubmit} disabled={sending || lines.length === 0} shimmer={payOnline}>
            {payOnline && <Lock className="w-4 h-4" />}
            {sending ? 'Please wait…' : payOnline ? `Pay ${rupees(total)}` : 'Place order'}
          </ActionButton>
          <p className="text-center text-[11px] font-semibold text-[#8a968f]">
            {payOnline ? 'Secure UPI payment · GPay · PhonePe · Paytm · BHIM' : 'Pay at the counter after your order'}
          </p>
        </div>
      </motion.div>
    </motion.div>
  );
};
