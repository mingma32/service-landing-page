# Khumbu Nuru lodge landing page

Next.js App Router landing page and Thank You page using TypeScript and Tailwind CSS 4. The opening hero is bilingual; remaining sections are in English.

## Local setup

Requires Node.js 22 or newer.

```bash
npm install
npm run dev
```

Open http://localhost:3000. For production:

```bash
npm run build
npm start
```

## Deploy to Vercel

1. Import `mingma32/service-landing-page` into Vercel.
2. Select the Next.js framework preset and the repository root as Root Directory.
3. Use `npm install` and `npm run build`; leave Output Directory at its default.
4. Set `NEXT_PUBLIC_SITE_URL` to your final production URL.
5. The Thank You page uses the local video at `public/videos/thank-you-message.mp4` with native controls and autoplay disabled.
6. Deploy. Future pushes to main can trigger automatic deployments when enabled in Vercel.

## Included

- `app/page.tsx`: landing page
- `app/thank-you/page.tsx`: demo acknowledgement, local thank-you video player, WhatsApp button
- `app/layout.tsx`: SEO and Open Graph metadata
- `app/globals.css`: responsive styles and Tailwind setup
- `components/`: reusable header, hero, problem, benefits, process, form and CTA components
- `public/logo.png`: supplied company logo

## Meta Pixel

Pixel `1160211983285499` is loaded globally by `app/layout.tsx`, before hydration. Each document queues one PageView, including direct visits to `/thank-you`. The noscript image covers visits with JavaScript disabled.

The consultation form records a pending Lead only after a submitted Flodesk form reaches its confirmed `success` stage. The Thank You page consumes that short-lived session marker once and queues Lead, so slow SDK loading survives the existing redirect. If session storage is unavailable, Lead is queued directly at confirmed success instead. Clicking Submit, validation failures, CAPTCHA challenges, HTTP errors, and opening or refreshing `/thank-you` without a pending confirmation do not trigger Lead. Document-level guards prevent repeated initialization, PageView, and Lead calls. Events target this Pixel specifically, and no form values are included. Browser tracking blockers can prevent delivery to Meta without affecting signup.

Run `node scripts/test-meta-pixel.mjs` for tracking checks. To check delivery, use Meta Events Manager's Test Events with a browser that allows Meta tracking and submit using an email you control. Confirm one PageView per document and one Lead after Flodesk success.

## Flodesk signup

The page now uses the official Flodesk embed for form `6ae5c2b4753c3852487971f7` and loads `https://assets.flodesk.com/universal.js` once. `components/FlodeskForm.tsx` initializes the exact form ID provided by the owner. No API key is needed or exposed. Signup requests are handled by Flodesk, including its CSRF, validation, CAPTCHA, double opt-in and assigned segments.

The existing site card and two-column desktop / single-column mobile layout style the native Flodesk controls. The embed always loads the form's currently published fields. All six fields are published. The first five are required; Anything You Want to Say is optional and accepts either a blank value or a written problem. Never hard-code Flodesk's obfuscated field names or CSRF values.

The old simulated redirect and all demo notices have been removed. A same-origin `/thank-you` redirect is performed only when Flodesk's native root enters its server-confirmed success stage after submission. Failed validation, network errors and CAPTCHA challenges do not trigger the site's success redirect. A short-lived session marker (timestamp only, no personal data) determines whether the Thank You page can show a received confirmation. Direct visits show neutral email instructions.

The form's Flodesk settings currently control double opt-in. Keep the workflow published and set its trigger to the segment assigned to this form. Website code cannot publish or inspect account-level workflows, assign unsaved draft fields, or verify actual email delivery. Existing subscribers may not re-enter a workflow, depending on Flodesk's settings. Test with an email address you control, complete opt-in, then check the subscriber record, segment and workflow activity in Flodesk.

In Flodesk, use a Thank You redirect of `https://service-landing-page-17fi.vercel.app/thank-you` without the old `?demo=1` query. The site's success-stage observer also keeps successful visitors on their current site's Thank You page.

### Latest HTML and six-field layout

The owner's updated raw HTML correctly maps Full Name to firstName, Active Email to email, WhatsApp Number to fields.9779800000000, Business Name to fields.nameOfYourBusiness, and Website/Facebook URL to fields.httpsYourwebsite. The optional message maps to fields.hotelProblem. Its visible textarea mirrors both written and empty values into the actual native Flodesk input.

`lib/flodesk-fields.ts` retains all six supplied field definitions. The live native embed remains authoritative for actual mappings and CSRF/anti-spam handling. If a published field is missing, its position is retained with a notice. A filled unmapped field blocks submission rather than losing the answer. Empty optional fields do not block mapped signups. The published message field is present and replaces the temporary control. The fallback is only used if a field is subsequently removed from the published Flodesk form.
