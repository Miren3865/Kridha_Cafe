import React from 'react';

const statusMeta: Record<string, { label: string; bg: string; text: string; dot: string }> = {
  new: { label: 'New', bg: 'bg-blue-50', text: 'text-blue-700', dot: 'bg-blue-500' },
  preparing: { label: 'Preparing', bg: 'bg-orange-50', text: 'text-orange-700', dot: 'bg-orange-500 animate-pulse' },
  ready: { label: 'Ready', bg: 'bg-emerald-50', text: 'text-emerald-700', dot: 'bg-emerald-500 animate-pulse' },
  served: { label: 'Served', bg: 'bg-indigo-50', text: 'text-indigo-700', dot: 'bg-indigo-500' },
  completed: { label: 'Completed', bg: 'bg-stone-100', text: 'text-stone-600', dot: 'bg-stone-400' },
  cancelled: { label: 'Cancelled', bg: 'bg-red-50', text: 'text-red-600', dot: 'bg-red-400' },
};

/** An order's status in its colour, the same on every staff screen. */
export const StatusBadge: React.FC<{ status: string; size?: 'sm' | 'md' }> = ({ status, size = 'sm' }) => {
  const meta = statusMeta[status] || statusMeta.new;
  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full font-bold uppercase tracking-wide ${meta.bg} ${meta.text} ${size === 'md' ? 'text-xs' : 'text-[11px]'}`}>
      <span className={`w-1.5 h-1.5 rounded-full ${meta.dot}`} />
      {meta.label}
    </span>
  );
};
