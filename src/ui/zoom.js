/**
 * A pinch on a trackpad would enlarge the page itself and push its corners off the screen. It is not let through, except to shrink
 * a page that is enlarged already. Browsers send it as a turn of the wheel with Ctrl; Safari has events of its own.
 * Zooming with the keys and the browser's menu goes on working: there the page lays itself out anew.
 */
export function holdPageSize() {
  const enlarged = () => (window.visualViewport?.scale ?? 1) > 1.001;
  const wheel = (e) => {
    if (e.ctrlKey && !(enlarged() && e.deltaY > 0)) e.preventDefault();
  };
  addEventListener('wheel', wheel, { passive: false, capture: true });
  for (const type of ['gesturestart', 'gesturechange']) {
    addEventListener(
      type,
      (e) => {
        if (!enlarged() || e.scale > 1) e.preventDefault();
      },
      { passive: false },
    );
  }
}
