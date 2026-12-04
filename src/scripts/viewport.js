export function initViewportSizing() {
  let frame;
  const update = () => {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => {
      // The keyboard shrinks the visual viewport; keep the footer in the layout viewport.
      const height = document.documentElement.getBoundingClientRect().height || window.innerHeight;
      document.documentElement.style.setProperty('--viewport-height', `${height}px`);
    });
  };
  window.addEventListener('resize', update);
  update();
}

export function waitForKeyboardDismissal() {
  const viewport = window.visualViewport;
  if (!viewport) return;

  // Normalize for pinch zoom when measuring the keyboard inset.
  const isKeyboardVisible = () =>
    window.innerHeight - viewport.height * viewport.scale > 80;
  if (!isKeyboardVisible()) return;

  return new Promise(resolve => {
    let settleTimer;
    const finish = () => {
      window.clearTimeout(settleTimer);
      window.clearTimeout(fallbackTimer);
      viewport.removeEventListener('resize', onViewportChange);
      viewport.removeEventListener('scroll', onViewportChange);
      resolve();
    };
    const onViewportChange = () => {
      window.clearTimeout(settleTimer);
      if (!isKeyboardVisible()) settleTimer = window.setTimeout(finish, 90);
    };
    const fallbackTimer = window.setTimeout(finish, 650);
    viewport.addEventListener('resize', onViewportChange);
    viewport.addEventListener('scroll', onViewportChange);
  });
}
