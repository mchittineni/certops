/**
 * The smallest DOM surface src/app.js actually touches, so the whole app can be
 * driven headlessly in Node. Not a browser — just enough to render views and
 * dispatch data-action clicks and keydowns.
 */
export function installDomShim() {
  const listeners = { app: {}, document: {}, window: {} };

  /**
   * The app carries focus and the caret across every re-render, so elements that
   * have a data-role or data-action are parsed out of the rendered HTML on demand.
   */
  const unescape = s => s.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
  const camel = s => s.replace(/-(\w)/g, (_, c) => c.toUpperCase());

  function parseElements(html) {
    return [...html.matchAll(/<([a-z][a-z0-9]*)((?:\s+[a-z-]+(?:="[^"]*")?)*)\s*\/?>/gi)].map(([, tag, attrText]) => {
      const attrs = {};
      for (const [, name, value] of attrText.matchAll(/([a-z-]+)(?:="([^"]*)")?/gi)) attrs[name] = unescape(value ?? '');
      const dataset = {};
      for (const name of Object.keys(attrs)) if (name.startsWith('data-')) dataset[camel(name.slice(5))] = attrs[name];
      const text = tag.toLowerCase() === 'input' && ['text', 'search'].includes(attrs.type || 'text');
      return {
        tagName: tag.toUpperCase(),
        attrs,
        dataset,
        type: attrs.type,
        value: attrs.value ?? '',
        disabled: 'disabled' in attrs,
        selectionStart: text ? (attrs.value ?? '').length : null,
        selectionEnd: text ? (attrs.value ?? '').length : null,
        matches(selector) { return matchesSelector(this, selector); },
        closest(selector) { return this.matches(selector) ? this : null; },
        focus() { if (!this.disabled) document.activeElement = this; },
        setSelectionRange(start, end) { this.selectionStart = start; this.selectionEnd = end; }
      };
    });
  }

  /** Just the selector forms the app uses: tag, [attr], [attr="value"], and lists of them. */
  function matchesSelector(el, selector) {
    return selector.split(',').map(s => s.trim()).some(s => {
      const [, tag, rest] = /^([a-z0-9]*)(.*)$/i.exec(s);
      if (tag && tag.toUpperCase() !== el.tagName) return false;
      return [...rest.matchAll(/\[([a-z-]+)(?:="([^"]*)")?\]/g)]
        .every(([, name, value]) => name in el.attrs && (value === undefined || el.attrs[name] === value));
    });
  }

  let markup = '';
  let elements = null;
  const appEl = {
    get innerHTML() { return markup; },
    // Replacing the markup destroys the focused element, as it does in a browser.
    set innerHTML(html) {
      if (appEl.contains(document.activeElement)) document.activeElement = document.body;
      markup = html;
      elements = null;
    },
    addEventListener(type, fn) { (listeners.app[type] ||= []).push(fn); },
    contains: el => Boolean(elements && elements.includes(el)),
    querySelectorAll(selector) {
      elements ||= parseElements(markup);
      return elements.filter(el => el.matches(selector));
    },
    querySelector(selector) { return this.querySelectorAll(selector)[0] || null; }
  };

  const store = {};
  globalThis.localStorage = {
    getItem: k => (k in store ? store[k] : null),
    setItem: (k, v) => { store[k] = String(v); },
    removeItem: k => { delete store[k]; },
    clear: () => { for (const k of Object.keys(store)) delete store[k]; }
  };

  // The quiz timer writes the clock into this element every tick and marks it
  // urgent in the last minute, so it has to exist for that code to be reachable.
  const timerBox = {
    textContent: '',
    parentElement: { classes: new Set(), classList: { add(c) { timerBox.parentElement.classes.add(c); } } }
  };

  const announcer = { textContent: '' };
  const body = { matches: () => false };
  globalThis.document = {
    body,
    activeElement: body,
    documentElement: { attrs: {}, setAttribute(k, v) { this.attrs[k] = v; } },
    getElementById: id => ({ app: appEl, announcer })[id] || null,
    querySelector: selector =>
      (String(selector).includes('.timer-box') && appEl.innerHTML.includes('timer-box') ? timerBox : null),
    addEventListener(type, fn) { (listeners.document[type] ||= []).push(fn); }
  };

  globalThis.window = {
    scrollY: 0,
    scrollTo() {},
    addEventListener(type, fn) { (listeners.window[type] ||= []).push(fn); }
  };

  globalThis.confirm = () => true;
  globalThis.alert = () => {};

  // Intervals are captured rather than scheduled: a test that needs to watch a
  // 20-minute exam clock run out cannot wait for wall-clock seconds, and a real
  // interval firing mid-assertion is exactly how a suite turns flaky.
  const intervals = new Map();
  let nextTimerId = 1;
  globalThis.setInterval = fn => { const id = nextTimerId++; intervals.set(id, fn); return id; };
  globalThis.clearInterval = id => { intervals.delete(id); };

  return {
    appEl,
    html: () => appEl.innerHTML,
    /** Fire a data-action click as the delegated handler would receive it. */
    click(action, dataset = {}) {
      const el = { dataset: { action, ...dataset }, tagName: 'BUTTON', disabled: false, closest: () => el };
      for (const fn of listeners.app.click || []) fn({ target: el, preventDefault() {} });
    },
    /**
     * The key lands on the focused element, or on a bare element of tag `on`; `modifiers` holds metaKey, ctrlKey or
     * altKey. Returns whether the app prevented the browser's default action.
     */
    key(k, code = '', { on = 'body', ...modifiers } = {}) {
      let prevented = false;
      const focused = document.activeElement;
      const target = on === 'body' && focused !== body ? focused : { matches: selector => selector.split(',').some(s => s.trim() === on) };
      for (const fn of listeners.document.keydown || []) {
        fn({ key: k, code, metaKey: false, ctrlKey: false, altKey: false, ...modifiers, preventDefault() { prevented = true; }, target });
      }
      return prevented;
    },
    /** A keypress that landed inside a text field — the app must ignore it. */
    keyInInput(k) {
      for (const fn of listeners.document.keydown || []) {
        fn({ key: k, code: '', preventDefault() {}, target: { matches: s => s.split(',').some(x => x.trim() === 'input') } });
      }
    },
    /** Type into a text field, leaving the caret at `caret` (the end by default). */
    input(role, value, caret = value.length) {
      const el = appEl.querySelector(`[data-role="${role}"]`);
      if (el) {
        el.focus();
        el.value = value;
        el.setSelectionRange(caret, caret);
      }
      for (const fn of listeners.app.input || []) fn({ target: el || { dataset: { role }, value } });
    },
    change(role, value) {
      for (const fn of listeners.app.change || []) fn({ target: { dataset: { role }, value } });
    },
    /** Drive the captured quiz interval forward one second per step. */
    advanceSeconds(seconds) {
      for (let i = 0; i < seconds; i++) {
        for (const fn of [...intervals.values()]) fn();
      }
    },
    timerBox,
    /** Move focus to the first element matching `selector`, as Tab would. */
    focus(selector) {
      const el = appEl.querySelector(selector);
      el.focus();
      return el;
    },
    focused: () => document.activeElement,
    announced: () => announcer.textContent,
    cleanup() { intervals.clear(); }
  };
}
