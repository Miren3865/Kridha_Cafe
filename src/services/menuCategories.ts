/**
 * publicSettings/menuCategories: the categories an admin added to the built-in ones.
 * Only the menu editor needs this list: the waiter and customer menus show every category that has items.
 */
import { arrayUnion, doc, onSnapshot, setDoc } from 'firebase/firestore';
import { db } from '../firebase';
import { PUBLIC_SETTINGS } from './customerOrders';

const ref = doc(db, PUBLIC_SETTINGS, 'menuCategories');

export const watchAddedCategories = (tell: (names: string[]) => void) =>
  onSnapshot(
    ref,
    (snap) => {
      const names = snap.data()?.names;
      tell(Array.isArray(names) ? names : []);
    },
    (err) => console.error(err)
  );

export const saveCategory = (name: string) => setDoc(ref, { names: arrayUnion(name) }, { merge: true });
