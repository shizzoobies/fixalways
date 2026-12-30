# Independent directory and contractor preview

## Data boundaries

The branch omits Google Places records, backups and fetch scripts. Do not restore contact details, ranking, review counts or ratings from those files. This change does not erase Git history, prior deployments or other copies. The production analytics tag is separate from listing data.

Run `npm run records:refresh` with curl available to refresh the two [construction](https://www2.myfloridalicense.com/construction-industry/public-records/) and [electrical](https://www2.myfloridalicense.com/electrical-contractors/public-records/) license feeds. Review the dates and coverage diff before committing. No raw CSV is saved. The snapshot stores business names and license numbers grouped by city and trade, with a stable record ID. It includes selected active, unexpired CAC, CFC, CCC and EC business records only. Business name screening is heuristic. The city on file does not establish service coverage. Check the [state record](https://www.myfloridalicense.com/portalsearches/VerifyLicensee) before relying on status.

Keep website-confirmed businesses in src/data/direct.js with source and check date. Verify each city and phone independently. Check for duplicates against state records before adding a business. IDs are city and trade specific. Review ID changes and removed records against approved profiles before refreshing. Empty pages and sample profiles are excluded from the sitemap.

## Preview only

Use Node 24 for `npm test` and `npm run build`. Static Astro preview alone has no Pages functions. The Pages preview environment binds CLAIMS to fixalways-claims-preview. Schema lives in migrations/0001_contractors.sql. Only apply numbered migrations. No production database is configured. Use invented details and .test addresses on the preview. No billing, automatic email, owner login or automatic publication is enabled.

## Review dashboard

Open /admin/ on the preview branch hostname. Cloudflare Access limits this path to the designated reviewer. The Pages middleware checks the signed Access token, email, issuer, audience and host. All alternate hosts fail closed. Keep REVIEW_EMAIL, REVIEW_HOST, REVIEW_ISSUER and REVIEW_AUD in preview environment settings. The jose library verifies tokens using Cloudflare's rotating public keys. There is no local login bypass.

Select a ticket to see the independent directory record next to the private request and proposed public fields. Verify the business first. The premium checkbox is optional. A second confirmation is required to publish, decline, close a report or unpublish. The preview is publicly visible outside the admin area. Only publish invented test businesses in this environment. Closing a correction changes its status and does not edit the business.

## Contact sources

Run `npm run contacts:refresh` after refreshing state records. The [City of Tamarac](https://tamarac.gov/ActiveRegisteredContractors) links to its public JSON register. Match the exact state license and normalized registered business name, skip expired records and reject inconsistent or shared numbers. The business stays in its state-record city. Do not publish residential addresses, private review contacts or registration email addresses.

For src/data/business-sites.json, review the company's own HTTPS site. Require a matching business and published license number or a phone matching the current municipal registration. A domain alone is insufficient. Store the company page, date and match method per license. Recheck websites before extending dates. Entries older than 90 days are omitted on the next build. Website and registration changes need a fresh build and review. Entry totals can include the same business in several trades.

## CLI review

Use an authorized operator terminal. Set CLOUDFLARE_ACCOUNT_ID, a scoped CLOUDFLARE_API_TOKEN for D1 and REVIEWER in the environment. The CLI selects only fixalways-claims-preview. Never share a token, review notes or requester details. Keep local secrets in ignored .dev.vars. Use `node --env-file=.dev.vars scripts/review.mjs list` if loading from that file.

- Run `node scripts/review.mjs list` and `node scripts/review.mjs show ID` to inspect a request privately.
- Check for an existing profile. Confirm identity and authority through an independently sourced business number or control of an independently confirmed business domain. A license number, email typed into the form or submitted website alone is insufficient. Check public content, links, service area, rights and personal information separately.
- Run `node scripts/review.mjs approve ID callback` or use `domain` after verification. Free approval publishes only name, city, trade and contact information. Use `--premium` after the verification method only for a separately approved premium draft. For fictional test businesses only, the preview CLI supports `preview-test` as the method. Never publish fictional details on a real business.
- Run `node scripts/review.mjs decline ID` to reject a pending request. Duplicate pending requests from the same address for the same listing and kind preserve the first submission.
- A correction is a private report. Verify and fix the source separately, then use `node scripts/review.mjs resolve ID`. Never edit state-issued license information on a claimant’s say-so.
- Only one approved request can exist per listing. Review a proposed replacement fully before using `node scripts/review.mjs revoke OLD_ID` to unpublish the previous profile. Then approve the replacement. These two actions are separate and can leave a temporary gap.

Before a live release, review remaining copies of legacy data, contact coverage, the privacy notice, retention and review operations. Provision an isolated production database with numbered migrations only after authorization. Keep test submissions separate.
