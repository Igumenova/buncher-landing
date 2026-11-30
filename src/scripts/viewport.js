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
