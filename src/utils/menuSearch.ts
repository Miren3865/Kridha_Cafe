/**
 * Menu search that forgives how a name is typed: "1ltr", "1 ltr", "1-LTR" and "1 litre" all find
 * "1 LTR COCO", and "mango kaju" finds "KAJU MANGO M/S". The Gujarati line is searched too.
 */

/** Same spellings for the same thing, so either one finds the other. */
const SAME: [RegExp, string][] = [
  [/\b(litres?|liters?|ltrs?|lt)\b/g, 'ltr'],
  [/\bml\b/g, 'ml'],
];

/** Lower case, common spellings made one, and every space and sign removed (letters of any language stay). */
const squash = (text: string) => {
  let s = text.toLowerCase();
  // typed in Hindi: the same letters in Gujarati, 0x180 further on
  s = s.replace(/[\u0901-\u096F]/g, (c) => String.fromCharCode(c.charCodeAt(0) + 0x180));
  for (const [from, to] of SAME) s = s.replace(from, to);
  return s.replace(/[^\p{L}\p{N}]/gu, '');
};

/** The words of a name, numbers apart from letters: "GELATO10" is "gelato" and "10". */
const nameWords = (text: string) => {
  let s = text.toLowerCase();
  for (const [from, to] of SAME) s = s.replace(from, to);
  return s.match(/\p{L}+|\p{N}+/gu) ?? [];
};

/** Words of the search, each squashed. */
const words = (text: string) =>
  text
    .toLowerCase()
    .split(/\s+/)
    .map(squash)
    .filter(Boolean);

/** A test for one search text, to run on every menu item. */
export const menuMatcher = (search: string) => {
  const whole = squash(search);
  const parts = words(search);
  return (item: { name: string; description?: string; category?: string }) => {
    if (!whole) return true;
    const text = `${item.name} ${item.description ?? ''}`;
    const name = squash(text);
    if (name.includes(whole)) return true; // the whole search without spaces: "1ltr" finds "1 LTR"
    // or every word of it, in any order: "mango kaju". A short word must start a word of the name,
    // so "1 l" does not find "GELATO10" just for its "l" and "1".
    const own = nameWords(text);
    return parts.every((p) => own.some((w) => w.startsWith(p)) || (p.length >= 3 && name.includes(p)));
  };
};
