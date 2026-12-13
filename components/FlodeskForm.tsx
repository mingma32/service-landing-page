"use client";

import { useEffect, useRef, useState } from "react";
import { normalizeWhatsAppNumber } from "@/lib/phone";
import { FLODESK_FORM_ID, FLODESK_FORM_ENDPOINT, identifySignupField, SIGNUP_FIELDS } from "@/lib/flodesk-fields";
import formHtml from "@/lib/flodesk-embed.json";
import { recordConsultationSuccess } from "@/lib/meta-pixel";

const FORM_ID = FLODESK_FORM_ID;
const CONTAINER_ID = `fd-form-${FORM_ID}`;
const SDK_URL = "https://assets.flodesk.com/universal.mjs";
const BUTTON_LABEL = "Get Free Consultation";
export const RECEIPT_KEY = "khumbu-flodesk-confirmed-at";

type FlodeskFunction = ((command: string, options: Record<string, unknown>) => void) & { q?: unknown[][] };
declare global { interface Window { fd?: FlodeskFunction; FlodeskObject?: string; } }
let sdkPromise: Promise<void> | undefined;

function loadSdk(): Promise<void> {
  if (window.fd && !window.fd.q) return Promise.resolve();
  if (sdkPromise) return sdkPromise;
  sdkPromise = new Promise<void>((resolve, reject) => {
    if (!window.fd) {
      const queue = ((...args: unknown[]) => { queue.q?.push(args); }) as FlodeskFunction;
      queue.q = [];
      window.fd = queue;
    }
    window.FlodeskObject = "fd";
    const script = document.createElement("script");
    // Match the official embed's module loader and cache version. A cached
    // bootstrap can otherwise reference old form-handler chunks.
    script.type = "module";
    script.src = `${SDK_URL}?v=${Math.floor(Date.now() / (120 * 1000)) * 60}`;
    script.async = true;
    script.dataset.flodeskSdk = "true";
    script.onload = () => resolve();
    script.onerror = () => { script.remove(); sdkPromise = undefined; reject(new Error("Flodesk could not load.")); };
    document.head.appendChild(script);
  });
  return sdkPromise;
}

// Keep Flodesk's actual fields, mapped names, CSRF token and anti-spam fields.
// Only visible customer fields receive the website's presentation and constraints.
function styleFields(container: HTMLElement) {
  container.querySelectorAll<HTMLElement>(".fd-form-group").forEach(group => {
    if (group.dataset.lodgeField || getComputedStyle(group).display === "none") return;
    const input = group.querySelector<HTMLInputElement>("input:not([type=hidden])");
    const label = group.querySelector<HTMLLabelElement>("label");
    if (!input || !label) return;
    const field = SIGNUP_FIELDS.find(item => item.sourceName === input.name)?.key ?? identifySignupField(label.innerText);
    if (!field) return;
    group.dataset.lodgeField = field;
    // Let the existing site grid size the visible controls. The new provider
    // template's field class otherwise caps each grid cell at half its width.
    group.classList.remove(`ff-${FORM_ID}__field`);
    const definition = SIGNUP_FIELDS.find(item => item.key === field);
    if (definition) label.textContent = definition.label;
    // Preserve provider constraints: the supplied form currently requires URL.
    input.required = input.required || (definition?.required ?? false);
    group.dataset.lodgeRequired = String(input.required);
    const placeholders: Record<string, string> = { name: "Your full name", email: "you@example.com", phone: "+977 98XXXXXXXX", business: "Your lodge or hotel name", url: "https://", message: "Tell us about your billing or booking challenges…" };
    input.placeholder = placeholders[field];
    input.maxLength = 255;
    if (field === "email") { input.type = "email"; input.autocomplete = "email"; }
    if (field === "phone") { input.type = "tel"; input.autocomplete = "tel"; input.inputMode = "tel"; input.removeAttribute("pattern"); }
    if (field === "name") input.autocomplete = "name";
    if (field === "business") input.autocomplete = "organization";
    if (field === "url") input.type = "url";
    if (field === "message") {
      // Flodesk stores custom values as text and serializes its own input controls.
      // A visible textarea mirrors into that mapped input, without changing its name.
      const textarea = document.createElement("textarea");
      textarea.id = `${input.id}-message`;
      textarea.placeholder = placeholders.message;
      textarea.rows = 3;
      textarea.maxLength = input.maxLength;
      textarea.value = input.value;
      textarea.addEventListener("input", () => {
        input.value = textarea.value;
        input.dispatchEvent(new Event("input", { bubbles: true }));
      });
      input.type = "hidden";
      label.htmlFor = textarea.id;
      group.appendChild(textarea);
    }
  });
}

