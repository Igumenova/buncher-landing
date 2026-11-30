const HOVER_SCALE = 1.16;
const PEAK_SCALE = 1.24;
const GROW_DURATION = 180;
const SETTLE_DURATION = 180;
const RETURN_DURATION = 200;

export function initIconHover() {
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const hover = window.matchMedia('(hover: hover)');

  // Temporary preview: include the social placeholders without links.
  document.querySelectorAll('.socials__item, .legal-dialog__close, .language__toggle').forEach(item => {
    const icon = item.querySelector('.socials__icon, .legal-dialog__close-icon, .language__icon');
    if (!icon) return;
    const [x, y, width, height] = icon.getAttribute('viewBox').split(/\s+/).map(Number);
    let scale = 1;
    let velocity = 0;
    let frame = 0;
    let sampleFrame = null;
    let hovered = false;
    let focused = false;
    let active = false;

    const draw = () => {
      const nextWidth = width / scale;
      const nextHeight = height / scale;
      icon.setAttribute('viewBox', [
        x + (width - nextWidth) / 2,
        y + (height - nextHeight) / 2,
        nextWidth,
        nextHeight,
      ].join(' '));
    };

    const animate = (target, duration, onComplete) => {
      const start = performance.now();
      // Preserve position and speed when a hover reverses mid-animation.
      if (sampleFrame) sampleFrame(start);
      cancelAnimationFrame(frame);
      const from = scale;
      const tangent = velocity * duration;
      const distance = target - from;
      const sample = time => {
        const t = Math.min(Math.max((time - start) / duration, 0), 1);
        const t2 = t * t;
        const t3 = t2 * t;
        // Cubic Hermite interpolation finishes each phase at zero speed.
        scale = from + distance * (3 * t2 - 2 * t3) + tangent * (t3 - 2 * t2 + t);
        velocity = (distance * (6 * t - 6 * t2) + tangent * (3 * t2 - 4 * t + 1)) / duration;
        return t;
      };
      sampleFrame = sample;
      const tick = time => {
        const progress = sample(time);
        draw();
        if (progress < 1) {
          frame = requestAnimationFrame(tick);
        } else {
          frame = 0;
          sampleFrame = null;
          if (onComplete) onComplete();
        }
      };
      frame = requestAnimationFrame(tick);
    };

    const update = () => {
      if (reducedMotion.matches) {
        cancelAnimationFrame(frame);
        frame = 0;
        sampleFrame = null;
        scale = 1;
        velocity = 0;
        active = false;
        draw();
        return;
      }
      const nextActive = (hovered && hover.matches) || focused;
      if (nextActive === active) return;
      active = nextActive;
      if (active) {
        animate(PEAK_SCALE, GROW_DURATION, () => animate(HOVER_SCALE, SETTLE_DURATION));
      } else {
        animate(1, RETURN_DURATION);
      }
    };

    item.addEventListener('pointerenter', () => { hovered = true; update(); });
    item.addEventListener('pointerleave', () => { hovered = false; update(); });
    item.addEventListener('pointercancel', () => { hovered = false; update(); });
    item.addEventListener('focus', () => { focused = item.matches(':focus-visible'); update(); });
    item.addEventListener('blur', () => { focused = false; update(); });
    reducedMotion.addEventListener('change', update);
    hover.addEventListener('change', update);
  });
}
