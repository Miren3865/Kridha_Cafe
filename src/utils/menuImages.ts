import { MenuItemCategory } from '../types';
import { optimizedImageUrl } from '../services/cloudinary';

export const CATEGORY_IMAGE_MAP: Record<Exclude<MenuItemCategory, 'All'>, string> = {
  'AMERICAN THICKSHAKE': '/images/menu/dryfruit-thickshake.png',
  'COLD COCO': '/images/menu/cold-coco.png',
  'CLASSICS SHAKE': '/images/menu/classic-shake.png',
  'MILK SHAKE': '/images/menu/fruit-milkshake.png',
  'SOFTY': '/images/menu/softy.png',
  'GELETTO': '/images/menu/gelato.png',
  'COLD COFFEE': '/images/menu/coffee.png',
  'FRESH JUICE': '/images/menu/fresh-juice.png',
  'MOJITO': '/images/menu/mojito.png',
  'ICE TEA': '/images/menu/tea.png',
  'SALAD': '/images/menu/food.png',
  'FOODS': '/images/menu/food.png',
  'HOT SP': '/images/menu/brownie.png',
  'SWEET': '/images/menu/food.png',
  'FARALI': '/images/menu/farali.png',
};

export const DEFAULT_MENU_IMAGE = '/images/menu/food.png';

/** The café's own menu pictures in their light version: the PNG of the same name, cropped square around the product. */
export const lightImage = (url: string) => url.replace(/^\/images\/menu\/([\w-]+)\.png$/, '/images/menu/light/$1.webp');

/**
 * Returns the image URL for a given category name.
 * Handles exact matches, case-insensitive matches, and aliases.
 */
export function getCategoryImageUrl(category?: string | null): string {
  if (!category) return DEFAULT_MENU_IMAGE;

  if (category in CATEGORY_IMAGE_MAP) {
    return CATEGORY_IMAGE_MAP[category as Exclude<MenuItemCategory, 'All'>];
  }

  const normalized = category.trim().toLowerCase();
  for (const [key, url] of Object.entries(CATEGORY_IMAGE_MAP)) {
    if (key.toLowerCase() === normalized) {
      return url;
    }
  }


  return DEFAULT_MENU_IMAGE;
}

/**
 * Returns the image URL to display for any menu item.
 * Prioritizes item.image if valid, otherwise falls back to category image.
 */
export function getMenuItemImage(item?: { image?: string; category?: string } | null): string {
  if (!item) return DEFAULT_MENU_IMAGE;
  if (item.image && typeof item.image === 'string' && item.image.trim() !== '') {
    // uploaded photos come resized and in the lightest format for the device
    return optimizedImageUrl(item.image);
  }
  return getCategoryImageUrl(item.category);
}

/**
 * Returns the image URL to display for an order item.
 * Searches menuItems by id or name, uses item.image if available,
 * or falls back to category image via name or category string.
 */
export function getOrderItemImage(
  item?: { menuItemId?: string; name?: string; image?: string; category?: string } | null,
  menuItems?: Array<{ id: string; name: string; image?: string; category?: any }>
): string {
  if (!item) return DEFAULT_MENU_IMAGE;
  if (item.image && typeof item.image === 'string' && item.image.trim() !== '') {
    // uploaded photos come resized and in the lightest format for the device
    return optimizedImageUrl(item.image);
  }
  if (menuItems && menuItems.length > 0) {
    const found = menuItems.find(
      (m) =>
        (item.menuItemId && m.id === item.menuItemId) ||
        (item.name && m.name.toLowerCase() === item.name.toLowerCase())
    );
    if (found) {
      return getMenuItemImage(found);
    }
  }
  if (item.category) {
    return getCategoryImageUrl(item.category);
  }
  // Try matching item name against known categories
  if (item.name) {
    const nameLower = item.name.toLowerCase();
    for (const cat of Object.keys(CATEGORY_IMAGE_MAP) as Array<Exclude<MenuItemCategory, 'All'>>) {
      if (nameLower.includes(cat.toLowerCase())) {
        return CATEGORY_IMAGE_MAP[cat];
      }
    }
  }
  return DEFAULT_MENU_IMAGE;
}
