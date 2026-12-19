/**
 * The website in English, Gujarati or Hindi, chosen on this device.
 *
 * Screens are written in English. When another language is on, every text (and placeholder,
 * tooltip, label) put on the page is looked up in the word lists and shown in that language before
 * the browser paints it. Only what is shown changes: saved data, what is typed in a box, and the
 * printed KOT and bill stay as they are. Text inside translate="no" is left alone.
 *
 * Word lists: customerWords.ts and staffWords.ts. A text missing there is shown in English.
 */
import { useSyncExternalStore } from 'react';
import { CUSTOMER_WORDS } from './customerWords';

export type Lang = 'en' | 'gu' | 'hi';
export const LANGUAGES: { id: Lang; name: string }[] = [
  { id: 'en', name: 'English' },
  { id: 'gu', name: 'ગુજરાતી' },
  { id: 'hi', name: 'हिन्दी' },
];

type Pair = [gu: string, hi: string];
const KEY = 'kridha_lang';

let lang: Lang = 'en';
const listeners = new Set<() => void>();

/* ───────── word lists ───────── */

const NUMBER = /₹?\d[\d,]*(?:\.\d+)?/g;
const EDGES = /^([^\p{L}\p{N}^~]*)(.*?)([^\p{L}\p{N}^~]*)$/su;
const clean = (s: string) => s.replace(/\u200B/g, '').replace(/\s+/g, ' ').trim();
const core = (s: string) => EDGES.exec(s)![2];

const words = new Map<string, Pair>();
/** Texts with a changing part: "Results for “~”". The longest is tried first. */
let patterns: { test: RegExp; pair: Pair; size: number }[] = [];
/** Menu items by their English name, from the live menu. */
const itemNames = new Map<string, Pair>();
let cache = new Map<string, string>();

/** One per line: English | Gujarati | Hindi. ^ is any number or amount, ~ is any other text. */
export const addWords = (list: string) => {
  for (const line of list.split('\n')) {
    const [en, gu, hi] = line.split('|');
    if (!hi) continue;
    const pair: Pair = [gu.trim(), hi.trim()];
    const key = clean(en).toLowerCase();
    if (key.includes('~')) {
      const source = key
        .split('~')
        .map((part) => part.replace(/[.*+?$()[\]{}|\\^]/g, (c) => (c === '^' ? '(₹?\\d[\\d,]*(?:\\.\\d+)?)' : `\\${c}`)))
        .join('(.+?)');
      patterns.push({ test: new RegExp(`^${source}$`, 'i'), pair, size: key.length });
      continue;
    }
    const plain = key.replace(NUMBER, '^');
    words.set(plain, pair);
    const inner = core(plain);
    if (inner && inner !== plain && !words.has(inner)) words.set(inner, [core(pair[0]), core(pair[1])]);
  }
  patterns.sort((a, b) => b.size - a.size);
  cache = new Map();
};
addWords(CUSTOMER_WORDS);

/* ───────── menu item names ───────── */

/** Gujarati and Hindi letters sit in the same order, 0x180 apart. */
export const toHindi = (gu: string) =>
  gu
    .replace(/[\u0A81-\u0AEF]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x180))
    .replace(/ळ/g, 'ल')
    .replace(/ अने /g, ' और ')
    .replace(/नंग/g, 'पीस');

/** The menu's Gujarati line leaves the kind out ("બનાના"), so two items would read the same. */
const KINDS: [RegExp, string][] = [
  [/T\/S/i, 'થિકશેક'],
  [/M\/S/i, 'મિલ્કશેક'],
  [/GELATO|GELETTO/i, 'જેલેટો'],
  [/SOFTY$/i, 'સોફ્ટી'],
  [/MOJITO/i, 'મોજીટો'],
  [/ICE TEA/i, 'આઇસ ટી'],
  [/COFFEE?$/i, 'કોફી'],
];

/** Takes item names from the live menu: its Gujarati description is the item's name. */
export const registerMenu = (menu: { name: string; description?: string }[]) => {
  let changed = false;
  for (const { name, description } of menu) {
    const key = clean(name).toLowerCase();
    let gu = /[\u0A80-\u0AFF]/.test(description ?? '') ? clean(description!) : '';
    const kind = KINDS.find(([match]) => match.test(name))?.[1];
    if (gu && kind && !gu.includes(kind) && !/શેક/.test(gu)) gu = gu.replace(/\s*(\(.*\))?$/, (_, end) => ` ${kind}${end ? ` ${end}` : ''}`);
    if ((itemNames.get(key)?.[0] ?? '') === gu) continue;
    changed = true;
    if (gu) itemNames.set(key, [gu, toHindi(gu)]);
    else itemNames.delete(key);
  }
  if (!changed) return;
  cache = new Map();
  if (lang !== 'en') translatePage();
};

