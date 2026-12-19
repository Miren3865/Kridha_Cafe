import React from 'react';
import { BellRing, CheckCircle2, Flame, Inbox } from 'lucide-react';
import { Order, OrderItem } from '../types';
import { KitchenStage, itemStage } from './kitchenStages';

/** The kitchen's work ends when an item is served, so an item a waiter marked served is under Complete. */
export type BoardStage = Exclude<KitchenStage, 'served'>;
export const boardStage = (item: OrderItem, order: Order): BoardStage => {
  const stage = itemStage(item, order);
  return stage === 'served' ? 'completed' : stage;
};

/** A customer (TV and phone) sees one place per order: it moves on when all its items have. */
export const orderStage = (order: Order): BoardStage => {
  const stages = order.items.map((item) => boardStage(item, order));
  if (order.status === 'completed' || stages.every((s) => s === 'completed')) return 'completed';
  if (stages.every((s) => s === 'ready' || s === 'completed')) return 'ready';
  return stages.every((s) => s === 'new') ? 'new' : 'preparing';
};

export type Stage = {
  id: BoardStage;
  title: string;
  /** The stage's own Gujarati name, where the word list's (used on other screens too) is not wanted. */
  titleGu?: string;
  icon: React.ReactNode;
  /** The stage colour: the column's heading band and the card's side line. */
  color: string;
  /** The column behind the cards: a light tone of the colour, so it stands out across a room. */
  tint: string;
  /** The card button that moves all its items on. */
  next?: string;
};

/** The same four stages on the kitchen screen, the TV and the customer's phone. */
export const STAGES: Stage[] = [
  { id: 'new', title: 'Order received', titleGu: 'તમારો ઓર્ડર અમને મળી ગયો છે', icon: <Inbox className="h-6 w-6" />, color: '#38bdf8', tint: '#d3ecfa', next: 'Start preparing' },
  { id: 'preparing', title: 'Preparing', titleGu: 'આપનો ઓર્ડર તૈયાર થઈ રહ્યો છે', icon: <Flame className="h-6 w-6" />, color: '#fb923c', tint: '#fde2cb', next: 'Ready to serve' },
  { id: 'ready', title: 'Ready to serve', titleGu: 'આપનો ઓર્ડર પીરસવા માટે તૈયાર છે', icon: <BellRing className="h-6 w-6" />, color: '#facc15', tint: '#fcf0bd', next: 'Complete' },
  { id: 'completed', title: 'Complete', icon: <CheckCircle2 className="h-6 w-6" />, color: '#34d399', tint: '#cff1e0' },
];
