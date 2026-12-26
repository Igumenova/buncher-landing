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

// Normalize for pinch zoom when measuring the keyboard inset.
const isKeyboardVisible = viewport =>
  window.innerHeight - viewport.height * viewport.scale > 80;

export function initEmailKeyboard(input) {
  const viewport = window.visualViewport;
  if (!viewport) return;

  const mobile = window.matchMedia('(max-width: 767px) and (pointer: coarse)');
  const shell = input.closest('.page-shell');
  const keyboardGap = 22;
  let offset = 0;
  let frame;

  const updatePosition = () => {
    if (frame) return;
    frame = requestAnimationFrame(() => {
      frame = undefined;
      let nextOffset = 0;
      if (mobile.matches && viewport.scale === 1 && isKeyboardVisible(viewport)) {
        // Keep the page in place while the keyboard closes after blur.
        nextOffset = offset;
        if (document.activeElement === input) {
          const bottom = input.getBoundingClientRect().bottom + offset;
          const visibleBottom = viewport.offsetTop + viewport.height;
          nextOffset = Math.max(0, bottom + keyboardGap - visibleBottom);
        }
      }
      if (offset === nextOffset) return;
      offset = nextOffset;
      shell.style.setProperty('--email-keyboard-offset', `${offset}px`);
    });
  };

  input.addEventListener('pointerdown', event => {
    if (!mobile.matches || viewport.scale !== 1 || event.pointerType !== 'touch'
        || !event.isPrimary || document.activeElement === input) return;
    // Cancel the native focus so Chrome cannot center the field when the IME opens.
    event.preventDefault();
  });
  input.addEventListener('click', event => {
    if (!event.isTrusted || !mobile.matches || viewport.scale !== 1
        || document.activeElement === input) return;
    input.focus({ preventScroll: true });
  });
  input.addEventListener('focus', updatePosition);
  viewport.addEventListener('resize', updatePosition);
  viewport.addEventListener('scroll', updatePosition);
  window.addEventListener('resize', updatePosition);
}

export function waitForKeyboardDismissal() {
  const viewport = window.visualViewport;
  if (!viewport || !isKeyboardVisible(viewport)) return;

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
      if (!isKeyboardVisible(viewport)) settleTimer = window.setTimeout(finish, 90);
    };
    const fallbackTimer = window.setTimeout(finish, 650);
    viewport.addEventListener('resize', onViewportChange);
    viewport.addEventListener('scroll', onViewportChange);
  });
}
