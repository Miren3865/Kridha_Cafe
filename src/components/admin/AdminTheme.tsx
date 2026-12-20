import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Minus, Plus, Search } from 'lucide-react';
import { useCafe } from '../../context/CafeContext';
import { CUSTOMER_THEMES, CustomerTheme } from '../../data/customerThemes';
import { t as translate } from '../../i18n';
import { saveTheme, themeById, themeVars, watchTheme } from '../../services/customerTheme';
import { FestiveGreeting, FestiveScene, FestiveSky } from '../customer/Festive';

const GROUPS: { kind: CustomerTheme['kind']; title: string }[] = [
  { kind: 'default', title: 'Everyday look' },
  { kind: 'season', title: 'Seasons' },
  { kind: 'hindu', title: 'Hindu festivals' },
  { kind: 'national', title: 'National days' },
  { kind: 'other', title: 'Other festivals of India' },
  { kind: 'day', title: 'Special days' },
];
const SERIF = { fontFamily: "'Fraunces', 'Outfit', serif" };

/** The customer's home page, drawn small in the theme's colours. */
const PhonePreview: React.FC<{ theme: CustomerTheme }> = ({ theme }) => (
  <div
    style={themeVars(theme) as React.CSSProperties}
    className="mx-auto w-full max-w-[280px] overflow-hidden rounded-[2rem] bg-night-227 text-white shadow-xl ring-8 ring-night-159"
  >
    <div className="relative aspect-[390/250] overflow-hidden">
      <img src="/images/cafe/front.webp" alt="" className="absolute left-0 top-0 w-full max-w-none" />
      <FestiveSky theme={theme} />
      <span className="absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-night-227 to-transparent" />
      <FestiveScene theme={theme} />
    </div>
    <div className="space-y-4 px-4 pb-5">
      <div>
        <FestiveGreeting theme={theme} className="pt-3 text-sm" />
        <p className="text-2xl font-semibold text-glow-924" style={SERIF}>Welcome!</p>
        <p className="text-xs text-night-855">What are you craving today?</p>
      </div>
      <div className="flex gap-2 text-[11px] font-extrabold">
        <span className="rounded-lg bg-glow-900 px-3 py-2 text-night-227">COFFEE</span>
        <span className="rounded-lg bg-night-329 px-3 py-2 text-paper-939">SALAD</span>
        <span className="rounded-lg bg-night-329 px-3 py-2 text-paper-939">MOJITO</span>
      </div>
      <div className="flex items-center gap-3 rounded-xl border-b-[3px] border-glow-881 bg-night-308 p-2.5">
        <img src="/images/icons/coffee.webp" alt="" className="h-12 w-12 object-contain" />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-extrabold">Cold Coffee</p>
          <p className="text-sm font-bold text-glow-881">₹90</p>
        </div>
        <span className="flex items-center gap-2 rounded-lg bg-glow-881 px-2 py-1.5 text-sm font-black text-night-227">
          <Minus className="h-3.5 w-3.5" /> 1 <Plus className="h-3.5 w-3.5" />
        </span>
      </div>
      <div className="rounded-xl bg-paper-971 p-3 text-night-227">
        <div className="flex justify-between text-sm font-extrabold">
          <span>Total</span>
          <span>₹90</span>
        </div>
        <p className="mt-2.5 rounded-xl bg-gradient-to-r from-glow-745 via-glow-791 to-glow-691 py-2.5 text-center text-xs font-extrabold">Place Order</p>
      </div>
    </div>
  </div>
);

/** The theme's own colours and decoration, standing still. */
const Swatch: React.FC<{ theme: CustomerTheme }> = ({ theme }) => {
  const vars = useMemo(() => themeVars(theme), [theme]);
  return (
    <span aria-hidden style={vars as React.CSSProperties} className="kc-still relative block aspect-[390/185] w-full overflow-hidden rounded-xl bg-night-322">
      <FestiveSky theme={theme} photo={false} />
      <FestiveScene theme={theme} photo={false} />
      {theme.kind === 'default' && (
        <span className="absolute inset-0 flex items-center justify-center">
          {['bg-night-411', 'bg-glow-745', 'bg-glow-881', 'bg-paper-971'].map((colour) => (
            <span key={colour} className={`-mx-1 h-10 w-10 rounded-full ring-2 ring-night-322 ${colour}`} />
          ))}
        </span>
      )}
    </span>
  );
};

