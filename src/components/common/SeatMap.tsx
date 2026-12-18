import React, { Suspense, lazy, useMemo, useState } from 'react';
import { Box, QrCode, Square } from 'lucide-react';
import { useCafe } from '../../context/CafeContext';
import { useBrowsingTables } from '../../services/tablePresence';

const SeatMap3D = lazy(() => import('./SeatMap3D'));
const VIEW_KEY = 'kridha_seatmap_view';

/** Shows the 2D map instead when the 3D one cannot run (no WebGL). */
class Fallback extends React.Component<{ fallback: React.ReactNode; children: React.ReactNode }, { failed: boolean }> {
  declare props: Readonly<{ fallback: React.ReactNode; children: React.ReactNode }>;
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}
import { Order, Table, TableStatus } from '../../types';

/**
 * A table where a customer is ordering from the table QR code:
 * 'browsing' = the QR menu is open on a phone; 'paying' = paying by UPI right now; 'new' = order just placed (not started, or under 10 minutes);
 * 'active' = a QR order still being served.
 */
export type QrMark = 'browsing' | 'paying' | 'new' | 'active';
export const QR_LABEL: Record<QrMark, string> = { browsing: 'QR · Browsing', paying: 'QR · Paying', new: 'QR order', active: 'QR order' };
/** Marks that pulse: a customer is busy at the table right now. */
export const QR_LIVE = (m?: QrMark) => m === 'browsing' || m === 'paying' || m === 'new';

/** When the order was placed: from its id (ord-<time>-…). */
const placedAt = (o: Order) => Number(/^ord-(\d{12,})/.exec(o.id)?.[1]) || 0;

/** QR marks by table number, live. */
export const useQrTables = (tables: Table[]): Map<string, QrMark> => {
  const { orders, awaitingPayments } = useCafe();
  const browsing = useBrowsingTables();
  // a placed order counts as new for 10 minutes; check again each half minute
  const [now, setNow] = useState(() => Date.now());
  React.useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(t);
  }, []);
  return useMemo(() => {
    const byId = new Map(tables.map((t) => [t.id, t.number]));
    const marks = new Map<string, QrMark>();
    const rank: Record<QrMark, number> = { active: 0, browsing: 1, new: 2, paying: 3 };
    const put = (tableId: string, m: QrMark) => {
      const n = byId.get(tableId);
      if (!n) return;
      const old = marks.get(n);
      if (!old || rank[m] > rank[old]) marks.set(n, m);
    };
    for (const o of orders) {
      if (!o.qrRequestId || o.status === 'completed' || o.status === 'cancelled') continue;
      const fresh = o.status === 'new' || now - placedAt(o) < 10 * 60_000;
      put(o.tableId, fresh ? 'new' : 'active');
    }
    for (const r of awaitingPayments) put(r.tableId, 'paying');
    for (const tableId of browsing) put(tableId, 'browsing');
    return marks;
  }, [orders, awaitingPayments, tables, now, browsing]);
};

interface SeatMapProps {
  tables: Table[];
  onTableClick?: (table: Table) => void;
  interactive?: boolean;
  showControls?: boolean;
  showLegend?: boolean;
}

const statusColor: Record<TableStatus, { bg: string; border: string; text: string; dot: string }> = {
  available:  { bg: 'bg-emerald-50 hover:bg-emerald-100/70', border: 'border-emerald-500', text: 'text-emerald-800', dot: 'bg-emerald-500' },
  occupied:   { bg: 'bg-amber-50 hover:bg-amber-100/70',     border: 'border-amber-500',   text: 'text-amber-900',   dot: 'bg-amber-500' },
  preparing:  { bg: 'bg-blue-50 hover:bg-blue-100/70',       border: 'border-blue-500',    text: 'text-blue-900',    dot: 'bg-blue-500' },
  ready:      { bg: 'bg-teal-100 hover:bg-teal-200/70',      border: 'border-teal-600',    text: 'text-teal-900',    dot: 'bg-teal-600' },
  served:     { bg: 'bg-purple-50 hover:bg-purple-100/70',   border: 'border-purple-500',  text: 'text-purple-900',  dot: 'bg-purple-500' },
};

/* ── Floor plan ───────────────────────────────────────────
   Positions are in floor-plan units (FLOOR.w x FLOOR.h),
   with the counter along the bottom.                       */
export const FLOOR = { w: 1230, h: 690 };

export type Rect = { x: number; y: number; w: number; h: number };

// The three table sizes: standard (as table 7), small (as table 11), long (as table 4).
const STD   = { w: 140, h: 65 };
const TALL  = { w: STD.h, h: STD.w }; // standard table turned upright
const SMALL = { w: 65, h: 65 };
const LONG  = { w: 162, h: 65 };

export const LAYOUT: (Rect & { number: string })[] = [
  // Left side
  { number: '1',  x: 77.5,  y: 20,  ...TALL },
  { number: '2',  x: 247.5, y: 20,  ...SMALL },
  { number: '3',  x: 77.5,  y: 185, ...TALL },
  { number: '4',  x: 114,   y: 355, ...LONG },
  { number: '5',  x: 40,    y: 450, ...STD },
  { number: '6',  x: 210,   y: 450, ...STD },
  // Centre (symmetric around the middle of the floor)
  { number: '7',  x: 545,   y: 135, ...STD },
  { number: '8',  x: 455,   y: 225, ...TALL },
  { number: '9',  x: 710,   y: 225, ...TALL },
  { number: '10', x: 545,   y: 390, ...STD },
  // Right side
  { number: '11', x: 880,   y: 20,  ...SMALL },
  { number: '12', x: 1028,  y: 20,  ...LONG },
  { number: '13', x: 1028,  y: 235, ...LONG },
  { number: '14', x: 1028,  y: 450, ...LONG },
];

