# Independent directory and contractor preview

## Data boundaries

The branch omits Google Places records, backups and fetch scripts. Do not restore contact details, ranking, review counts or ratings from those files. This change does not erase Git history, prior deployments or other copies. The production analytics tag is separate from listing data.

Run `npm run records:refresh` with curl available to refresh the two [construction](https://www2.myfloridalicense.com/construction-industry/public-records/) and [electrical](https://www2.myfloridalicense.com/electrical-contractors/public-records/) license feeds. Review the dates and coverage diff before committing. No raw CSV is saved. The snapshot stores business names and license numbers grouped by city and trade, with a stable record ID. It includes selected active, unexpired CAC, CFC, CCC and EC business records only. Business name screening is heuristic. The city on file does not establish service coverage. Check the [state record](https://www.myfloridalicense.com/portalsearches/VerifyLicensee) before relying on status.

Keep website-confirmed businesses in src/data/direct.js with source and check date. Verify each city and phone independently. Check for duplicates against state records before adding a business. IDs are city and trade specific. Review ID changes and removed records against approved profiles before refreshing. Empty pages and sample profiles are excluded from the sitemap.

## Preview only

Use Node 24 for `npm test` and `npm run build`. Static Astro preview alone has no Pages functions. The Pages preview environment binds CLAIMS to fixalways-claims-preview. Schema lives in migrations/0001_contractors.sql. Only apply numbered migrations. No production database is configured. Use invented details and .test addresses on the preview. No billing, automatic email, owner login or automatic publication is enabled.

## Review

Use an authorized operator terminal. Set CLOUDFLARE_ACCOUNT_ID, a scoped CLOUDFLARE_API_TOKEN for D1 and REVIEWER in the environment. The CLI selects only fixalways-claims-preview. Never share a token, review notes or requester details. Keep local secrets in ignored .dev.vars. Use `node --env-file=.dev.vars scripts/review.mjs list` if loading from that file.

- Run `node scripts/review.mjs list` and `node scripts/review.mjs show ID` to inspect a request privately.
- Check for an existing profile. Confirm identity and authority through an independently sourced business number or control of an independently confirmed business domain. A license number, email typed into the form or submitted website alone is insufficient. Check public content, links, service area, rights and personal information separately.
- Run `node scripts/review.mjs approve ID callback` or use `domain` after verification. Free approval publishes only name, city, trade and contact information. Use `--premium` after the verification method only for a separately approved premium draft. For fictional test businesses only, the preview CLI supports `preview-test` as the method. Never publish fictional details on a real business.
- Run `node scripts/review.mjs decline ID` to reject a pending request. Duplicate pending requests from the same address for the same listing and kind preserve the first submission.
- A correction is a private report. Verify and fix the source separately, then use `node scripts/review.mjs resolve ID`. Never edit state-issued license information on a claimant’s say-so.
- Only one approved request can exist per listing. Review a proposed replacement fully before using `node scripts/review.mjs revoke OLD_ID` to unpublish the previous profile. Then approve the replacement. These two actions are separate and can leave a temporary gap.

Before a live release, review remaining copies of legacy data, contact coverage, the privacy notice, retention and review operations. Provision an isolated production database with numbered migrations only after authorization. Keep test submissions separate.
