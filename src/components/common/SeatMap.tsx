import React from 'react';
import { Table, TableStatus } from '../../types';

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
const FLOOR = { w: 1230, h: 620 };

type Rect = { x: number; y: number; w: number; h: number };

const LAYOUT: (Rect & { number: string })[] = [
  // Left side
  { number: '1',  x: 90,   y: 20,  w: 60,  h: 75 },
  { number: '2',  x: 235,  y: 20,  w: 70,  h: 65 },
  { number: '3',  x: 95,   y: 120, w: 60,  h: 75 },
  { number: '4',  x: 58,   y: 225, w: 162, h: 65 },
  { number: '5',  x: 24,   y: 345, w: 80,  h: 65 },
  { number: '6',  x: 168,  y: 342, w: 108, h: 65 },
  // Centre
  { number: '7',  x: 532,  y: 144, w: 140, h: 65 },
  { number: '8',  x: 446,  y: 207, w: 70,  h: 97 },
  { number: '9',  x: 700,  y: 193, w: 65,  h: 105 },
  { number: '10', x: 540,  y: 355, w: 146, h: 65 },
  // Right side
  { number: '11', x: 870,  y: 15,  w: 65,  h: 65 },
  { number: '12', x: 1022, y: 24,  w: 160, h: 65 },
  { number: '13', x: 1042, y: 186, w: 162, h: 70 },
  { number: '14', x: 1062, y: 343, w: 135, h: 72 },
];

const COUNTER: Rect = { x: 55, y: 490, w: 1155, h: 110 };

const toStyle = (r: Rect): React.CSSProperties => ({
  left: `${(r.x / FLOOR.w) * 100}%`,
  top: `${(r.y / FLOOR.h) * 100}%`,
  width: `${(r.w / FLOOR.w) * 100}%`,
  height: `${(r.h / FLOOR.h) * 100}%`,
});

export const SeatMap: React.FC<SeatMapProps> = ({
  tables,
  onTableClick,
  interactive = true,
  showLegend = true,
}) => {
  const tableMap = new Map<string, Table>(tables.map((t) => [t.number, t]));

  return (
    <div className="w-full">
      <div className="w-full overflow-x-auto pb-3 scroll-smooth">
        <div
          className="relative min-w-[640px] max-w-[1230px] mx-auto"
          style={{ aspectRatio: `${FLOOR.w} / ${FLOOR.h}` }}
        >
          {LAYOUT.map((pos) => {
            const table = tableMap.get(pos.number);
            if (!table) return null;
            const c = statusColor[table.status] ?? statusColor.available;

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
                  interactive
                    ? 'cursor-pointer hover:brightness-95 hover:shadow-md hover:scale-[1.02] active:scale-95'
                    : 'cursor-default',
                ].join(' ')}
              >
                <span className={`absolute top-1 right-1 w-2 h-2 rounded-full ${c.dot}`} />
                <span className={`font-black text-sm sm:text-lg leading-none ${c.text}`}>{table.number}</span>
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

      {showLegend && (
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
    </div>
  );
};
