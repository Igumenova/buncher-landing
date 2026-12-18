import copy from '@/content/copy.json';
import { initSubscribe } from './subscribe';
import legalDocuments from '@/content/legal.json';
import { initInputCaret } from './inputCaret';
import { initResponsiveLayout } from './viewport';
import { initRotatingHeading } from './rotatingHeading';
import { initIconHover } from './iconHover';

export function initLanding() {
  let locale = document.documentElement.lang;
  const getCopy = () => copy[locale];
  const languageToggle = document.querySelector('[data-language-toggle]');
  const languageOptions = document.getElementById('language-options');
  const languageLinks = [...languageOptions.querySelectorAll('[data-language]')];
  const dialog = document.querySelector('[data-legal-dialog]');
  let openDocument = null;
  const rotatingHeading = initRotatingHeading(
    () => getCopy().headings,
    () => dialog.open,
  );

  const renderLegal = () => {
    if (!openDocument) return;
    document.getElementById('legal-title').textContent = getCopy()[openDocument];
    document.querySelector('[data-legal-content]').innerHTML = legalDocuments[openDocument][locale];
  };

  const closeLanguages = () => {
    languageOptions.hidden = true;
    languageToggle.setAttribute('aria-expanded', 'false');
  };

  const setLocale = nextLocale => {
    locale = nextLocale;
    document.documentElement.lang = locale;
    const localizedCopy = getCopy();
    document.querySelector('meta[name="description"]').content = localizedCopy.description;
    document.querySelector('meta[property="og:description"]').content = localizedCopy.description;
    const pageUrl = document.querySelector(
      `link[rel="alternate"][hreflang="${locale}"]`,
    ).href;
    document.querySelector('link[rel="canonical"]').href = pageUrl;
    document.querySelector('meta[property="og:url"]').content = pageUrl;
    document.querySelector('[data-linkedin]').href = localizedCopy.linkedinUrl;
    document.querySelectorAll('[data-copy]').forEach(element => {
      element.textContent = localizedCopy[element.dataset.copy];
    });
    document.querySelectorAll('[data-copy-label]').forEach(element => {
      element.setAttribute('aria-label', localizedCopy[element.dataset.copyLabel]);
    });
    languageLinks.forEach(link => {
      link.setAttribute('aria-checked', String(link.dataset.language === locale));
    });
    rotatingHeading.reset();
    renderLegal();
    document.dispatchEvent(new CustomEvent('landing:language'));
  };

  rotatingHeading.reset();
  document.documentElement.classList.remove('is-localizing');

  languageToggle.addEventListener('click', () => {
    const shouldOpen = languageOptions.hidden;
    languageOptions.hidden = !shouldOpen;
    languageToggle.setAttribute('aria-expanded', String(shouldOpen));
  });
  const openLanguagesAt = index => {
    languageOptions.hidden = false;
    languageToggle.setAttribute('aria-expanded', 'true');
    languageLinks[index].focus();
  };
  languageToggle.addEventListener('keydown', event => {
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    event.preventDefault();
    openLanguagesAt(event.key === 'ArrowDown' ? 0 : languageLinks.length - 1);
  });
  languageOptions.addEventListener('keydown', event => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      const current = languageLinks.indexOf(document.activeElement);
      const step = event.key === 'ArrowDown' ? 1 : -1;
      languageLinks[(current + step + languageLinks.length) % languageLinks.length].focus();
    }
    if (event.key === ' ' && languageLinks.includes(event.target)) {
      event.preventDefault();
      event.target.click();
    }
    if (event.key === 'Tab') closeLanguages();
  });
  languageLinks.forEach(link => {
    link.addEventListener('click', event => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey
        || event.shiftKey || event.altKey) return;
      event.preventDefault();
      const nextLocale = link.dataset.language;
      if (nextLocale !== locale) {
        window.history.pushState(null, '', link.href);
        setLocale(nextLocale);
      }
      try {
        localStorage.setItem('buncher:language', nextLocale);
      } catch { /* Storage may be disabled. */ }
      closeLanguages();
      languageToggle.focus();
    });
  });
  window.addEventListener('popstate', () => {
    const pathname = window.location.pathname.replace(/\/index\.html$/, '/');
    const link = languageLinks.find(option => option.pathname === pathname);
    if (link && link.dataset.language !== locale) setLocale(link.dataset.language);
  });
  document.addEventListener('click', event => {
    if (!event.target.closest('.language')) closeLanguages();
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !languageOptions.hidden) {
      closeLanguages();
      languageToggle.focus();
    }
  });

  document.querySelectorAll('[data-open-legal]').forEach(button => {
    button.addEventListener('click', () => {
      openDocument = button.dataset.openLegal;
      renderLegal();
      dialog.showModal();
      dialog.scrollTop = 0;
    });
  });
  document.querySelector('[data-close-legal]').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return;
    const rect = dialog.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) dialog.close();
  });
  dialog.addEventListener('close', () => { openDocument = null; });

  initSubscribe(getCopy);
  initInputCaret();
  initResponsiveLayout();
  initIconHover();
}
