/**
 * Every action re-renders the page by replacing innerHTML, which destroys the
 * focused element. These two functions carry focus and the caret across a render.
 */
const FOCUSABLE = '[data-role]';

/** Describe the focused control inside `app`, or return null when there is none. */
export function captureFocus(app) {
  const el = document.activeElement;
  if (!el || !app.contains(el) || !el.matches(FOCUSABLE)) return null;
  // Only text fields have a caret; reading it elsewhere returns null.
  return { role: el.dataset.role, start: el.selectionStart ?? null, end: el.selectionEnd ?? null };
}

/** Focus the matching control in the new markup. Returns false when it is gone. */
export function restoreFocus(app, saved) {
  if (!saved) return false;
  const el = [...app.querySelectorAll(FOCUSABLE)].find(x => x.dataset.role === saved.role);
  if (!el) return false;
  el.focus({ preventScroll: true });
  if (saved.start !== null) el.setSelectionRange(saved.start, saved.end);
  return true;
}
