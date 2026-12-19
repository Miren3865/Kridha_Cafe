/**
 * publicSettings/menuCategories: the categories an admin added to the built-in ones (names),
 * and the empty ones they deleted (removed).
 * Only the menu editor needs this list: the waiter and customer menus show every category that has items.
 */
import { arrayRemove, arrayUnion, doc, onSnapshot, setDoc } from 'firebase/firestore';
import { db } from '../firebase';
import { PUBLIC_SETTINGS } from './customerOrders';

const ref = doc(db, PUBLIC_SETTINGS, 'menuCategories');

export interface CategoryChanges {
  names: string[];
  removed: string[];
}
const list = (value: unknown): string[] => (Array.isArray(value) ? value : []);

export const watchCategories = (tell: (changes: CategoryChanges) => void) =>
  onSnapshot(
    ref,
    (snap) => tell({ names: list(snap.data()?.names), removed: list(snap.data()?.removed) }),
    (err) => console.error(err)
  );

export const saveCategory = (name: string) => setDoc(ref, { names: arrayUnion(name), removed: arrayRemove(name) }, { merge: true });

/** Only for a category without items: one with items is always shown. */
export const deleteCategory = (name: string) => setDoc(ref, { names: arrayRemove(name), removed: arrayUnion(name) }, { merge: true });
