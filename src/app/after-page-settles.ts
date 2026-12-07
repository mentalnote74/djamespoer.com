/** How long a visitor who never touches the page waits before decorative motion starts. */
export const SETTLE_TIMEOUT_MS = 5000;

const INTERACTIONS = ['pointerdown', 'pointermove', 'keydown', 'scroll', 'touchstart'] as const;

/**
 * Runs `callback` once the page is past its load window: after `load`, at the visitor's first
 * input or scroll, or after SETTLE_TIMEOUT_MS of quiet, and then in idle time. Decorative
 * startup work waits here so it stays out of the first-load blocking window (SCRUM-296).
 * Returns a function that cancels the wait.
 */
export function afterPageSettles(view: Window, callback: () => void): () => void {
  let done = false;
  let timer = 0;
  let idle = 0;

  const listenerOptions: AddEventListenerOptions = { passive: true, capture: true };

  const removeListeners = () => {
    view.clearTimeout(timer);
    view.removeEventListener('load', arm);
    for (const type of INTERACTIONS) view.removeEventListener(type, settle, listenerOptions);
  };

  function run() {
    if (!done) callback();
    done = true;
  }

  function settle() {
    if (done) return;
    removeListeners();
    if (typeof view.requestIdleCallback === 'function') {
      idle = view.requestIdleCallback(run, { timeout: 1000 });
    } else {
      timer = view.setTimeout(run, 0);
    }
  }

  function arm() {
    for (const type of INTERACTIONS) view.addEventListener(type, settle, listenerOptions);
    timer = view.setTimeout(settle, SETTLE_TIMEOUT_MS);
  }

  if (view.document.readyState === 'complete') arm();
  else view.addEventListener('load', arm, { once: true });

  return () => {
    if (done) return;
    done = true;
    removeListeners();
    if (idle && typeof view.cancelIdleCallback === 'function') view.cancelIdleCallback(idle);
  };
}
