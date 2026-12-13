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

The consultation form uses the owner-supplied inline embed for form `6b1e69efcaba4518ea96cb51`, with Flodesk's official `form:handle` module SDK. The checked-in embed is `lib/flodesk-embed.json`. Existing card styles, labels, placeholders, button text, desktop grid and mobile layout are retained.

| Website field | Flodesk name |
| --- | --- |
| Full Name | `firstName` |
| Active Email | `email` |
| WhatsApp Number | `fields.text` |
| Business Name | `fields.whatYouDoYourBusiness` |
| Website or Facebook URL | `fields.https` |
| Anything You Want to Say | `fields.tellUsAboutYourBillingOrBookingChallenge` |

The message textarea mirrors written and empty values into the provider's named input. The supplied configuration requires the first five fields, including Website/Facebook URL; message is optional. To make URL optional, first remove its required setting in Flodesk and provide a fresh embed. The site does not bypass provider validation.

Flodesk handles submission to `https://form.flodesk.com/forms/6b1e69efcaba4518ea96cb51/submit`, including its anti-spam checks and CAPTCHA. All six exact mappings and the endpoint are checked before submitting; missing fields fail closed. Native hidden controls are preserved. The SDK loads once and exposes a retry if loading fails. Pending requests and CAPTCHA block additional submissions.

The embed's local onSuccess setting is changed to message mode so the existing site observer is the only redirect owner. It saves the receipt and pending Meta Lead before navigating to `/thank-you`, which resolves to `https://service-landing-page-17fi.vercel.app/thank-you` on production. Failed validation, request errors, and CAPTCHA never trigger that redirect or a Lead. Existing Meta bootstrap, Pixel ID `1160211983285499`, PageView, and Thank You Lead deduplication remain in place. The embedded Flodesk tracking configuration has no second pixel.

No Flodesk API key or environment variable is used. Keep `NEXT_PUBLIC_SITE_URL=https://service-landing-page-17fi.vercel.app` in Vercel for existing SEO metadata; no DNS or domain update is needed. Remote Vercel settings require account access to inspect; this checkout has no Vercel project link or authenticated CLI.

Run `node scripts/test-meta-pixel.mjs`, `node scripts/test-phone.mjs`, `npm run typecheck`, and `npm run build`. The jsdom checks exercise the real component against the supplied embed without creating subscribers. Real submission tests can create a subscriber and trigger configured emails. CAPTCHA must be completed by a person. Account-level subscriber values, segment/workflow activity, and email delivery should be confirmed in Flodesk after a successful live test.