/** True when this item is being shown under a Gujarati or Hindi name. */
export const hasLocalName = (name: string) => lang !== 'en' && itemNames.has(clean(name).toLowerCase());

/* ───────── looking a text up ───────── */

const MONTHS: Record<string, Pair> = {
  jan: ['જાન્યુ', 'जन'], feb: ['ફેબ્રુ', 'फर'], mar: ['માર્ચ', 'मार्च'], apr: ['એપ્રિલ', 'अप्रैल'],
  may: ['મે', 'मई'], jun: ['જૂન', 'जून'], jul: ['જુલાઈ', 'जुल'], aug: ['ઑગ', 'अग'],
  sep: ['સપ્ટે', 'सित'], sept: ['સપ્ટે', 'सित'], oct: ['ઑક્ટો', 'अक्टू'], nov: ['નવે', 'नव'], dec: ['ડિસે', 'दिस'],
  january: ['જાન્યુઆરી', 'जनवरी'], february: ['ફેબ્રુઆરી', 'फरवरी'], march: ['માર્ચ', 'मार्च'], april: ['એપ્રિલ', 'अप्रैल'],
  june: ['જૂન', 'जून'], july: ['જુલાઈ', 'जुलाई'], august: ['ઑગસ્ટ', 'अगस्त'], september: ['સપ્ટેમ્બર', 'सितंबर'],
  october: ['ઑક્ટોબર', 'अक्टूबर'], november: ['નવેમ્બર', 'नवंबर'], december: ['ડિસેમ્બર', 'दिसंबर'],
  mon: ['સોમ', 'सोम'], tue: ['મંગળ', 'मंगल'], wed: ['બુધ', 'बुध'], thu: ['ગુરુ', 'गुरु'], fri: ['શુક્ર', 'शुक्र'], sat: ['શનિ', 'शनि'], sun: ['રવિ', 'रवि'],
  monday: ['સોમવાર', 'सोमवार'], tuesday: ['મંગળવાર', 'मंगलवार'], wednesday: ['બુધવાર', 'बुधवार'], thursday: ['ગુરુવાર', 'गुरुवार'],
  friday: ['શુક્રવાર', 'शुक्रवार'], saturday: ['શનિવાર', 'शनिवार'], sunday: ['રવિવાર', 'रविवार'],
  am: ['AM', 'AM'], pm: ['PM', 'PM'],
};

const fill = (text: string, mark: string, values: string[]) => {
  let i = 0;
  return text.split(mark).reduce((out, part) => out + (values[i++] ?? '') + part);
};

const find = (text: string, at: 0 | 1, depth = 0): string | null => {
  const key = text.toLowerCase();
  const item = itemNames.get(key);
  if (item) return item[at];

  const numbers = text.match(NUMBER) ?? [];
  const plain = key.replace(NUMBER, '^');
  const word = words.get(plain);
  if (word) return fill(word[at], '^', numbers);

  for (const { test, pair } of patterns) {
    const got = test.exec(text);
    // the parts come in the order they are read in the English text
    if (got) {
      let i = 1;
      return pair[at].replace(/[~^]/g, () => look(got[i++] ?? '', at, depth + 1));
    }
  }

  // a date or time
  const letters = text.match(/[A-Za-z]+/g) ?? [];
  if (numbers.length && letters.every((w) => MONTHS[w.toLowerCase()])) return text.replace(/[A-Za-z]+/g, (w) => MONTHS[w.toLowerCase()][at]);

  // the same words with other signs around them: "Items (", "· Token"
  const [, before, inner, after] = EDGES.exec(plain)!;
  const bare = inner !== plain && words.get(inner);
  if (bare) return before + fill(bare[at], '^', numbers) + after;

  // a list: "Token 4 · Paid", "ANJIR T/S, DAHI"
  if (depth < 3 && /\s[·•|—]\s|, /.test(text)) {
    const parts = text.split(/(\s[·•|—]\s|, )/);
    const out = parts.map((p, i) => (i % 2 ? p : look(p, at, depth + 1))).join('');
    if (out !== text) return out;
  }
  return null;
};

