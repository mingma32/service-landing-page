import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import {
  META_PIXEL_BASE_CODE, META_PIXEL_ID,
  recordConsultationSuccess, trackPendingConsultationLead,
} from '../lib/meta-pixel.ts';

const values = new Map();
globalThis.sessionStorage = {
  getItem: key => values.get(key) ?? null,
  setItem: (key, value) => values.set(key, value),
  removeItem: key => values.delete(key),
};

function newDocument() {
  const scripts = [];
  const context = vm.createContext({
    document: {
      createElement: () => ({}),
      getElementsByTagName: () => [{ parentNode: { insertBefore: script => scripts.push(script) } }],
    },
  });
  context.window = context;
  vm.runInContext(META_PIXEL_BASE_CODE, context);
  globalThis.window = context;
  return { context, scripts, events: () => Array.from(context.fbq.queue, args => Array.from(args)) };
}

let page = newDocument();
vm.runInContext(META_PIXEL_BASE_CODE, page.context);
assert.equal(page.scripts.length, 1, 'repeated bootstrap must load the SDK once');
assert.deepEqual(page.events(), [
  ['init', META_PIXEL_ID], ['trackSingle', META_PIXEL_ID, 'PageView'],
]);
trackPendingConsultationLead();
assert.equal(page.events().length, 2, 'direct Thank You visits must not count as leads');

recordConsultationSuccess();
assert.equal(page.events().length, 2, 'confirmation must survive the redirect before tracking');
page = newDocument();
trackPendingConsultationLead();
trackPendingConsultationLead();
assert.deepEqual(page.events().at(-1), ['trackSingle', META_PIXEL_ID, 'Lead']);
assert.equal(page.events().length, 3, 'effect reruns must not duplicate Lead');
page = newDocument();
trackPendingConsultationLead();
assert.equal(page.events().length, 2, 'refreshes must not replay a consumed Lead');

const realNow = Date.now;
recordConsultationSuccess();
Date.now = () => realNow() + 16 * 60 * 1000;
trackPendingConsultationLead();
Date.now = realNow;
assert.equal(page.events().length, 2, 'expired receipts must not count');
values.set('easy-hotel-meta-pending-lead', 'not-a-timestamp');
trackPendingConsultationLead();
assert.equal(page.events().length, 2, 'invalid receipts must not count');

const storage = globalThis.sessionStorage;
globalThis.sessionStorage = { setItem() { throw new Error('blocked'); } };
recordConsultationSuccess();
recordConsultationSuccess();
assert.equal(page.events().length, 3, 'storage fallback must track once at confirmed success');
page = newDocument();
page.context.fbq = () => { throw new Error('tracking unavailable'); };
assert.doesNotThrow(recordConsultationSuccess, 'tracking failure must not break form success');
globalThis.sessionStorage = storage;

// Exercise the actual Flodesk component's submit listener and success observer
// without contacting Flodesk or creating test subscribers in the live account.
const component = ts.transpileModule(
  readFileSync(new URL('../components/FlodeskForm.tsx', import.meta.url), 'utf8'),
  { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX } },
).outputText;

async function formFixture() {
  let effect, observe, submit, cleanup;
  const redirects = [];
  const root = { dataset: { ffStage: 'idle' } };
  const element = {
    replaceChildren() {}, removeAttribute() {}, querySelectorAll: () => [],
    querySelector: selector => selector === '[data-ff-el="root"]' ? root : null,
    addEventListener: (name, handler) => { if (name === 'submit') submit = handler; },
    removeEventListener() {},
  };
  class Form { querySelectorAll() { return []; } }
  const form = new Form();
  const win = {
    fd() {}, setTimeout: () => 1,
    location: { assign: url => redirects.push(url) },
  };
  const exports = {};
  vm.runInNewContext(component, {
    exports, window: win, clearTimeout() {}, sessionStorage: storage,
    HTMLFormElement: Form,
    document: { createElement: () => ({ setAttribute() {} }) },
    MutationObserver: class {
      constructor(callback) { observe = callback; }
      observe() {} disconnect() {}
    },
    require: name => {
      if (name === 'react') return {
        useEffect: callback => { effect = callback; },
        useRef: () => ({ current: element }), useState: value => [value, () => {}],
      };
      if (name === 'react/jsx-runtime') return { jsx() {}, jsxs() {} };
      if (name === '@/lib/phone') return { normalizeWhatsAppNumber: value => value };
      if (name === '@/lib/flodesk-fields') return { SIGNUP_FIELDS: [] };
      if (name === '@/lib/meta-pixel') return { recordConsultationSuccess };
      throw new Error(`Unexpected module: ${name}`);
    },
  });
  exports.default();
  cleanup = effect();
  await Promise.resolve();
  return {
    root, form, redirects, observe,
    submit: () => submit({ target: form, preventDefault() {}, stopImmediatePropagation() {} }),
    cleanup,
  };
}

values.clear();
page = newDocument();
let form = await formFixture();
form.root.dataset.ffStage = 'success';
form.observe();
assert.equal(values.size, 0, 'success markup without submission must not count');
assert.equal(form.redirects.length, 0);
form.cleanup();

form = await formFixture();
let focused = false;
const group = { dataset: { lodgeField: 'name' }, querySelector: () => null, appendChild() {} };
form.form.querySelectorAll = () => [{
  id: 'name', required: true, value: '', closest: () => group,
  removeAttribute() {}, setAttribute() {}, focus() { focused = true; },
}];
form.submit();
form.root.dataset.ffStage = 'success';
form.observe();
assert.equal(focused, true, 'invalid fields must retain existing validation');
assert.equal(values.size, 0, 'failed validation must not count');
assert.equal(form.redirects.length, 0);
form.cleanup();

form = await formFixture();
form.submit();
for (const stage of ['idle', 'error', 'captcha']) {
  form.root.dataset.ffStage = stage;
  form.observe();
  assert.equal(values.size, 0, `${stage} must not count as success`);
  assert.equal(form.redirects.length, 0);
}
form.root.dataset.ffStage = 'success';
form.observe();
form.observe();
assert.equal(form.redirects.length, 1, 'repeated success mutations must redirect once');
assert.equal(form.redirects[0], '/thank-you');
assert.equal(values.size, 2, 'success must preserve the Flodesk receipt and add one pending Lead');
page = newDocument();
trackPendingConsultationLead();
trackPendingConsultationLead();
assert.deepEqual(page.events().at(-1), ['trackSingle', META_PIXEL_ID, 'Lead']);
assert.equal(page.events().length, 3, 'confirmed Flodesk success must produce exactly one Lead');
form.cleanup();

console.log('Meta Pixel checks passed: bootstrap, redirect queue, duplicate guards, receipts, validation, failure stages, and confirmed Flodesk success.');
