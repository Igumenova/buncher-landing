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
      const focused = document.activeElement;
      // Match the visual flex order so Tab and screen readers follow the layout.
      const firstGroup = Number(getComputedStyle(socials).order) < Number(getComputedStyle(legalLinks).order)
        ? socials : legalLinks;
      const firstLink = Number(getComputedStyle(privacy).order) < Number(getComputedStyle(terms).order)
        ? privacy : terms;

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

let layoutHeight;

export const isMobileLayout = () =>
  window.innerWidth <= 767 || document.documentElement.classList.contains('phone-landscape');

// Compare unzoomed heights so pinch zoom doesn't count as the keyboard opening.
const isKeyboardVisible = viewport =>
  (layoutHeight ?? window.innerHeight) - viewport.height * viewport.scale > 80;

export function initEmailKeyboard(input) {
  const viewport = window.visualViewport;
  if (!viewport) return;

  const touch = window.matchMedia('(pointer: coarse)');
  const useMobileKeyboard = () => touch.matches && isMobileLayout();
  const field = input.closest('.subscribe__field');
  const shell = field.closest('.page-shell');
  const keyboardGap = 2;
  let layoutWidth;
  let keyboardOpen = false;
  let lift = 0;
  let panCorrection = 0;
  let landscapeHeight;
  let scrollBeforeKeyboard;
  let automaticScroll;
  let frame;

  const updateLayoutHeight = focused => {
    const root = document.documentElement;
    const width = window.innerWidth;
    const height = root.clientHeight || window.innerHeight;
    // Keep the page's layout size while the keyboard resizes Chrome's viewport.
    const keepHeight = touch.matches && width === layoutWidth && height < layoutHeight
      && (focused || (keyboardOpen && isKeyboardVisible(viewport)));
    if (!keepHeight && (width !== layoutWidth || height !== layoutHeight)) {
      layoutWidth = width;
      layoutHeight = height;
      shell.style.setProperty('--viewport-height', `${height}px`);
    }
    const landscape = touch.matches && width > layoutHeight && width <= 1100 && layoutHeight <= 460;
    root.classList.toggle('phone-landscape', landscape);
    root.classList.toggle('keyboard-portrait', keepHeight && height < width && layoutHeight >= width);
    keyboardOpen = touch.matches && (focused || keyboardOpen) && isKeyboardVisible(viewport);
    return landscape;
  };

  const updateLandscapeScroll = focused => {
    const visibleHeight = Math.min(layoutHeight, viewport.height);
    if (visibleHeight === landscapeHeight) return;

    const shrinking = landscapeHeight === undefined || visibleHeight < landscapeHeight;
    const previousScroll = shell.scrollTop;
    landscapeHeight = visibleHeight;
    shell.style.setProperty('--landscape-viewport-height', `${visibleHeight}px`);

    if (keyboardOpen && focused && shrinking) {
      const bottom = field.getBoundingClientRect().bottom + lift - panCorrection;
      const overlap = Math.ceil(bottom + keyboardGap - visibleHeight);
      if (overlap > 0) {
        scrollBeforeKeyboard ??= previousScroll;
        shell.scrollTop += overlap;
        automaticScroll = shell.scrollTop;
      }
    } else if (!keyboardOpen && scrollBeforeKeyboard !== undefined) {
      if (previousScroll === automaticScroll) shell.scrollTop = scrollBeforeKeyboard;
      scrollBeforeKeyboard = undefined;
      automaticScroll = undefined;
    }
  };

  const updatePosition = () => {
    if (frame) return;
    frame = requestAnimationFrame(() => {
      frame = undefined;
      const focused = document.activeElement === input;
      const landscape = updateLayoutHeight(focused);
      const scrollsInLandscape = landscape && viewport.scale === 1;
      if (scrollsInLandscape) {
        updateLandscapeScroll(focused);
      } else if (landscapeHeight !== undefined) {
        shell.style.removeProperty('--landscape-viewport-height');
        landscapeHeight = undefined;
        scrollBeforeKeyboard = undefined;
        automaticScroll = undefined;
      }
      let nextLift = 0;
      let nextPanCorrection = 0;
      if (!scrollsInLandscape && keyboardOpen && useMobileKeyboard()) {
        // Keep the user's pinch-zoom pan and compensate for automatic pan at normal scale.
        nextPanCorrection = viewport.scale === 1 ? viewport.offsetTop : 0;
        // Keep the page in place while the keyboard closes after blur.
        nextLift = lift;
        if (focused) {
          const bottom = field.getBoundingClientRect().bottom + lift - panCorrection;
          const visibleBottom = viewport.offsetTop + viewport.height - nextPanCorrection;
          nextLift = Math.max(0, bottom + keyboardGap - visibleBottom);
        }
      }
      if (lift === nextLift && panCorrection === nextPanCorrection) return;
      lift = nextLift;
      panCorrection = nextPanCorrection;
      shell.style.setProperty('--email-keyboard-offset', `${lift - panCorrection}px`);
    });
  };

  input.addEventListener('pointerdown', event => {
    if (!useMobileKeyboard() || viewport.scale !== 1 || event.pointerType !== 'touch'
        || !event.isPrimary || document.activeElement === input) return;
    // Cancel the native focus so Chrome cannot center the field when the IME opens.
    event.preventDefault();
  });
  input.addEventListener('click', event => {
    if (!event.isTrusted || !useMobileKeyboard() || viewport.scale !== 1
        || document.activeElement === input) return;
    input.focus({ preventScroll: true });
  });
  input.addEventListener('focus', updatePosition);
  viewport.addEventListener('resize', updatePosition);
  viewport.addEventListener('scroll', updatePosition);
  window.addEventListener('resize', updatePosition);
  updatePosition();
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