const look = (text: string, at: 0 | 1, depth = 0): string => {
  const inner = clean(text);
  if (!/[A-Za-z]/.test(inner)) return text;
  const found = find(inner, at, depth);
  return found === null ? text : `${/^\s*/.exec(text)![0]}${found}${/\s*$/.exec(text)![0]}`;
};

/** A text in the chosen language. Only needed for text drawn on a canvas; the page does it by itself. */
export const t = (text: string): string => {
  if (lang === 'en' || !/[A-Za-z]/.test(text)) return text;
  let out = cache.get(text);
  if (out === undefined) {
    out = look(text, lang === 'gu' ? 0 : 1);
    if (cache.size > 5000) cache = new Map(); // clocks and totals keep bringing new texts
    cache.set(text, out);
  }
  return out;
};

/* ───────── the page ───────── */

const ATTRS = ['placeholder', 'title', 'aria-label'];
const SKIP = 'script, style, textarea, [translate="no"], [contenteditable="true"]';

/** What the app wrote, and what is shown in its place. */
type Shown = { from: string; to: string };
const texts = new WeakMap<Node, Shown>();
const attrs = new WeakMap<Element, Record<string, Shown>>();

const next = (now: string, was: Shown | undefined): Shown => {
  const from = was && was.to === now ? was.from : now;
  return { from, to: t(from) };
};

const doText = (node: Text) => {
  const now = node.data;
  const was = texts.get(node);
  if (!was && !/[A-Za-z]/.test(now)) return;
  const shown = next(now, was);
  if (shown.to !== now) {
    // an option without a value is worth its text: keep the English one for the app
    const option = node.parentElement;
    if (option instanceof HTMLOptionElement && !option.hasAttribute('value')) option.setAttribute('value', option.text);
    texts.set(node, shown);
    node.data = shown.to;
  } else if (was) texts.set(node, shown);
};

const doAttr = (el: Element, name: string) => {
  const now = el.getAttribute(name);
  if (!now) return;
  const saved = attrs.get(el);
  const shown = next(now, saved?.[name]);
  if (shown.to !== now || saved?.[name]) attrs.set(el, { ...saved, [name]: shown });
  if (shown.to !== now) el.setAttribute(name, shown.to);
};

const doTree = (root: Node) => {
  const parent = root instanceof Element ? root : root.parentElement;
  if (!parent || parent.closest(SKIP)) return;
  if (root instanceof Text) return doText(root);
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT, (n) =>
    n instanceof Element && n.matches(SKIP) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT
  );
  for (let n: Node | null = root; n; n = walker.nextNode()) {
    if (n instanceof Text) doText(n);
    else if (n instanceof Element) for (const name of ATTRS) if (n.hasAttribute(name)) doAttr(n, name);
  }
};

const observer = new MutationObserver((changes) => {
  for (const change of changes) {
    if (change.type === 'childList') change.addedNodes.forEach(doTree);
    else if (change.type === 'characterData') doTree(change.target);
    else if (!(change.target as Element).closest('[translate="no"]')) doAttr(change.target as Element, change.attributeName!);
  }
});

const translatePage = () => doTree(document.body);

const apply = () => {
  document.documentElement.lang = lang;
  observer.disconnect();
  translatePage(); // in English: puts the app's own words back
  if (lang !== 'en')
    observer.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS });
};

export const getLang = () => lang;

export const setLang = (to: Lang) => {
  if (to === lang) return;
  lang = to;
  cache = new Map();
  try {
    localStorage.setItem(KEY, to);
  } catch {
    // storage blocked: the language holds until the page is closed
  }
  apply();
  listeners.forEach((tell) => tell());
};

/** Before the app is drawn: the language chosen on this device last time. */
export const startLanguage = () => {
  try {
    const saved = localStorage.getItem(KEY);
    if (saved === 'gu' || saved === 'hi') lang = saved;
  } catch {
    // storage blocked: English
  }
  if (lang !== 'en') apply();
};

const subscribe = (tell: () => void) => {
  listeners.add(tell);
  return () => listeners.delete(tell);
};
export const useLang = (): Lang => useSyncExternalStore(subscribe, getLang);
