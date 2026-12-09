import { MenuItemCategory } from '../types';

export const CATEGORY_IMAGE_MAP: Record<Exclude<MenuItemCategory, 'All'>, string> = {
  'Combo Offer': '/images/menu/combo-offer.png',
  'FARAL': '/images/menu/farali.png',
  'American Thick Shake': '/images/menu/dryfruit-thickshake.png',
  'Cold Coffee': '/images/menu/coffee.png',
  'Mojito': '/images/menu/mojito.png',
  'Ice Tea': '/images/menu/tea.png',
  'Salad': '/images/menu/food.png',
  'Food': '/images/menu/food.png',
  'Hot Specials': '/images/menu/brownie.png',
  'Classic Shake': '/images/menu/classic-shake.png',
  'Cold Coco': '/images/menu/cold-coco.png',
  'Milkshake': '/images/menu/fruit-milkshake.png',
  'Softy': '/images/menu/softy.png',
  'Gelato': '/images/menu/gelato.png',
  'Fresh Juice': '/images/menu/fresh-juice.png',
};

export const DEFAULT_MENU_IMAGE = '/images/menu/food.png';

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
    return item.image;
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
    return item.image;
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
