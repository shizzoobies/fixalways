# Independent directory and contractor preview

## Data boundaries

The branch omits Google Places records, backups and fetch scripts. Do not restore contact details, ranking, review counts or ratings from those files. This change does not erase Git history, prior deployments or other copies. The production analytics tag is separate from listing data.

Run `npm run records:refresh` with curl available to refresh the two [construction](https://www2.myfloridalicense.com/construction-industry/public-records/) and [electrical](https://www2.myfloridalicense.com/electrical-contractors/public-records/) license feeds. Review the dates and coverage diff before committing. No raw CSV is saved. The snapshot stores business names and license numbers grouped by city and trade, with a stable record ID. It includes selected active, unexpired CAC, CFC, CCC and EC business records only. Business name screening is heuristic. The city on file does not establish service coverage. Check the [state record](https://www.myfloridalicense.com/portalsearches/VerifyLicensee) before relying on status.

Keep website-confirmed businesses in src/data/direct.js with source and check date. Verify each city and phone independently. Check for duplicates against state records before adding a business. IDs are city and trade specific. Review ID changes and removed records against approved profiles before refreshing. Empty pages and sample profiles are excluded from the sitemap.

## Production and preview

Use Node 24 for `npm test` and `npm run build`. Static Astro preview alone has no Pages functions. The Pages preview environment binds CLAIMS to fixalways-claims-preview. Schema lives in migrations/0001_contractors.sql. Only apply numbered migrations. Production binds CLAIMS to fixalways-claims-production. Keep the two databases separate. Only fixalways.com and www.fixalways.com may submit production claims. Use invented details and .test addresses on the preview. No billing, automatic email, owner login or automatic publication is enabled.

## Place coverage

The place catalog retains existing slugs and adds [Florida municipalities](https://tigerweb.geo.census.gov/tigerwebmain/Files/bas27/tigerweb_bas27_incplace_fl.html), selected [Census-designated places](https://tigerweb.geo.census.gov/tigerwebmain/Files/acs25/tigerweb_acs25_cdp_fl.html) and postal communities. Avoid conflating same-name places. Keep centers.json in sync with known Census locations. Nearby suggestions are other pages with contact details within roughly 35 miles of a Census center, or selected adjacent communities where no center is available. They do not establish travel distance or coverage. Company service-area statements are marked separately.

## Review dashboard

Open https://fixalways.com/admin/ for live review. Use /admin/ on the preview branch hostname for tests. Cloudflare Access limits this path to the designated reviewer. The Pages middleware checks the signed Access token, email, issuer, audience and host. All alternate hosts fail closed. Keep REVIEW_EMAIL, REVIEW_HOST, REVIEW_ISSUER and REVIEW_AUD separate in each environment. Production uses the fixalways.com review host and a dedicated Access application. The jose library verifies tokens using Cloudflare's rotating public keys. There is no local login bypass.

Select a ticket to see the independent directory record next to the private request and proposed public fields. Verify the business first. The premium checkbox is optional. A second confirmation is required to publish, decline, close a report or unpublish. The preview is publicly visible outside the admin area. Only publish invented test businesses in this environment. Closing a correction changes its status and does not edit the business.

## Contact sources

Run `node scripts/alachua.mjs > ../alachua-review.json` to compare [Alachua County permit totals](https://www.arcgis.com/home/item.html?id=897058ec94ff4f9cb548ca666174cf49) since January 2024 with state business names within each trade. The script reads only grouped applicant company names and counts. An applicant might be a permitting service or a different company with the same name. Keep this review file outside the site. Never publish contacts or infer service areas from these candidates alone.

Check the company's own website for the exact Florida license or a matching business identity and location. Discard conflicting numbers and ambiguous identities. For an independently reviewed name and location match, use `evidence: "business"` tied to the current listing ID. Require explicit coverage on the company site before adding a service area.

Run `npm run contacts:refresh` after refreshing state records. The [City of Tamarac](https://tamarac.gov/ActiveRegisteredContractors) links to its public JSON register. Match the exact state license and normalized registered business name, skip expired records and reject inconsistent or shared numbers. The business stays in its state-record city. Do not publish residential addresses, private review contacts or registration email addresses.

For src/data/business-sites.json, review the company's own HTTPS site. Require a matching business and published license number or a phone matching the current municipal registration. A domain alone is insufficient. Store the company page, date and match method per license. Recheck websites before extending dates. Entries older than 90 days are omitted on the next build. Website and registration changes need a fresh build and review. Entry totals can include the same business in several trades.

## Additional municipal contacts

For the [City of Palm Coast](https://old.palmcoastgov.com/search/contractors), save fresh Active search results outside the repo as palm2000.html, palm3000.html, palm4000.html, palm4100.html, palm4500.html and palm7000.html (plumbing, electrical, both AC classes, mechanical and roofing). Run `node scripts/palm-coast.mjs path/to/exports` the same day. Check counts and date before committing. Require an exact license including leading zeros, normalized name, ACTIVE status and unexpired state license. Recheck any phone-dependent website entries if registrations change. Older Putnam County and Gainesville records serve only as leads. Confirm the number on the business's own site and corroborate the business and city or license before adding it.

The regional import takes local extracts outside the repository. Run `node scripts/regions.mjs path/to/list.jsonl path/to/brevard.json` with all selected sources after refreshing the state and Tamarac files. This replaces the regional snapshot. Do not refresh a source date without checking the original. Use the source dates in src/data/contacts.js when verifying a replacement.

- [Panama City Beach](https://www.pcbfl.gov/DocumentCenter/View/175/Active-Contractors-PDF) uses the July 1, 2026 active contractor report. Input JSON lines have key pcb, name, phone, license and page.
- Lee County [roofing](https://www.leefl.gov/dcd/rpts/Documents/ContractorLists/Roofing.pdf), [plumbing](https://www.leefl.gov/dcd/rpts/Documents/ContractorLists/Plumbing.pdf) and [electrical](https://www.leefl.gov/dcd/rpts/Documents/ContractorLists/Electrical.pdf) reports are from October and November 2025. Input JSON lines use leeRoof, leePlumb or leeElec as key, plus name, phone, license and city. Require the city as an extra check. Treat these numbers as older records until independently reconfirmed.
- [Brevard County](https://sites.brevardcounty.us/LCS/) is a partial sample of public search results. Input arrays contain name, phone, license, status and expires. Require active status and an unexpired license date.

Only the matched number, source key, record key, license and applicable page or expiry belong in the snapshot. Never include qualifier names, addresses, insurance data or email addresses. State license matches allow insignificant leading zeros. A published number does not mean a call was placed. For company sites, a unique business and matching city on the company's own site may also qualify after manual review. Bind these to both the business ID and license.

## CLI review

Use an authorized operator terminal. Set CLOUDFLARE_ACCOUNT_ID, a scoped CLOUDFLARE_API_TOKEN for D1 and REVIEWER in the environment. The CLI selects only fixalways-claims-preview. Never share a token, review notes or requester details. Keep local secrets in ignored .dev.vars. Use `node --env-file=.dev.vars scripts/review.mjs list` if loading from that file.

- Run `node scripts/review.mjs list` and `node scripts/review.mjs show ID` to inspect a request privately.
- Check for an existing profile. Confirm identity and authority through an independently sourced business number or control of an independently confirmed business domain. A license number, email typed into the form or submitted website alone is insufficient. Check public content, links, service area, rights and personal information separately.
- Run `node scripts/review.mjs approve ID callback` or use `domain` after verification. Free approval publishes only name, city, trade and contact information. Use `--premium` after the verification method only for a separately approved premium draft. For fictional test businesses only, the preview CLI supports `preview-test` as the method. Never publish fictional details on a real business.
- Run `node scripts/review.mjs decline ID` to reject a pending request. Duplicate pending requests from the same address for the same listing and kind preserve the first submission.
- A correction is a private report. Verify and fix the source separately, then use `node scripts/review.mjs resolve ID`. Never edit state-issued license information on a claimant’s say-so.
- Only one approved request can exist per listing. Review a proposed replacement fully before using `node scripts/review.mjs revoke OLD_ID` to unpublish the previous profile. Then approve the replacement. These two actions are separate and can leave a temporary gap.

Before a live release, review remaining copies of legacy data, contact coverage, the privacy notice, retention and review operations. Provision an isolated production database with numbered migrations only after authorization. Keep test submissions separate.
