import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import { JSDOM } from 'jsdom';
import { FLODESK_FORM_ID, FLODESK_FORM_ENDPOINT, SIGNUP_FIELDS, identifySignupField } from '../lib/flodesk-fields.ts';
import { normalizeWhatsAppNumber } from '../lib/phone.ts';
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
  const dom = new JSDOM('<div id="mount"></div>', { url: 'https://service-landing-page-17fi.vercel.app/' });
  const element = dom.window.document.getElementById('mount');
  const addListener = element.addEventListener.bind(element);
  element.addEventListener = (name, handler, options) => {
    if (name === 'submit') submit = handler;
    addListener(name, handler, options);
  };
  const win = {
    fd() {}, setTimeout: () => 1,
    location: { assign: url => redirects.push(url) },
  };
  const exports = {};
  vm.runInNewContext(component, {
    exports, window: win, clearTimeout() {}, sessionStorage: storage,
    HTMLFormElement: dom.window.HTMLFormElement,
    Event: dom.window.Event,
    getComputedStyle: dom.window.getComputedStyle,
    document: dom.window.document,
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
      if (name === '@/lib/phone') return { normalizeWhatsAppNumber };
      if (name === '@/lib/flodesk-fields') return { FLODESK_FORM_ID, FLODESK_FORM_ENDPOINT, SIGNUP_FIELDS, identifySignupField };
      if (name === '@/lib/flodesk-embed.json') return { default: JSON.parse(readFileSync(new URL('../lib/flodesk-embed.json', import.meta.url), 'utf8')) };
      if (name === '@/lib/meta-pixel') return { recordConsultationSuccess };
      throw new Error(`Unexpected module: ${name}`);
    },
  });
  exports.default();
  cleanup = effect();
  await Promise.resolve();
  const root = element.querySelector('[data-ff-el="root"]');
  const form = element.querySelector('form');
  root.dataset.ffHandleStatus = 'initialized';
  for (const field of SIGNUP_FIELDS) {
    form.elements.namedItem(field.sourceName).value = {
      name: 'Integration Test', email: 'test@example.com', phone: '+12025550123',
      business: 'Integration Test Hotel', url: 'https://example.com', message: '',
    }[field.key];
  }
  observe();
  return {
    root, form, redirects, observe, element, dom,
    submit: () => {
      let blocked = false;
      submit({ target: form, preventDefault() { blocked = true; }, stopImmediatePropagation() {} });
      return blocked;
    },
    cleanup: () => { cleanup(); dom.window.close(); },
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

values.clear();
form = await formFixture();
assert.equal(form.form.action, FLODESK_FORM_ENDPOINT);
assert.deepEqual(SIGNUP_FIELDS.map(field => field.sourceName), [
  'firstName', 'email', 'fields.text', 'fields.whatYouDoYourBusiness',
  'fields.https', 'fields.tellUsAboutYourBillingOrBookingChallenge',
]);
const message = form.form.querySelector('textarea');
message.value = 'Test booking and billing challenge';
message.dispatchEvent(new form.dom.window.Event('input', { bubbles: true }));
assert.equal(form.form.elements.namedItem(SIGNUP_FIELDS[5].sourceName).value, message.value);
message.value = '';
message.dispatchEvent(new form.dom.window.Event('input', { bubbles: true }));
assert.equal(form.form.elements.namedItem(SIGNUP_FIELDS[5].sourceName).value, '', 'blank optional message must serialize');
const payload = new form.dom.window.FormData(form.form);
for (const field of SIGNUP_FIELDS) assert.equal(payload.get(field.sourceName), form.form.elements.namedItem(field.sourceName).value);
assert.equal(payload.get('confirm_email_address'), '', 'provider honeypot remains intact');
const config = JSON.parse(Buffer.from(form.element.querySelector('[data-ff-config]').dataset.ffConfig, 'base64'));
assert.equal(config.onSuccess.mode, 'message', 'only site observer may redirect, after saving tracking receipt');
assert.equal(config.trackingConfig.metaPixelId, '', 'provider must not initialize a second pixel');
assert.equal(form.form.elements.namedItem('fields.https').required, true, 'honor supplied Flodesk URL requirement');
assert.equal(form.submit(), false);
form.form.querySelector('button').disabled = true;
assert.equal(form.submit(), true, 'block a duplicate submit while the SDK is sending');
form.form.querySelector('button').disabled = false;
form.form.classList.add('fd-has-captcha');
assert.equal(form.submit(), true, 'block submits during CAPTCHA');
form.form.classList.remove('fd-has-captcha');
form.root.dataset.ffStage = 'error';
form.observe();
assert.equal(form.redirects.length, 0);
assert.equal(values.size, 0);
form.root.dataset.ffHandleStatus = 'loading';
assert.equal(form.submit(), true, 'never fall back to native navigation before the SDK is ready');
form.root.dataset.ffHandleStatus = 'initialized';
form.form.elements.namedItem('fields.text').value = 'abc';
assert.equal(form.submit(), true, 'invalid phone must block submission');
form.form.elements.namedItem('fields.text').value = '+1 (202) 555-0123';
form.form.elements.namedItem('email').value = 'invalid';
assert.equal(form.submit(), true, 'invalid email must block submission');
form.form.elements.namedItem('email').value = 'test@example.com';
form.form.elements.namedItem('fields.https').value = 'invalid';
assert.equal(form.submit(), true, 'invalid URL must block submission');
form.form.elements.namedItem('fields.https').value = 'https://example.com';
assert.equal(form.submit(), false, 'valid retry must be allowed');
assert.equal(form.form.elements.namedItem('fields.text').value, '+12025550123');
form.form.elements.namedItem('fields.text').name = 'wrong-mapping';
assert.equal(form.submit(), true, 'missing mappings must block submission instead of losing data');
form.cleanup();

console.log('Flodesk and Meta Pixel checks passed: six-field serialization, message mirror, provider config, validation, retry, pending/CAPTCHA guards, failure stages, success redirect, and exactly-once Lead.');
