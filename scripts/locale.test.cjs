const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');
const html = readFileSync(path.join(root, 'src/index.html'), 'utf8');
const bootstrap = html.match(/<script id="initial-locale">([\s\S]*?)<\/script>/)[1];
const landing = readFileSync(path.join(root, 'src/scripts/landing.js'), 'utf8')
  .replace(/^import .*;\r?\n/gm, '').replace('export function', 'function');
const copySource = readFileSync(path.join(root, 'src/scripts/copy.js'), 'utf8')
  .replace('export const copy', 'globalThis.copy');

function start({ saved, language = 'ru-RU', storageBlocked = false }) {
  const classes = new Set();
  const visibleCopy = [{ dataset: { copy: 'terms' } }, { dataset: { copy: 'subscribeDesktop' } }];
  const nodes = new Map();
  const makeNode = () => ({
    listeners: {},
    dataset: {},
    setAttribute() {},
    addEventListener(name, callback) { this.listeners[name] = callback; },
    focus() {},
  });
  const node = selector => {
    if (!nodes.has(selector)) nodes.set(selector, makeNode());
    return nodes.get(selector);
  };
  const languages = ['en', 'ru'].map(language => ({ ...makeNode(), dataset: { language } }));
  const snapshots = [];
  let headings;
  const context = vm.createContext({
    navigator: { language },
    localStorage: {
      getItem() { if (storageBlocked) throw new Error('blocked'); return saved; },
      setItem(_key, value) { if (storageBlocked) throw new Error('blocked'); saved = value; },
    },
    document: {
      documentElement: {
        lang: 'ru',
        classList: {
          add(name) { classes.add(name); },
          remove(name) {
            if (name === 'is-localizing') {
              snapshots.push({ terms: visibleCopy[0].textContent, heading: headings[0] });
            }
            classes.delete(name);
          },
        },
      },
      querySelector: node,
      querySelectorAll(selector) {
        if (selector === '[data-copy]') return visibleCopy;
        if (selector === '[data-language]') return languages;
        return [];
      },
      getElementById: node,
      addEventListener() {},
      dispatchEvent() {},
    },
    CustomEvent: class {},
    initRotatingHeading: getHeadings => ({ reset() { headings = getHeadings(); } }),
    initSubscribe() {},
    initVectorField() {},
    initInputCaret() {},
    initViewportSizing() {},
    initIconHover() {},
    legalDocuments: {},
  });
  vm.runInContext(copySource, context);
  vm.runInContext(bootstrap, context);
  assert.equal(classes.has('is-localizing'), true);
  vm.runInContext(`${landing}\ninitLanding();`, context);
  assert.equal(classes.has('is-localizing'), false);
  return { context, snapshots, languages, visibleCopy, getSaved: () => saved };
}

for (const [saved, language, expected] of [
  ['en', 'ru-RU', 'en'],
  ['ru', 'en-US', 'ru'],
  [null, 'en-US', 'en'],
  [null, 'ru-RU', 'ru'],
  ['invalid', 'de-DE', 'en'],
]) {
  test(`first visible copy: saved=${saved}, browser=${language}`, () => {
    const { context, snapshots } = start({ saved, language });
    assert.equal(context.document.documentElement.lang, expected);
    assert.deepEqual(snapshots, [{
      terms: context.copy[expected].terms,
      heading: context.copy[expected].headings[0],
    }]);
  });
}

test('blocked storage still renders the browser language', () => {
  const { context } = start({ language: 'en-US', storageBlocked: true });
  assert.equal(context.document.documentElement.lang, 'en');
});

test('a language selected after startup persists across reload', () => {
  const first = start({ saved: 'ru' });
  first.languages[0].listeners.click();
  assert.equal(first.visibleCopy[0].textContent, first.context.copy.en.terms);
  const reloaded = start({ saved: first.getSaved(), language: 'ru-RU' });
  assert.equal(reloaded.context.document.documentElement.lang, 'en');
});
