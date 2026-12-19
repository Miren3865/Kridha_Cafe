/**
 * Makes the website work on old browsers: TVs, old Android boxes and phones, old PCs.
 *
 * The site is built for new browsers. Old ones skip every style inside "@layer" (all of Tailwind),
 * so they showed a page without any design. This adds, next to the normal files:
 *  - a second style file with the same design in old CSS (toOldCss),
 *  - a small script in the page that gives that file to old browsers only (oldBrowser.js),
 *  - old JavaScript for them (@vitejs/plugin-legacy, see vite.config.ts).
 * New browsers load exactly what they loaded before.
 */
import { readFileSync } from 'node:fs';
import { Buffer } from 'node:buffer';
import postcss, { AtRule, Container, Declaration, Root, Rule } from 'postcss';
import { transform, browserslistToTargets } from 'lightningcss';
import type { Plugin } from 'vite';

/** Custom properties need about these versions; nothing older can show the design. */
export const OLD_BROWSERS = ['chrome >= 49', 'safari >= 10', 'ios_saf >= 10', 'firefox >= 52', 'edge >= 15', 'samsung >= 5', 'opera >= 36'];
const TARGETS = { chrome: 49 << 16, safari: 10 << 16, ios_saf: 10 << 16, firefox: 52 << 16, edge: 15 << 16, samsung: 5 << 16 } satisfies ReturnType<typeof browserslistToTargets>;

/* ───────── selectors ───────── */

/** Where the bracket opened at `open` closes. */
const closing = (s: string, open: number) => {
  let depth = 0;
  for (let i = open; i < s.length; i++) {
    if (s[i] === '\\') i++;
    else if (s[i] === '(' || s[i] === '[') depth++;
    else if (s[i] === ')' || s[i] === ']') if (--depth === 0) return i;
  }
  throw new Error(`Unclosed bracket in ${s}`);
};

const splitTop = (s: string) => {
  const out: string[] = [];
  let depth = 0;
  let from = 0;
  for (let i = 0; i < s.length; i++) {
    if (s[i] === '\\') i++;
    else if (s[i] === '(' || s[i] === '[') depth++;
    else if (s[i] === ')' || s[i] === ']') depth--;
    else if (s[i] === ',' && !depth) {
      out.push(s.slice(from, i).trim());
      from = i + 1;
    }
  }
  return [...out, s.slice(from).trim()];
};

