const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const test = require('node:test');
const vm = require('node:vm');
const copy = require('../src/content/copy.json');

const landing = readFileSync(require.resolve('../src/scripts/landing.js'), 'utf8')
  .replace(/^import .*;\r?\n/gm, '').replace('export function', 'function');

const paths = { ru: '/ru/', en: '/en/' };
const canonicalUrl = locale => `https://buncher.app${paths[locale]}`;

function start(locale, { savedLanguage = null, storageBlocked = false } = {}) {
  const nodes = new Map();
  const makeNode = () => ({
    listeners: {},
    attributes: {},
    setAttribute(name, value) { this.attributes[name] = value; },
    addEventListener(name, callback) { this.listeners[name] = callback; },
    focus() {},
  });
  const node = selector => {
    if (!nodes.has(selector)) nodes.set(selector, makeNode());
    return nodes.get(selector);
  };
  const languageLinks = Object.fromEntries(['en', 'ru'].map(language => [language, {
    ...makeNode(),
    dataset: { language },
    href: `http://localhost${paths[language]}`,
    pathname: paths[language],
  }]));
  node('language-options').querySelectorAll = () => Object.values(languageLinks);
  node('language-options').hidden = true;
  for (const language of Object.keys(paths)) {
    node(`link[rel="alternate"][hreflang="${language}"]`).href = canonicalUrl(language);
  }

  const location = { pathname: paths[locale] };
  const pushStateCalls = [];
  const window = {
    location,
    listeners: {},
    history: {
      pushState(_state, _unused, href) {
        pushStateCalls.push(href);
        location.pathname = new URL(href).pathname;
      },
    },
    addEventListener(name, callback) { this.listeners[name] = callback; },
  };
  const terms = { dataset: { copy: 'terms' }, textContent: copy[locale].terms };
  const submit = { ...makeNode(), dataset: { copyLabel: 'subscribe' } };
  const document = {
    documentElement: { lang: locale, classList: { remove() {} } },
    getElementById: node,
    querySelector: node,
    querySelectorAll(selector) {
      if (selector === '[data-copy]') return [terms];
      if (selector === '[data-copy-label]') return [submit];
      return [];
    },
    addEventListener() {},
    dispatchEvent() {},
  };
  let headings;
  let getFormCopy;
  vm.runInNewContext(`${landing}\ninitLanding();`, {
    window, document, copy, legalDocuments: {},
    localStorage: {
      getItem() { return savedLanguage; },
      setItem(key, value) {
        assert.equal(key, 'buncher:language');
        if (storageBlocked) throw new Error('Storage disabled');
        savedLanguage = value;
      },
    },
    CustomEvent: class {},
    initRotatingHeading: getHeadings => ({ reset() { headings = getHeadings(); } }),
    initSubscribe(getCopy) { getFormCopy = getCopy; },
    initInputCaret() {},
    initResponsiveLayout() {},
    initIconHover() {},
  });

  return {
    window, document, terms, submit, node, pushStateCalls,
    getHeadings: () => headings,
    getSavedLanguage: () => savedLanguage,
    getFormCopy,
    click(language, overrides = {}) {
      const event = { button: 0, defaultPrevented: false, preventDefault() {
        this.defaultPrevented = true;
      }, ...overrides };
      languageLinks[language].listeners.click(event);
      return event;
    },
    traverse(pathname) {
      location.pathname = pathname;
      window.listeners.popstate();
    },
  };
}

for (const locale of ['ru', 'en']) {
  test(`starts with the language rendered in the HTML (${locale})`, () => {
    const savedLanguage = locale === 'ru' ? 'en' : 'ru';
    const page = start(locale, { savedLanguage });
    assert.equal(page.document.documentElement.lang, locale);
    assert.deepEqual(page.getHeadings(), copy[locale].headings);
    assert.deepEqual(page.pushStateCalls, []);
    assert.equal(page.getSavedLanguage(), savedLanguage);
  });
}

test('language changes and history traversal keep the typed email', () => {
  const page = start('ru');
  const email = page.node('email');
  email.value = 'test@example.com';
  const checkLocale = locale => {
    assert.equal(page.window.location.pathname, paths[locale]);
    assert.equal(page.document.documentElement.lang, locale);
    assert.equal(page.terms.textContent, copy[locale].terms);
    assert.deepEqual(page.getHeadings(), copy[locale].headings);
    assert.equal(page.getFormCopy().invalidEmail, copy[locale].invalidEmail);
    assert.equal(page.submit.attributes['aria-label'], copy[locale].subscribe);
    assert.equal(page.node('meta[name="description"]').content, copy[locale].description);
    assert.equal(page.node('meta[property="og:description"]').content, copy[locale].description);
    assert.equal(page.node('link[rel="canonical"]').href, canonicalUrl(locale));
    assert.equal(page.node('meta[property="og:url"]').content, canonicalUrl(locale));
    assert.equal(page.node('email'), email);
    assert.equal(email.value, 'test@example.com');
  };
  assert.equal(page.click('en').defaultPrevented, true);
  checkLocale('en');
  assert.equal(page.getSavedLanguage(), 'en');
  page.traverse('/ru/');
  checkLocale('ru');
  assert.equal(page.getSavedLanguage(), 'en');
  page.traverse('/en/');
  checkLocale('en');
  assert.deepEqual(page.pushStateCalls, ['http://localhost/en/']);
});

test('modified clicks retain normal link behavior', () => {
  const page = start('en');
  assert.equal(page.click('ru', { ctrlKey: true }).defaultPrevented, false);
  assert.deepEqual(page.pushStateCalls, []);
  assert.equal(page.document.documentElement.lang, 'en');
  assert.equal(page.getSavedLanguage(), null);
});

test('the current language creates no additional history entry', () => {
  const page = start('en', { savedLanguage: 'ru' });
  assert.equal(page.click('en').defaultPrevented, true);
  assert.deepEqual(page.pushStateCalls, []);
  assert.equal(page.getSavedLanguage(), 'en');
});

test('language switching still works with storage disabled', () => {
  const page = start('en', { storageBlocked: true });
  const email = page.node('email');
  email.value = 'test@example.com';
  assert.equal(page.click('ru').defaultPrevented, true);
  assert.equal(page.document.documentElement.lang, 'ru');
  assert.equal(page.window.location.pathname, '/ru/');
  assert.equal(email.value, 'test@example.com');
});
