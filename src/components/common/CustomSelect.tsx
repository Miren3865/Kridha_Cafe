import React, { useState, useRef, useEffect, useLayoutEffect } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown, Check } from 'lucide-react';

export interface SelectOption {
  value: string;
  label: string;
}

interface CustomSelectProps {
  value: string;
  onChange: (value: string) => void;
  options: SelectOption[];
  className?: string;
  placeholder?: string;
  id?: string;
  placement?: 'top' | 'bottom';
  searchable?: boolean;
}

export const CustomSelect: React.FC<CustomSelectProps> = ({
  value,
  onChange,
  options,
  className = '',
  placeholder = 'Select\u2026',
  id,
  placement = 'bottom',
  searchable = false,
}) => {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const containerRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const [position, setPosition] = useState<{ style: React.CSSProperties; up: boolean; listHeight: number } | null>(null);

  // The panel is rendered on <body> so that modals and scroll areas cannot clip it.
  useLayoutEffect(() => {
    if (!open) {
      setPosition(null);
      return;
    }
    const update = () => {
      const rect = containerRef.current?.getBoundingClientRect();
      if (!rect) return;
      const gap = 6;
      const searchHeight = searchable ? 48 : 0;
      const wanted = Math.min(options.length * 38 + 8, 208) + searchHeight;
      const below = window.innerHeight - rect.bottom - gap - 8;
      const above = rect.top - gap - 8;
      const up = placement === 'top'
        ? above >= wanted || above > below
        : below < wanted && above > below;
      setPosition({
        up,
        listHeight: Math.max(80, Math.min(208, (up ? above : below) - searchHeight)),
        style: {
          left: rect.left,
          width: rect.width,
          ...(up ? { bottom: window.innerHeight - rect.top + gap } : { top: rect.bottom + gap }),
        },
      });
    };
    update();
    window.addEventListener('resize', update);
    window.addEventListener('scroll', update, true);
    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('scroll', update, true);
    };
  }, [open, options.length, placement, searchable]);

  const selected = options.find((o) => o.value === value);
  const filteredOptions = searchable 
    ? options.filter(o => o.label.toLowerCase().includes(query.toLowerCase()))
    : options;

  // Close on outside click
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      const target = e.target as Node;
      if (containerRef.current && !containerRef.current.contains(target) && !panelRef.current?.contains(target)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  // Close on Escape key
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, []);

  // Focus search input when opened and clear query when closed
  useEffect(() => {
    if (open && searchable) {
      setTimeout(() => searchInputRef.current?.focus(), 50);
    } else {
      setQuery('');
    }
  }, [open, searchable]);

  return (
    <div ref={containerRef} className={`relative ${className}`} id={id}>
      {/* Trigger button */}
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className={`w-full flex items-center justify-between px-3 py-2 bg-stone-50 border rounded-xl text-xs font-medium text-stone-800 transition-all duration-150 focus:outline-none focus:ring-2 focus:ring-amber-500/60 ${
          open
            ? 'border-amber-500 ring-2 ring-amber-500/30 bg-white'
            : 'border-stone-200 hover:border-stone-300 hover:bg-white'
        }`}
      >
        <span className={selected ? 'text-stone-800' : 'text-stone-400'}>
          {selected ? selected.label : placeholder}
        </span>
        <ChevronDown
          className={`w-3.5 h-3.5 text-stone-400 flex-shrink-0 ml-2 transition-transform duration-200 ${
            open ? 'rotate-180 text-amber-600' : ''
          }`}
        />
      </button>

      {/* Dropdown panel */}
      {open && position && createPortal(
        <div 
          ref={panelRef}
          style={position.style}
          className={`fixed z-[200] bg-white border border-stone-200 rounded-xl shadow-xl overflow-hidden animate-in fade-in duration-100 ${
            position.up
              ? 'slide-in-from-bottom-1 origin-bottom'
              : 'slide-in-from-top-1 origin-top'
          }`}
        >
          {searchable && (
            <div className="p-2 border-b border-stone-100">
              <input
                ref={searchInputRef}
                type="text"
                placeholder="Search..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onClick={(e) => e.stopPropagation()}
                onKeyDown={(e) => e.stopPropagation()}
                className="w-full px-2 py-1.5 text-xs bg-stone-50 border border-stone-200 rounded-lg focus:ring-1 focus:ring-amber-500 focus:outline-hidden"
              />
            </div>
          )}
          <ul style={{ maxHeight: position.listHeight }} className="overflow-y-auto py-1 divide-y divide-stone-50">
            {filteredOptions.length === 0 ? (
              <li className="px-3.5 py-3 text-xs text-stone-400 text-center">No results found</li>
            ) : (
              filteredOptions.map((opt) => {
                const isSelected = opt.value === value;
              return (
                <li key={opt.value}>
                  <button
                    type="button"
                    onClick={() => {
                      onChange(opt.value);
                      setOpen(false);
                    }}
                    className={`w-full flex items-center justify-between px-3.5 py-2.5 text-xs text-left transition-colors duration-100 ${
                      isSelected
                        ? 'bg-amber-50 text-amber-800 font-bold'
                        : 'text-stone-700 font-medium hover:bg-stone-50'
                    }`}
                  >
                    <span>{opt.label}</span>
                    {isSelected && <Check className="w-3 h-3 text-amber-600 flex-shrink-0" />}
                  </button>
                </li>
              );
            })
            )}
          </ul>
        </div>,
        document.body
      )}
    </div>
  );
};
