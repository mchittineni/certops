/**
 * Every action re-renders the page by replacing innerHTML, which destroys the
 * focused element. These functions carry focus and the caret across a render, and
 * pick somewhere sensible to put focus when the control itself is gone.
 */
const CONTROLS = '[data-role], [data-action]';

/** data-* attributes identify a control; `nth` separates controls that share them. */
const signature = el => `${el.tagName} ${JSON.stringify(Object.entries(el.dataset).sort())}`;
const twins = (app, key) => [...app.querySelectorAll(CONTROLS)].filter(x => signature(x) === key);

/** Describe what has focus inside `app`, or return null when nothing there does. */
export function captureFocus(app) {
  const el = document.activeElement;
  if (!el || !app.contains(el)) return null;
  // A heading or <main> that received focus from a previous render has no control to match.
  if (!el.matches(CONTROLS)) return { key: null };
  const key = signature(el);
  // Only text fields have a caret; reading it elsewhere returns null.
  return { key, nth: twins(app, key).indexOf(el), start: el.selectionStart ?? null, end: el.selectionEnd ?? null };
}

/** Focus the matching control in the new markup. Returns false when it is gone or disabled. */
export function restoreFocus(app, saved) {
  if (!saved || !saved.key) return false;
  const el = twins(app, saved.key)[saved.nth];
  if (!el || el.disabled) return false;
  el.focus({ preventScroll: true });
  if (saved.start !== null) el.setSelectionRange(saved.start, saved.end);
  return true;
}

/**
 * Focus the element the view marks with data-focus-target, or <main>, for when the
 * control that had focus no longer exists. Pass `scroll: false` when it was not a
 * control: Safari leaves focus on a heading while the mouse works elsewhere, and
 * scrolling back to it would move the page under the pointer.
 */
export function focusTarget(app, { selector = '[data-focus-target]', scroll = true } = {}) {
  const el = app.querySelector(selector) || app.querySelector('main');
  if (el) el.focus({ preventScroll: !scroll });
}

/**
 * Speak `message` through the live region in index.html. It sits outside #app
 * because screen readers only announce changes to a region that already exists.
 */
export function announce(message) {
  const region = document.getElementById('announcer');
  if (region) region.textContent = message;
}