/** Writes :is(…) and :where(…) out in full. */
const expand = (selector: string): string[] => {
  const at = /(?<!\\):(is|where)\(/.exec(selector);
  if (!at) return [selector];
  const open = at.index + at[0].length - 1;
  const close = closing(selector, open);
  const before = selector.slice(0, at.index);
  const after = selector.slice(close + 1);
  return splitTop(selector.slice(open + 1, close)).flatMap((arg) => {
    // ".x:is(.group:hover *)" is ".group:hover .x"
    const parent = /^(.*[\s>~+])\*$/s.exec(arg);
    return expand(parent ? parent[1] + before + after : before + arg + after);
  });
};

/** One selector an old browser does not know makes it drop the whole rule, so those get a rule of their own. */
const RISKY = /:host|::|:-moz|:-webkit|:focus-visible|:focus-within|:has\(|:not\([^)]*[,\s>]/;

/* ───────── values ───────── */

const TRANSFORM =
  'translate(var(--tw-translate-x),var(--tw-translate-y)) rotate(var(--old-rotate)) var(--tw-skew-x) var(--tw-skew-y) scale(var(--tw-scale-x),var(--tw-scale-y))';
const NO_PERCENT = (v: string) => v.replace(/(-?[\d.]+)%/g, (_, n) => String(Number(n) / 100));

/** min()/max() → the plain size among its values. */
const plainSize = (value: string) =>
  value.replace(/\b(min|max)\(((?:[^()]|\([^()]*\))*)\)/g, (_, __, args: string) => {
    const parts = splitTop(args);
    return parts.find((p) => /^[\d.]+(px|rem|em)$/.test(p)) ?? parts[0];
  });

const LOGICAL: Record<string, string[]> = {
  'inline-start': ['left'],
  'inline-end': ['right'],
  'block-start': ['top'],
  'block-end': ['bottom'],
  inline: ['left', 'right'],
  block: ['top', 'bottom'],
};

const fixDeclaration = (d: Declaration): void => {
  const set = (prop: string, value: string) => d.cloneBefore({ prop, value });

  // padding-inline, margin-block-start, inset-inline, border-inline-width …
  const logical = /^(padding|margin|inset|border)-(inline-start|inline-end|block-start|block-end|inline|block)(-[a-z]+)?$/.exec(d.prop);
  if (logical) {
    const [, kind, side, rest = ''] = logical;
    const values = d.value.match(/(?:[^\s(]|\((?:[^()]|\((?:[^()]|\([^()]*\))*\))*\))+/g) ?? [d.value];
    LOGICAL[side].forEach((edge, i) => set(kind === 'inset' ? edge : `${kind}-${edge}${rest}`, kind === 'border' && !rest ? d.value : values[i] ?? values[0]));
    d.remove();
    return;
  }
  if (d.prop === 'inset') {
    const v = d.value.split(/\s+(?![^(]*\))/);
    [v[0], v[1] ?? v[0], v[2] ?? v[0], v[3] ?? v[1] ?? v[0]].forEach((value, i) => set(['top', 'right', 'bottom', 'left'][i], value));
    d.remove();
    return;
  }

  // translate, rotate and scale as properties of their own → one transform
  if (d.prop === 'translate' || d.prop === 'scale' || d.prop === 'rotate') {
    if (d.value === 'none') set('transform', 'none');
    else {
      if (d.prop === 'rotate') set('--old-rotate', d.value);
      else if (!d.value.includes('--tw-')) {
        const [x, y = d.prop === 'scale' ? x : '0px'] = d.value.split(/\s+(?![^(]*\))/);
        set(`--tw-${d.prop}-x`, NO_PERCENT(d.prop === 'scale' ? x : '') || x);
        set(`--tw-${d.prop}-y`, NO_PERCENT(d.prop === 'scale' ? y : '') || y);
      }
      set('transform', TRANSFORM);
    }
    d.remove();
    return;
  }
  if (/^--tw-scale-/.test(d.prop)) d.value = NO_PERCENT(d.value);
  if (d.prop === 'transform' && d.value.includes('var(--tw-rotate-x')) d.value = TRANSFORM;

  // space between flex items: the script in the page adds it where the browser cannot
  if (/^(row-|column-)?gap$/.test(d.prop)) {
    const [row, column = row] = d.value.split(/\s+(?![^(]*\))/);
    if (d.prop !== 'column-gap') set('--old-gap-y', size(row));
    if (d.prop !== 'row-gap') set('--old-gap-x', size(d.prop === 'column-gap' ? d.value : column));
    set(`grid-${d.prop}`, d.value);
  }
  if (d.prop === 'aspect-ratio') {
    const [w, h = '1'] = d.value.split('/');
    set('--old-ratio', String(Number(w) / Number(h)));
  }

  if (/\d[dsl]v[hw]\b/.test(d.value)) set(d.prop, d.value.replace(/(\d)[dsl](v[hw])\b/g, '$1$2'));
  if (/\b(min|max)\(/.test(d.value) && !d.prop.startsWith('--')) set(d.prop, plainSize(d.value));
  if (d.prop === '--tw-gradient-position') d.value = d.value.replace(/\s+in okl(ab|ch)/, '');
  if (d.value.includes('3.40282e38px')) d.value = d.value.replace(/3\.40282e38px/g, '9999px');
  if (d.prop === 'overflow' && d.value === 'clip') set('overflow', 'hidden');
};

/** A gap in px: "calc(var(--spacing) * 2)" is 8. Tailwind's spacing is .25rem. */
const size = (value: string) => {
  if (value.trim() === 'var(--spacing)') return '4';
  const times = /^calc\(var\(--spacing\)\s*\*\s*([\d.]+)\)$/.exec(value.trim());
  if (times) return String(Number(times[1]) * 4);
  const plain = /^([\d.]+)(rem|px)?$/.exec(value.trim());
  if (!plain) throw new Error(`Old browsers: cannot read the gap "${value}"`);
  return String(Number(plain[1]) * (plain[2] === 'rem' ? 16 : 1));
};

/* ───────── the whole file ───────── */

const unwrap = (rule: AtRule) => (rule.nodes?.length ? rule.replaceWith(rule.nodes) : rule.remove());

export const toOldCss = (css: string): string => {
  const root: Root = postcss.parse(css);

  // Layers in their order, then everything outside them: the same order of strength as in new browsers.
  const layers = new Map<string, Container[]>();
  root.each((node) => {
    if (node.type !== 'atrule' || node.name !== 'layer') return;
    for (const name of node.params.split(',').map((n) => n.trim())) if (!layers.has(name)) layers.set(name, []);
    if (node.nodes) layers.get(node.params.trim())!.push(node);
    else node.remove();
  });
  const gaps = postcss.rule({ selector: '#old-gaps' });
  const ordered = [...layers].flatMap(([name, parts]) => {
    const nodes = parts.flatMap((p) => p.nodes ?? []);
    parts.forEach((p) => p.remove());
    return name === 'utilities' ? [gaps, ...nodes] : nodes;
  });
  root.prepend(...(ordered as never[]));

  root.walkAtRules('property', (r) => void r.remove());
  root.walkAtRules('supports', (r) => void (/color-mix/.test(r.params) ? r.remove() : unwrap(r)));
  // a card's own width: the script in the page writes it on the card
  root.walkAtRules('container', (r) => {
    const width = /min-width:\s*(\d+)px/.exec(r.params)?.[1];
    if (!width) throw new Error(`Old browsers: cannot read @container ${r.params}`);
    r.walkRules((rule) => void (rule.selectors = rule.selectors.map((s) => `[data-old-width~="${width}"] ${s}`)));
    unwrap(r);
  });

  root.walkDecls(fixDeclaration);

  root.walkRules((rule: Rule) => {
    if (rule.parent?.type === 'atrule' && /keyframes$/.test((rule.parent as AtRule).name)) return;
    const all = splitTop(rule.selector).flatMap(expand);
    const risky = all.filter((s) => RISKY.test(s));
    if (risky.length === 0 || all.length === 1) rule.selectors = all;
    else {
      const safe = all.filter((s) => !RISKY.test(s));
      risky.forEach((selector) => rule.cloneBefore({ selector }));
      if (safe.length) rule.selectors = safe;
      else rule.remove();
    }
  });

  // start values that new browsers take from @property
  root.prepend(postcss.parse('*,:before,:after{--old-rotate:0deg}').nodes);
  root.walkRules((rule) => {
    if (!/^\*/.test(rule.selector)) return;
    rule.walkDecls(/^--tw-(translate|skew|scale)-[xy]$/, (d) => {
      d.value = d.prop.includes('skew') ? `${d.prop.endsWith('x') ? 'skewX' : 'skewY'}(0deg)` : d.prop.includes('scale') ? '1' : '0px';
    });
  });

  // the spaces the script asks for, weaker than every utility so that "ml-auto" still wins
  const steps = new Set<string>();
  root.walkDecls(/^--old-gap-/, (d) => void steps.add(d.value));
  const rules = ['[class*="gap-"]{--old-gap-x:0;--old-gap-y:0}'];
  for (const n of steps) {
    if (n === '0') continue;
    rules.push(
      `[data-old-row="${n}"]>*+*{margin-left:${n}px}`,
      `[data-old-column="${n}"]>*+*{margin-top:${n}px}`,
      `[data-old-right="${n}"]{margin-right:${n}px}`,
      `[data-old-left="${n}"]{margin-left:${n}px}`,
      `[data-old-wrap-x="${n}"]>*{margin-right:${n}px}`,
      `[data-old-wrap-y="${n}"]>*{margin-bottom:${n}px}`
    );
  }
  gaps.replaceWith(postcss.parse(rules.join('')).nodes);

  // colours, prefixes and media queries in their old spelling
  return transform({ filename: 'old.css', code: Buffer.from(root.toString()), targets: TARGETS, minify: true }).code.toString();
};

/* ───────── in the build ───────── */

/** A browser that cannot read this line skips the new JavaScript and gets the old one. */
const NEW_ONLY = '(class{static{}});';
const DETECT = 'import.meta.url;import("_")';

/** "5n" stops a browser older than Chrome 67 from reading the whole file: written as BigInt("5") instead. */
const bigIntsOut = (code: string, ast: unknown) => {
  const found: { start: number; end: number; bigint: string }[] = [];
  const walk = (node: any) => {
    if (!node || typeof node !== 'object') return;
    if (node.type === 'Literal' && typeof node.bigint === 'string') found.push(node);
    for (const key in node) if (key !== 'value' || node.type !== 'Literal') walk(node[key]);
  };
  walk(ast);
  return found.sort((a, b) => b.start - a.start).reduce((out, n) => `${out.slice(0, n.start)}BigInt("${n.bigint}")${out.slice(n.end)}`, code);
};

export const oldBrowserCss = (): Plugin => ({
  name: 'kridha-old-browsers',
  apply: 'build',
  enforce: 'post',
  transformIndexHtml: {
    order: 'post',
    handler: (html, { bundle, chunk }) => {
      if (!bundle || !chunk || chunk.fileName.includes('-legacy')) return html; // the old files are built in a run of their own
      const styles = Object.keys(bundle).filter((f) => f.endsWith('.css'));
      if (styles.length !== 1) throw new Error(`Old browsers: expected one style file, got ${styles.join(', ')}`);
      const link = new RegExp(`\\s*<link rel="stylesheet"[^>]*href="(/${styles[0].replace(/\./g, '\\.')})"[^>]*>`);
      const href = link.exec(html)?.[1];
      if (!href || !html.includes(DETECT)) throw new Error('Old browsers: the page is not built as expected');
      const script = readFileSync(new URL('./oldBrowser.js', import.meta.url), 'utf8').replace('OLD_CSS', href.replace(/\.css$/, '.old.css'));
      return html
        .replace(link, (tag) => `${tag}\n  <script>${script}</script>`)
        .replace(DETECT, NEW_ONLY + DETECT);
    },
  },
  generateBundle: {
    order: 'post',
    handler(options, bundle) {
      for (const file of Object.values(bundle)) {
        if (file.type === 'asset' && file.fileName.endsWith('.css') && !file.fileName.endsWith('.old.css'))
          this.emitFile({ type: 'asset', fileName: file.fileName.replace(/\.css$/, '.old.css'), source: toOldCss(String(file.source)) });
        if (file.type === 'chunk' && options.format !== 'es' && /\d+n\b/.test(file.code)) file.code = bigIntsOut(file.code, this.parse(file.code));
        if (file.type === 'chunk' && file.isEntry && options.format === 'es') file.code = NEW_ONLY + file.code;
      }
    },
  },
});
