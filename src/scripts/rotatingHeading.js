const MIN_LETTER_DELAY = 60;
const MAX_LETTER_DELAY = 130;
const getLetterDelay = () =>
  Math.round(
    MIN_LETTER_DELAY + Math.random() * (MAX_LETTER_DELAY - MIN_LETTER_DELAY),
  );
const LETTER_FADE_DURATION = 120;
const HOLD_DELAY = 1000;
const CHANGE_DURATION = 250;

export function initRotatingHeading(getHeadings, isInteractionPaused) {
  const heading = document.querySelector("[data-heading]");
  const phrase = document.querySelector("[data-rotating-title]");
  const mobile = window.matchMedia("(max-width: 767px)");
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  let phraseIndex = mobile.matches ? 1 : 0;
  let typingTimeout;
  let transitionTimeout;
  let nextPhraseTimeout;
  let letters = [];

  const isMotionPaused = () => document.hidden || reducedMotion.matches;
  const isPaused = () => isMotionPaused() || isInteractionPaused();
  const showAllLetters = () => {
    window.clearTimeout(typingTimeout);
    letters.forEach((letter) => letter.classList.add("is-visible"));
  };

  const startNextPhrase = () => {
    if (isMotionPaused()) return;
    if (isInteractionPaused()) {
      nextPhraseTimeout = window.setTimeout(startNextPhrase, CHANGE_DURATION);
      return;
    }
    phrase.classList.add("is-changing");
    transitionTimeout = window.setTimeout(() => {
      if (isPaused()) {
        render(false);
        return;
      }
      phraseIndex = (phraseIndex + 1) % getHeadings().length;
      render();
    }, CHANGE_DURATION);
  };

  const scheduleNextPhrase = (revealDuration = 0) => {
    window.clearTimeout(nextPhraseTimeout);
    if (isMotionPaused()) return;
    nextPhraseTimeout = window.setTimeout(
      startNextPhrase,
      revealDuration + HOLD_DELAY,
    );
  };

  const render = (animate = true) => {
    window.clearTimeout(nextPhraseTimeout);
    window.clearTimeout(transitionTimeout);
    window.clearTimeout(typingTimeout);
    phrase.classList.remove("is-changing");
    const headings = getHeadings();
    heading.setAttribute("aria-label", `${headings.join(". ")}.`);
    const fragment = document.createDocumentFragment();
    letters = [];
    headings[phraseIndex].split(" ").forEach((word, wordIndex) => {
      if (wordIndex) fragment.append(" ");
      const wordElement = document.createElement("span");
      wordElement.className = "hero__word";
      Array.from(word).forEach((character) => {
        const letter = document.createElement("span");
        letter.className = "hero__letter";
        letter.textContent = character;
        wordElement.append(letter);
        letters.push(letter);
      });
      fragment.append(wordElement);
    });
    phrase.replaceChildren(fragment);

    if (!animate || isPaused()) {
      showAllLetters();
      scheduleNextPhrase();
      return;
    }
    let letterIndex = 0;
    const typeNextLetter = () => {
      if (isPaused()) {
        showAllLetters();
        scheduleNextPhrase(LETTER_FADE_DURATION);
        return;
      }
      letters[letterIndex].classList.add("is-visible");
      letterIndex += 1;
      if (letterIndex < letters.length) {
        typingTimeout = window.setTimeout(typeNextLetter, getLetterDelay());
      } else {
        scheduleNextPhrase(LETTER_FADE_DURATION);
      }
    };
    typingTimeout = window.setTimeout(typeNextLetter, getLetterDelay());
  };

  mobile.addEventListener("change", () => {
    phraseIndex = mobile.matches ? 1 : 0;
    render();
  });
  reducedMotion.addEventListener("change", () => render(false));
  document.addEventListener("visibilitychange", () => {
    render(false);
  });

  return { reset: () => render() };
}
