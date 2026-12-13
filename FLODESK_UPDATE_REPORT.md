# Flodesk integration update

Branch: `codex/update-flodesk-consultation`. Production has not been deployed.

## Changes

- Replaced the old form with the supplied inline embed for `6b1e69efcaba4518ea96cb51` and its submission endpoint.
- Mapped all six fields exactly as supplied, including the message textarea's underlying named input. Preserved honeypot and provider CAPTCHA handling.
- Retained existing page content, labels, button text, colours, responsive form grid, and typography. Updated the placeholder CSS hook to remove an obsolete form ID.
- Centralized form ID/endpoint and removed the unused duplicate `lib/FlodeskForm.tsx` implementation and stale README mappings.
- Kept Meta Pixel `1160211983285499`, PageView and existing Lead deduplication unchanged. Saved the pending Lead before the site's success-only redirect. Disabled the embed's separate automatic redirect locally to avoid a race.
- Added SDK readiness/mapping checks, pending-submit guards and slow-request feedback using the repository's previously unused form implementation.
- Added jsdom as a development dependency, generated the previously missing npm lockfile, expanded integration checks, and ignored generated TypeScript build metadata.

## Verification

- Production build and TypeScript check passed.
- 22 phone normalization cases passed.
- Integration checks passed for all six serialized names/values, empty/written message mirroring, honeypot, provider settings, missing mappings, invalid values, retry, duplicate-submit/CAPTCHA guards, failure stages, confirmed-success redirect, and exactly one Lead. These success/failure tests simulate provider stages without creating subscribers.
- Browser validation passed for required fields and invalid email, phone and URL. Errors stayed on the form.
- Browser layouts checked at 390px and 1440px: one/two form columns respectively, without horizontal document overflow.
- Chrome's Meta Ads Data Advisor detected the existing Pixel as active on the built page.
- The owner completed the live form and CAPTCHA. The local preview redirected to `http://localhost:3002/thank-you` and displayed the confirmed receipt message.
- Verified the active subscriber in the new Flodesk account, with source “Form opt-in” and membership in “Free Consultation Lead”. All six submitted values were present: first name/full name, email, WhatsApp number, business name, Website/Facebook URL, and business challenge. Personal test values are intentionally omitted from this repository report.
- The tested local Thank You document's observed resource inventory contained exactly one Meta `Lead` request and one `PageView` request for Pixel `1160211983285499`. After refreshing it, the new document contained zero Lead requests and one PageView. This confirms browser emission and refresh deduplication; Meta Events Manager processing was not independently inspected.
- Subscriber analytics showed zero delivered emails at inspection. Workflow publishing and actual inbox delivery are separate account-level checks, not evidence of a field-mapping failure.

## Configuration and release

- The supplied Flodesk HTML requires Website/Facebook URL. It remains required; making it optional needs an updated Flodesk configuration/embed.
- No Flodesk API key or environment variable is used by this integration. Existing `NEXT_PUBLIC_SITE_URL` should be `https://service-landing-page-17fi.vercel.app` for metadata. The checkout has no Vercel project link or authenticated CLI, so remote environment values have not been inspected.
- On the production domain, the relative success redirect `/thank-you` resolves to the requested production URL. Local tests stay local to verify session-based tracking.
- Domain and DNS settings were not changed. No push, merge, or deployment has been performed.

## Prepared release steps (require owner approval before production)

1. Push `codex/update-flodesk-consultation` to GitHub, and open a draft pull request against the existing production branch. Review the integration diff and this report.
2. Confirm the existing Vercel project is linked to this repository and inspect `NEXT_PUBLIC_SITE_URL`. Keep the existing project/domain configuration and Pixel unchanged.
3. Check the Vercel preview, if branch previews are enabled. The six mappings, `Lead` event name, Pixel ID and `/thank-you` path remain unchanged between local and production, preserving existing event/path-based custom conversion compatibility. Existing Meta conversion rules were not edited or independently inspected.
4. Only after explicit owner deployment approval, merge into the production branch or deploy through the existing Vercel project. A production-branch push/merge may trigger automatic deployment.
5. Verify production form loading, successful submission, receipt in Flodesk, and Meta tracking after release. Keep the previous Vercel deployment available for rollback.