export const COUNTER: Rect = { x: 40, y: 560, w: 1150, h: 110 };

const toStyle = (r: Rect): React.CSSProperties => ({
  left: `${(r.x / FLOOR.w) * 100}%`,
  top: `${(r.y / FLOOR.h) * 100}%`,
  width: `${(r.w / FLOOR.w) * 100}%`,
  height: `${(r.h / FLOOR.h) * 100}%`,
});

export const SeatMap: React.FC<SeatMapProps> = (props) => {
  const { showLegend = true } = props;
  const [view, setView] = useState<'3d' | '2d'>(() => (localStorage.getItem(VIEW_KEY) === '2d' ? '2d' : '3d'));
  const pick = (v: '3d' | '2d') => {
    setView(v);
    localStorage.setItem(VIEW_KEY, v);
  };
  const qr = useQrTables(props.tables);
  const flat = <FlatMap {...props} qr={qr} />;

  return (
    <div className="w-full">
      <div className="mb-3 flex justify-end">
        <div className="kridha-switch">
          <button type="button" onClick={() => pick('3d')} className={`flex items-center gap-1.5 px-3 py-1 text-xs ${view === '3d' ? 'kridha-gold-flat' : ''}`}>
            <Box className="h-3.5 w-3.5" /> 3D
          </button>
          <button type="button" onClick={() => pick('2d')} className={`flex items-center gap-1.5 px-3 py-1 text-xs ${view === '2d' ? 'kridha-gold-flat' : ''}`}>
            <Square className="h-3.5 w-3.5" /> 2D
          </button>
        </div>
      </div>

      {view === '3d' ? (
        <Fallback fallback={flat}>
          <Suspense fallback={<div className="flex items-center justify-center rounded-2xl bg-stone-100 text-sm font-semibold text-stone-400" style={{ height: 'min(72vh, max(380px, 54vw))' }}>Loading 3D floor…</div>}>
            <SeatMap3D tables={props.tables} qr={qr} onTableClick={props.onTableClick} interactive={props.interactive ?? true} />
          </Suspense>
        </Fallback>
      ) : (
        flat
      )}
      {showLegend && <Legend />}
    </div>
  );
};

/** The flat seat map, as before. */
const FlatMap: React.FC<SeatMapProps & { qr?: Map<string, QrMark> }> = ({ tables, onTableClick, interactive = true, qr }) => {
  const tableMap = new Map<string, Table>(tables.map((t) => [t.number, t]));

  return (
    <div className="w-full">
      <div className="w-full overflow-x-auto pb-3 scroll-smooth">
        <div
          className="relative min-w-[640px] max-w-[1100px] mx-auto"
          style={{ aspectRatio: `${FLOOR.w} / ${FLOOR.h}` }}
        >
          {LAYOUT.map((pos) => {
            const table = tableMap.get(pos.number);
            if (!table) return null;
            const c = statusColor[table.status] ?? statusColor.available;
            const mark = qr?.get(table.number);
            const live = QR_LIVE(mark);

            return (
              <div
                key={pos.number}
                onClick={() => interactive && onTableClick?.(table)}
                title={table.name}
                style={toStyle(pos)}
                className={[
                  'seat-cell absolute flex items-center justify-center rounded-lg select-none transition-all shadow-xs',
                  c.bg,
                  c.border,
                  live ? 'qr-live' : '',
                  interactive
                    ? 'cursor-pointer hover:brightness-95 hover:shadow-md hover:scale-[1.02] active:scale-95'
                    : 'cursor-default',
                ].join(' ')}
              >
                <span className={`absolute top-1 right-1 w-2 h-2 rounded-full ${c.dot}`} />
                <span className={`font-black text-sm sm:text-lg leading-none ${c.text}`}>{table.number}</span>
                {mark && (
                  <span className={`absolute -top-2.5 left-1/2 -translate-x-1/2 flex items-center gap-0.5 whitespace-nowrap rounded-full px-1.5 py-0.5 text-[9px] font-black shadow-sm ${live ? 'kridha-gold' : 'bg-[#14231c] text-amber-300'}`}>
                    <QrCode className="h-2.5 w-2.5" /> {QR_LABEL[mark]}
                  </span>
                )}
              </div>
            );
          })}

          <div
            style={toStyle(COUNTER)}
            className="seat-cell absolute flex items-center justify-center rounded-xl border-amber-400 bg-amber-50 text-amber-900 text-sm sm:text-lg font-black tracking-[0.3em] select-none cursor-default shadow-xs"
          >
            COUNTER
          </div>
        </div>
      </div>
    </div>
  );
};

const Legend: React.FC = () => (
  <>
      {(
        <div className="pt-4 pb-2 border-t border-stone-200 flex flex-wrap gap-x-6 gap-y-2.5 justify-center mt-4">
          {([
            ['available', 'Available'],
            ['occupied', 'Order Taken'],
            ['preparing', 'Preparing'],
            ['ready', 'Ready'],
            ['served', 'Served'],
          ] as [TableStatus, string][]).map(([status, label]) => (
            <span key={status} className="flex items-center gap-2 text-xs font-semibold text-stone-600">
              <span className={`w-3 h-3 rounded-full ${statusColor[status].dot}`} /> {label}
            </span>
          ))}
        </div>
      )}
  </>
);
