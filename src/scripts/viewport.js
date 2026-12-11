export function initResponsiveLayout() {
  const footer = document.querySelector('.site-footer');
  const socials = footer.querySelector('.socials');
  const legalLinks = footer.querySelector('.legal-links');
  const terms = legalLinks.querySelector('.legal-links__terms');
  const privacy = legalLinks.querySelector('.legal-links__privacy');
  let frame;
  const update = () => {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => {
      // The keyboard shrinks the visual viewport; keep the footer in the layout viewport.
      const height = document.documentElement.getBoundingClientRect().height || window.innerHeight;
      const focused = document.activeElement;
      // Match the visual flex order so Tab and screen readers follow the layout.
      const firstGroup = Number(getComputedStyle(socials).order) < Number(getComputedStyle(legalLinks).order)
        ? socials : legalLinks;
      const firstLink = Number(getComputedStyle(privacy).order) < Number(getComputedStyle(terms).order)
        ? privacy : terms;

      document.documentElement.style.setProperty('--viewport-height', `${height}px`);
      if (footer.firstElementChild !== firstGroup) footer.prepend(firstGroup);
      if (legalLinks.firstElementChild !== firstLink) legalLinks.prepend(firstLink);
      if (footer.contains(focused) && document.activeElement !== focused) {
        focused.focus({ preventScroll: true });
      }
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