/** Admin: the season or festival look of the customer (table QR) website. */
export const AdminTheme: React.FC = () => {
  const { addToast } = useCafe();
  /** null while it is being read. */
  const [liveId, setLiveId] = useState<string | null>(null);
  const [pickedId, setPickedId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState('');
  const query = search.trim().toLowerCase();
  const found = CUSTOMER_THEMES.filter((t) => `${t.name} ${t.when} ${translate(t.name)}`.toLowerCase().includes(query));
  useEffect(() => watchTheme(setLiveId), []);
  const preview = useRef<HTMLElement>(null);
  const pick = (id: string) => {
    setPickedId(id);
    // on a phone the preview and its button are above the list
    if (window.innerWidth < 1024) preview.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const picked = themeById(pickedId ?? liveId);
  const isLive = picked.id === liveId;

  const use = async () => {
    setSaving(true);
    try {
      await saveTheme(picked.id);
      addToast('Customer theme changed', 'success');
    } catch (err) {
      console.error(err);
      addToast('Could not change the theme', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-stone-900">Customer Theme</h1>
        <p className="mt-1 text-sm text-stone-500">Choose a season or festival look for the table QR website and app. Staff screens stay the same.</p>
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-[1fr_330px]">
        <aside ref={preview} className="scroll-mt-20 space-y-4 rounded-2xl bg-white p-5 ring-1 ring-stone-200 lg:sticky lg:top-6 lg:order-2">
          <p className="text-center text-base font-extrabold text-stone-900">{picked.name}</p>
          <PhonePreview theme={picked} />
          <button
            type="button"
            onClick={use}
            disabled={saving || isLive || liveId === null}
            className="kridha-gold w-full rounded-xl py-3 text-sm font-extrabold disabled:opacity-60"
          >
            {saving ? 'Saving...' : isLive ? 'Customers see this now' : 'Use this theme'}
          </button>
        </aside>

        <div className="space-y-6">
          <label className="flex items-center gap-2.5 rounded-xl bg-white px-3.5 ring-1 ring-stone-200 focus-within:ring-2 focus-within:ring-amber-500">
            <Search className="h-4 w-4 shrink-0 text-stone-500" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search festivals"
              aria-label="Search festivals"
              className="min-w-0 flex-1 bg-transparent py-2.5 text-sm font-semibold text-stone-800 outline-none"
            />
          </label>
          {found.length === 0 && <p className="py-10 text-center text-sm font-semibold text-stone-500">No festival matches</p>}
          {GROUPS.filter(({ kind }) => found.some((t) => t.kind === kind)).map(({ kind, title }) => (
            <section key={kind}>
              <h2 className="mb-3 text-base font-extrabold text-stone-800">{title}</h2>
              <div className="grid grid-cols-2 gap-3 xl:grid-cols-3">
                {found.filter((t) => t.kind === kind).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    aria-pressed={t.id === picked.id}
                    onClick={() => pick(t.id)}
                    className={`flex flex-col rounded-2xl bg-white p-2.5 text-left transition-shadow ${
                      t.id === picked.id ? 'shadow-md ring-2 ring-amber-500' : 'ring-1 ring-stone-200 hover:ring-stone-300'
                    }`}
                  >
                    <Swatch theme={t} />
                    <span className="mt-2.5 px-1 text-sm font-extrabold leading-tight text-stone-900">{t.name}</span>
                    <span className="mt-0.5 px-1 text-xs text-stone-500">{t.when}</span>
                    {t.id === liveId && (
                      <span className="mx-1 mt-2 inline-flex items-center gap-1 self-start rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-bold text-emerald-800">
                        <Check className="h-3 w-3" /> <span>In use</span>
                      </span>
                    )}
                  </button>
                ))}
              </div>
            </section>
          ))}
        </div>
      </div>
    </div>
  );
};