function hasCompleteForm(container: HTMLElement) {
  const form = container.querySelector<HTMLFormElement>('[data-ff-el="form"]');
  return form?.action === FLODESK_FORM_ENDPOINT && SIGNUP_FIELDS.every(field =>
    container.querySelector<HTMLInputElement>(`[data-lodge-field="${field.key}"] input`)?.name === field.sourceName
  );
}

export default function FlodeskForm() {
  const container = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  const [attempt, setAttempt] = useState(0);
  const [submissionStatus, setSubmissionStatus] = useState("");

  useEffect(() => {
    const element = container.current;
    if (!element) return;
    let cancelled = false;
    let submitted = false;
    let redirecting = false;
    let inFlight = false;
    let slowSubmission: number | undefined;
    setState("loading");
    setSubmissionStatus("");
    // Owner-supplied embed, with its success redirect delegated to the observer
    // below so the tracking receipt is saved before navigation.
    element.innerHTML = formHtml;
    styleFields(element);
    element.removeAttribute(`data-ff-${FORM_ID}-rendered`);
    const timeout = window.setTimeout(() => { if (!cancelled) setState("error"); }, 60000);

    const observer = new MutationObserver(() => {
      if (cancelled) return;
      styleFields(element);
      const root = element.querySelector<HTMLElement>('[data-ff-el="root"]');
      const form = element.querySelector<HTMLFormElement>('[data-ff-el="form"]');
      const button = element.querySelector<HTMLButtonElement>('[data-ff-el="submit"]');
      const initialized = root?.dataset.ffHandleStatus === "initialized";
      const complete = hasCompleteForm(element);
      if (initialized && complete) {
        clearTimeout(timeout);
        setState("ready");
      }
      if (initialized && !complete) {
        clearTimeout(timeout);
        setState("error");
      }
      if (button) {
        // Flodesk owns the request and disables this button while it is pending.
        // Also guard Enter/programmatic submits in the capture listener below.
        const verifying = form?.classList.contains("fd-has-captcha");
        const pending = button.disabled || verifying;
        const caption = button.querySelector('[data-draw-element="editable"]') ?? button;
        const label = pending ? "Sending…" : BUTTON_LABEL;
        if (caption.textContent !== label) caption.textContent = label;
        if (form?.getAttribute("aria-busy") !== String(Boolean(pending))) form?.setAttribute("aria-busy", String(Boolean(pending)));
        if (pending && !inFlight) {
          inFlight = true;
          setSubmissionStatus("Sending your details securely…");
          slowSubmission = window.setTimeout(() => {
            if (!cancelled && inFlight && !form?.classList.contains("fd-has-captcha")) setSubmissionStatus("This is taking longer than expected. Please keep this page open and check your inbox before submitting again.");
          }, 35000);
        }
        if (verifying) setSubmissionStatus("Complete the quick verification to finish.");
        if (!pending && inFlight) {
          inFlight = false;
          clearTimeout(slowSubmission);
          if (root?.dataset.ffStage !== "success") {
            setSubmissionStatus("Your submission could not be confirmed. Review any field errors, check your connection, and try again.");
          }
        }
      }
      // This stage is set by Flodesk only after its server accepts the signup.
      // Validation failures, HTTP errors and captcha verification never redirect.
      if (submitted && !redirecting && root?.dataset.ffStage === "success") {
        redirecting = true;
        recordConsultationSuccess();
        try { sessionStorage.setItem(RECEIPT_KEY, String(Date.now())); } catch { /* Storage is optional. */ }
        window.location.assign("/thank-you");
      }
    });
    observer.observe(element, { childList: true, subtree: true, attributes: true, attributeFilter: ["data-ff-stage", "data-ff-handle-status", "disabled", "class"] });

    const validate = (event: Event) => {
      const form = event.target;
      if (!(form instanceof HTMLFormElement)) return;
      const root = element.querySelector<HTMLElement>('[data-ff-el="root"]');
      if (redirecting || inFlight || form.querySelector<HTMLButtonElement>('[data-ff-el="submit"]')?.disabled || form.classList.contains("fd-has-captcha")) {
        event.preventDefault();
        event.stopImmediatePropagation();
        return;
      }
      if (root?.dataset.ffHandleStatus !== "initialized" || !hasCompleteForm(element)) {
        event.preventDefault();
        event.stopImmediatePropagation();
        setState("error");
        return;
      }
      setSubmissionStatus("");
      const visible = Array.from(form.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>("[data-lodge-field] input:not([type=hidden]), [data-lodge-field] textarea"));
      let firstInvalid: HTMLElement | undefined;
      visible.forEach(input => {
        const group = input.closest<HTMLElement>("[data-lodge-field]")!;
        group.querySelector(".lodge-field-error")?.remove();
        input.removeAttribute("aria-describedby");
        input.setAttribute("aria-invalid", "false");
        let message = "";
        if (input.required && !input.value.trim()) message = "Please complete this field.";
        else if (group.dataset.lodgeField === "phone") {
          const normalized = normalizeWhatsAppNumber(input.value);
          if (!normalized) message = "Enter a phone number with 7–15 digits, for example +977 9846701009.";
          else if (input.value !== normalized) {
            input.value = normalized;
            input.dispatchEvent(new Event("input", { bubbles: true }));
          }
        }
        else if (group.dataset.lodgeField === "name" && input.value.trim().length < 2) message = "Enter your full name.";
        else if (input.value && !input.validity.valid) message = group.dataset.lodgeField === "url" ? "Enter a complete website or Facebook URL starting with https://." : group.dataset.lodgeField === "email" ? "Enter a valid email address." : "Please enter a valid value.";
        if (message) {
          const error = document.createElement("p");
          error.className = "lodge-field-error";
          error.id = `${input.id}-error`;
          error.setAttribute("role", "alert");
          error.textContent = message;
          group.appendChild(error);
          input.setAttribute("aria-invalid", "true");
          input.setAttribute("aria-describedby", error.id);
          firstInvalid ??= input;
        }
      });
      if (firstInvalid) {
        event.preventDefault();
        event.stopImmediatePropagation();
        firstInvalid.focus();
        return;
      }
      submitted = true;
    };
    element.addEventListener("submit", validate, true);

    loadSdk().then(() => {
      if (cancelled) return;
      window.fd?.("form:handle", {
        formId: FORM_ID,
        rootEl: `#${CONTAINER_ID} .ff-${FORM_ID}`,
        callback: (error?: unknown) => { if (error && !cancelled) setState("error"); },
      });
    }).catch(() => { if (!cancelled) setState("error"); });

    return () => {
      cancelled = true;
      clearTimeout(timeout);
      clearTimeout(slowSubmission);
      observer.disconnect();
      element.removeEventListener("submit", validate, true);
    };
  }, [attempt]);

  return <>
    {state === "loading" && <p className="flodesk-loading" role="status">Loading the secure signup form…</p>}
    {state === "error" && <div className="flodesk-load-error" role="alert"><p>The signup form couldn’t load. Please check your connection and try again.</p><button type="button" className="text-link" onClick={() => setAttempt(value => value + 1)}>Try again</button></div>}
    <div id={CONTAINER_ID} ref={container} className="flodesk-mount" aria-label="Free checklist and demo signup" />
    {submissionStatus && <p className="flodesk-loading" role="status" aria-live="polite">{submissionStatus}</p>}
    <noscript><p>Please enable JavaScript to use this signup form.</p></noscript>
  </>;
}
