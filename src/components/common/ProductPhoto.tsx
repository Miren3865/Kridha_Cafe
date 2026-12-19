import React from 'react';
import { MenuItem } from '../../types';
import { getOrderItemImage, lightImage } from '../../utils/menuImages';
import { categoryView } from '../customer/three/views';

type Product = { menuItemId?: string; name?: string; image?: string };

/** The single product that stands for one of the café's own category pictures (each of those shows many cups). */
const SINGLE: Record<string, string> = {
  brownie: 'brownie',
  'classic-shake': 'classic',
  coffee: 'coffee',
  'cold-coco': 'coco',
  'dryfruit-thickshake': 'thickshake',
  farali: 'farali',
  food: 'food',
  'fresh-juice': 'juice',
  'fruit-milkshake': 'milkshake',
  gelato: 'gelato',
  mojito: 'mojito',
  softy: 'softy',
  tea: 'tea',
};

/**
 * An item's picture for screens seen from far away (kitchen, TV): its own uploaded photo, or one
 * large product of its category. Give the size, rounding and ring in `className` / `style`.
 */
export const ProductPhoto: React.FC<{ item: Product; menuItems: MenuItem[]; className: string; style?: React.CSSProperties }> = ({ item, menuItems, className, style }) => {
  const url = getOrderItemImage(item, menuItems);
  const builtIn = url.match(/^\/images\/menu\/([\w-]+)\.png$/)?.[1];
  const single = builtIn && SINGLE[builtIn];
  if (!single) {
    return <img src={lightImage(url)} alt="" draggable={false} className={`shrink-0 object-cover ${className}`} style={style} />;
  }
  // salads and sweets share a category picture with others, but have a product of their own
  const category = menuItems.find((m) => m.id === item.menuItemId)?.category;
  return (
    <span className={`block shrink-0 overflow-hidden bg-[#f3e6c8] ${className}`} style={style}>
      <img src={`/images/icons/${category ? categoryView(category) : single}.webp`} alt="" draggable={false} className="h-full w-full scale-[1.35] object-contain" />
    </span>
  );
};
