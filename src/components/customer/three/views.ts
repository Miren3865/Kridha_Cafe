/**
 * Names of the 3D views, kept apart from the 3D code so that the menu never waits for it.
 */
export type ProductKind =
  | 'thickshake'
  | 'coco'
  | 'classic'
  | 'milkshake'
  | 'softy'
  | 'gelato'
  | 'coffee'
  | 'juice'
  | 'mojito'
  | 'tea'
  | 'salad'
  | 'food'
  | 'brownie'
  | 'sweet'
  | 'farali'
  | 'cup';

export type StageView = ProductKind | 'logo' | 'coins' | 'sending' | 'success' | 'failed';

const CATEGORY_KIND: Record<string, ProductKind> = {
  'AMERICAN THICKSHAKE': 'thickshake',
  'COLD COCO': 'coco',
  'CLASSICS SHAKE': 'classic',
  'MILK SHAKE': 'milkshake',
  SOFTY: 'softy',
  GELETTO: 'gelato',
  'COLD COFFEE': 'coffee',
  'FRESH JUICE': 'juice',
  MOJITO: 'mojito',
  'ICE TEA': 'tea',
  SALAD: 'salad',
  FOODS: 'food',
  'HOT SP': 'brownie',
  SWEET: 'sweet',
  FARALI: 'farali',
};

/** The 3D product for a menu category. New categories get the café's signature shake. */
export const categoryView = (category?: string): ProductKind =>
  CATEGORY_KIND[(category ?? '').trim().toUpperCase()] ?? 'thickshake';

/** Phones that asked for less data or motion, or are very weak, keep the flat pictures. */
export const wants3D = (): boolean => {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
  const nav = navigator as Navigator & {
    deviceMemory?: number;
    connection?: { saveData?: boolean; effectiveType?: string };
  };
  if (nav.connection?.saveData || /2g/.test(nav.connection?.effectiveType ?? '')) return false;
  return (nav.deviceMemory ?? 4) >= 2;
};
