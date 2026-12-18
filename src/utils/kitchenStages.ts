import { Order, OrderItem } from '../types';

/** The kitchen stages, in order. Every item of an order is in one of them. */
export const KITCHEN_STAGES = ['new', 'preparing', 'ready', 'served', 'completed'] as const;
export type KitchenStage = typeof KITCHEN_STAGES[number];

export const stageRank = (s: KitchenStage) => KITCHEN_STAGES.indexOf(s);

/**
 * The stage an item is in. The waiter screens mark items prepared and served too, so those
 * marks count as well; items saved before stages existed follow their order's status.
 */
export function itemStage(item: OrderItem, order: Order): KitchenStage {
  if (order.status === 'completed') return 'completed';
  if (item.kitchenStage === 'completed') return 'completed';
  if (item.served) return 'served';
  if ((item.prepared || 0) >= item.quantity) return 'ready';
  if (item.kitchenStage === 'new' || item.kitchenStage === 'preparing') return item.kitchenStage;
  if (item.kitchenStage) return 'new'; // its marks were taken away on a waiter screen
  // Saved before stages existed: an item added later to a staged order is new
  if (order.items.some((i) => i.kitchenStage)) return 'new';
  return order.status === 'preparing' ? 'preparing' : 'new';
}

/** The item with its stage and the matching waiter marks (prepared / served). */
export function withStage(item: OrderItem, stage: KitchenStage): OrderItem {
  const done = stage === 'served' || stage === 'completed';
  const cooked = stage === 'ready' || done;
  return {
    ...item,
    kitchenStage: stage,
    prepared: cooked ? item.quantity : 0,
    served: done,
    servedCount: done ? item.quantity : 0,
  };
}

/** The order's status from its items: the earliest stage any item is still in. */
export function orderStatusFromItems(items: OrderItem[], order: Order): Order['status'] {
  const ranks = items.map((i) => Math.min(stageRank(itemStage(i, { ...order, items })), stageRank('served')));
  return KITCHEN_STAGES[Math.min(...ranks)] as Order['status'];
}
