/* Runs in the page before everything else. Old JavaScript only. Does nothing in a new browser. */
(function (w, d) {
  var can = w.CSS && CSS.supports ? function (p, v) { return CSS.supports(p, v); } : function () { return false; };

  // parts that the old JavaScript files do not bring themselves
  if (!w.BigInt) w.BigInt = function (v) { return Number(v); }; // Firebase makes a few when it loads
  if (!w.ResizeObserver) {
    w.ResizeObserver = function (tell) {
      var seen = [];
      var look = function () {
        var changed = [];
        for (var i = 0; i < seen.length; i++) {
          var s = seen[i], r = s.el.getBoundingClientRect();
          if (r.width !== s.width || r.height !== s.height) { s.width = r.width; s.height = r.height; changed.push({ target: s.el, contentRect: r }); }
        }
        if (changed.length) tell(changed);
      };
      var timer;
      this.observe = function (el) { seen.push({ el: el, width: -1, height: -1 }); if (!timer) timer = setInterval(look, 500); setTimeout(look, 0); };
      this.unobserve = function (el) { seen = seen.filter(function (s) { return s.el !== el; }); };
      this.disconnect = function () { seen = []; clearInterval(timer); timer = 0; };
    };
  }
  if (!w.IntersectionObserver) {
    w.IntersectionObserver = function (tell) {
      var self = this;
      this.observe = function (el) { setTimeout(function () { tell([{ target: el, isIntersecting: true, intersectionRatio: 1, boundingClientRect: el.getBoundingClientRect() }], self); }, 0); };
      this.unobserve = this.disconnect = function () {};
    };
  }
  if (!w.AbortController) {
    w.AbortController = function () {
      var listeners = [], signal = { aborted: false, onabort: null, addEventListener: function (_, f) { listeners.push(f); }, removeEventListener: function (_, f) { listeners = listeners.filter(function (l) { return l !== f; }); } };
      this.signal = signal;
      this.abort = function () { if (signal.aborted) return; signal.aborted = true; var e = { type: 'abort', target: signal }; if (signal.onabort) signal.onabort(e); listeners.forEach(function (f) { f(e); }); };
    };
  }
  // addEventListener(…, { signal }): the animations use it to stop listening
  var reads = false;
  try { d.createElement('i').addEventListener('x', function () {}, { get signal() { reads = true; return undefined; } }); } catch (e) { reads = true; }
  if (!reads || !w.AbortSignal) {
    var T = w.EventTarget ? EventTarget.prototype : Node.prototype, add = T.addEventListener;
    T.addEventListener = function (type, f, o) {
      var signal = o && typeof o === 'object' && o.signal, target = this || w;
      if (!signal) return add.call(target, type, f, o);
      if (signal.aborted) return;
      var capture = !!o.capture;
      add.call(target, type, f, { capture: capture, passive: o.passive, once: o.once });
      signal.addEventListener('abort', function () { target.removeEventListener(type, f, capture); });
    };
  }
  var E = Element.prototype;
  var nodes = function (list) { var f = d.createDocumentFragment(); for (var i = 0; i < list.length; i++) f.appendChild(typeof list[i] === 'object' ? list[i] : d.createTextNode(String(list[i]))); return f; };
  if (!E.append) E.append = DocumentFragment.prototype.append = function () { this.appendChild(nodes(arguments)); };
  if (!E.prepend) E.prepend = function () { this.insertBefore(nodes(arguments), this.firstChild); };
  if (!E.before) E.before = function () { this.parentNode.insertBefore(nodes(arguments), this); };
  if (!E.after) E.after = function () { this.parentNode.insertBefore(nodes(arguments), this.nextSibling); };
  if (!E.replaceWith) E.replaceWith = function () { this.parentNode.replaceChild(nodes(arguments), this); };
  if (!E.replaceChildren) E.replaceChildren = function () { while (this.firstChild) this.removeChild(this.firstChild); this.appendChild(nodes(arguments)); };
  if (!E.closest) E.closest = function (s) { var el = this; while (el && el.nodeType === 1) { if (el.matches(s)) return el; el = el.parentNode; } return null; };
  if (!E.toggleAttribute) E.toggleAttribute = function (n, on) { if (on === undefined) on = !this.hasAttribute(n); if (on) this.setAttribute(n, ''); else this.removeAttribute(n); return on; };
  if (!E.animate) E.animate = function () { var a = { cancel: function () {}, finish: function () {}, onfinish: null }; setTimeout(function () { if (a.onfinish) a.onfinish(); }, 0); return a; };
  var C = w.CanvasRenderingContext2D && CanvasRenderingContext2D.prototype;
  if (C && !C.roundRect) C.roundRect = function (x, y, a, b, r) { r = Math.min(typeof r === 'number' ? r : (r && r[0]) || 0, a / 2, b / 2); this.moveTo(x + r, y); this.arcTo(x + a, y, x + a, y + b, r); this.arcTo(x + a, y + b, x, y + b, r); this.arcTo(x, y + b, x, y, r); this.arcTo(x, y, x + a, y, r); this.closePath(); };

  // the design: can this browser read the normal style file?
  var modern = w.CSSLayerBlockRule && can('translate', '1px') && can('height', '1dvh');
  if (modern && !/[?&]oldcss/.test(location.search)) return;
  var links = d.querySelectorAll('link[rel="stylesheet"]');
  links[links.length - 1].href = 'OLD_CSS';

  // what old CSS cannot say: space between flex items, a fixed shape, a style by the card's own width
  var start = function () {
    var test = d.createElement('div');
    test.style.cssText = 'display:flex;flex-direction:column;row-gap:1px;position:absolute';
    test.appendChild(d.createElement('i')); test.appendChild(d.createElement('i'));
    d.body.appendChild(test);
    var gap = test.scrollHeight === 1, ratio = can('aspect-ratio', '1');
    d.body.removeChild(test);
    if (/[?&]oldcss=all/.test(location.search)) gap = ratio = false; // to try it in a new browser
    var put = function (el, name, value) { if (el.getAttribute(name) !== value) { moved = true; if (value === null) el.removeAttribute(name); else el.setAttribute(name, value); } };
    var severalLines = function (el) {
      for (var kid = el.firstElementChild, last = -1e9; kid; kid = kid.nextElementSibling) {
        var left = kid.getBoundingClientRect().left;
        if (left <= last) return true;
        last = left;
      }
      return false;
    };
    var textAt = function (node, way) {
      for (; node && node.nodeType !== 1; node = node[way]) if (node.nodeType === 3 && /\S/.test(node.data)) return true;
      return false;
    };
    var fix = function () {
      waiting = 0;
      moved = false;
      var i, el, s, all;
      // read every size first, then write: one layout, not hundreds
      var jobs = [];
      // the class of the card decides by width even where the browser knows @container: the old file has no such rule
      all = d.querySelectorAll('[class*="@container"]');
      for (i = 0; i < all.length; i++) {
        el = all[i]; s = getComputedStyle(el);
        var width = el.clientWidth - parseFloat(s.paddingLeft) - parseFloat(s.paddingRight), steps = [];
        for (var n = 10; n <= width && n <= 1000; n += 10) steps.push(n);
        jobs.push([el, 'data-old-width', steps.join(' ') || null]);
      }
      if (!gap) {
        all = d.querySelectorAll('[class*="gap-"],.kridha-switch');
        for (i = 0; i < all.length; i++) {
          el = all[i]; s = getComputedStyle(el);
          var flex = /flex/.test(s.display), wrap = flex && s.flexWrap !== 'nowrap' && severalLines(el), column = /column/.test(s.flexDirection);
          var x = s.getPropertyValue('--old-gap-x').trim(), y = s.getPropertyValue('--old-gap-y').trim();
          if (!x || x === '0') x = null;
          if (!y || y === '0') y = null;
          jobs.push([el, 'data-old-row', flex && !wrap && !column ? x : null], [el, 'data-old-column', flex && !wrap && column ? y : null], [el, 'data-old-wrap-x', wrap ? x : null], [el, 'data-old-wrap-y', wrap ? y : null]);
          // plain text next to an icon is no element, so the rules above cannot see it: the icon keeps the distance
          for (var kid = el.firstElementChild, first = true; kid; kid = kid.nextElementSibling, first = false) {
            var rowKid = flex && !wrap && !column;
            jobs.push([kid, 'data-old-right', rowKid && textAt(kid.nextSibling, 'nextSibling') ? x : null], [kid, 'data-old-left', rowKid && first && textAt(kid.previousSibling, 'previousSibling') ? x : null]);
          }
        }
      }
      for (i = 0; i < jobs.length; i++) put(jobs[i][0], jobs[i][1], jobs[i][2]);
      if (!ratio) {
        all = d.querySelectorAll('[class*="aspect-"],.ot-window-pane');
        jobs = [];
        for (i = 0; i < all.length; i++) {
          el = all[i]; var r = parseFloat(getComputedStyle(el).getPropertyValue('--old-ratio'));
          if (r && el.offsetWidth) jobs.push([el, Math.round(el.offsetWidth / r) + 'px']);
        }
        for (i = 0; i < jobs.length; i++) if (jobs[i][0].style.height !== jobs[i][1]) { moved = true; jobs[i][0].style.height = jobs[i][1]; }
      }
      // new distances change the widths that were read: look again until it stands still
      if (moved && ++rounds < 6) waiting = requestAnimationFrame(fix);
    };
    var waiting = 0, moved = false, rounds = 0;
    var later = function () { rounds = 0; if (!waiting) waiting = requestAnimationFrame(fix); };
    new MutationObserver(later).observe(d.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
    w.addEventListener('resize', later);
    w.addEventListener('load', later);
    d.addEventListener('transitionend', later);
    d.addEventListener('animationend', later);
    later();
  };
  if (d.body) start(); else d.addEventListener('DOMContentLoaded', start);
})(window, document);
