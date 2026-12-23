# Estimate form and CRM 2.0 compatibility

Revision 2 · December 17, 2026 · R-04, R-05 and R-17

**Offline contract passed for 33 journeys.** The route checks the filename against the foundation manifest. The gallery and both legal pages fail that check when submitted directly. Their links now open the form on `/services.html?estimate=1`. The actual form page is recorded as `services.html`. The original referring page is not recorded. The gallery can add `service=duct` or `service=dryer` and the visitor can change the selection. A direct `?estimate=1` on any of the three unsupported pages leaves the form closed.

## Route results

Each direct journey passed with its own filename, without a leading slash, query or fragment. The test chooses the existing general inquiry code `other` when no specific service is preselected. Empty selections require a choice. The informational treatment route does not preselect or offer the restricted service.

| Entry route | Initial selection or navigation | Handler result |
|---|---|---|
| / | Choose a service | 200 with index.html |
| /services.html | Choose a service | 200 |
| /pricing.html | Choose a service | 200 |
| /service-areas.html | Choose a service | 200 |
| /faq.html | Choose a service | 200 |
| /about.html | Choose a service | 200 |
| /before-after.html | Open Services, optional gallery selection | 400 direct, 200 via Services |
| /privacy | Open Services | 400 direct, 200 via Services |
| /terms | Open Services | 400 direct, 200 via Services |
| /air-duct-cleaning.html | duct | 200 |
| /residential-air-duct-cleaning.html | residential-duct | 200 |
| /commercial-air-duct-cleaning.html | commercial-duct | 200 |
| /air-duct-deodorizing.html | deodorize | 200 |
| /air-duct-repair.html | duct-repair | 200 |
| /air-duct-sanitizing.html | Choose an available service | 200 with other, 400 for sanitize |
| /dryer-vent-cleaning.html | dryer | 200 |
| /dryer-vent-deep-cleaning.html | deep | 200 |
| /dryer-vent-repair.html | dryer-repair | 200 |
| /dryer-vent-installation.html | dryer-install | 200 |
| /dryer-vent-bird-guard-installation.html | bird-guard | 200 |
| /fresh-home-bundle.html | fresh-home | 200 |
| /chimney-cleaning.html | chimney | 200 |
| /chimney-inspection.html | inspection | 200 |
| /chimney-camera-inspection.html | camera | 200 |
| /fireplace-cleaning.html | fireplace | 200 |
| /chimney-repair.html | chimney-repair | 200 |
| /chimney-cap-replacement.html | cap | 200 |
| /chimney-waterproofing.html | waterproof | 200 |
| /hvac-cleaning.html | hvac | 200 |
| /blower-motor-cleaning.html | blower | 200 |
| /evaporator-coil-cleaning.html | coil | 200 |
| /hvac-filter-replacement.html | filter | 200 |
| /uv-light-installation.html | uv | 200 |

## Verified behavior

- The public configuration handler returned the 23 available service codes and names from the initialized catalog plus the existing `other` inquiry. The bundle is one package with duct and dryer components. The form submits one `requestedCode`, without prices. The held code is absent from the selector and configuration. The handler rejects it even if manually supplied.
- The browser submits the selected code, nonblank `firstName` (80 characters), optional `lastName` (80), at least one valid contact, optional `street` (160) before required five-digit `zip`, optional `comments` (2,000), boolean `consent`, exactly empty `company` and `page`. Phone accepts up to 32 characters including formatting and optional US +1, with server normalization to +1 and ten digits. Email allows up to 254 characters. A ZIP can supply a state hint. It does not prove eligibility. The server supplies source `website`, consent version `service-request-v2` and receipt time.
- Only `utm_source`, `utm_medium`, `utm_campaign`, `utm_term` and `utm_content` are read. The form maps them to camel case. Letters and digits in ASCII, spaces, underscores, periods and hyphens pass up to 100 characters per value. The three estimate links carry these values to Services. Ordinary navigation has no cross-page tracking. Never put personal details in campaign parameters.
- Browser cases cover autofill-style population without input events, whole-number insertion, sequential +1 typing, phone only, email only, address and surname omission, a multiline comment, invalid contact, invalid campaign values, a nonempty honeypot, duplicate submit, close and reopen while busy, completion while closed, and an explicit service change after an error. The browser model holds one request in memory. Refreshing or leaving the page discards the retry state.
- `/?estimate=1&simulate=retry` interrupts before simulated acceptance. `simulate=lost` loses the response after simulated acceptance. An unchanged retry reuses the key and recovers the original preview. `simulate=proof` forces a verification refresh. Editing the submitted body starts a new sample. All three modes affect the first valid attempt only.
- Handler cases cover missing or invalid proof, signature and age limits, origin, host, content type, body size, forged fields, invalid codes, field lengths, consent, honeypot, invalid keys, closed intake, throttling and failed writes. Same key and normalized payload return the original reference, including after proof renewal. A changed page or service with the same key returns 409. The fixture counted one website submission, outbox entry and audit entry per new accepted record, with no extra entries on replay or conflict.

## Reproduction and boundaries

Run from the full repository with Node 24. The second command also requires the locked Playwright dependency and Chromium. Neither command requires a running server.

```sh
node prototypes/website-v2/backend-contract.mjs
node prototypes/website-v2/backend-contract.mjs --browser
```

The first command derives test cases from rendered routes. The second captures the in-memory payload and UUID produced by the actual form on all 33 journeys in a touch-enabled Chromium viewport. Browser requests are intercepted and fulfilled from local files and generated markup. A disposable worker starts with an empty environment. It loads the repository's `src/app/api/leads/route.ts`, `src/server/lead.ts`, `launch.ts` and `catalog.ts`, plus ZIP data and `docs/foundation-baseline.json`. Node import hooks substitute an in-memory database adapter, handle Next's server-only marker and supply the JSON import attribute. Public-mode settings and a random signing key exist only in the worker. Request objects go directly to the handlers. There is no HTTP client, database connection, CRM session, worker delivery or production inquiry.

**NOT VERIFIED** against hosted configuration, live service activation, actual PostgreSQL locking, rollback, durable replay, rate counters, notification delivery, physical keyboards, OS clipboard, device autofill or assistive technology. The clock advances between cases for the process budget. The database adapter simulates a rejected quota and an unavailable write. These checks do not establish burst capacity or transaction durability. The handoff archive excludes private server sources. Use a repository checkout to rerun the handler tests.

## Changes required for a future integration

1. Keep the three real navigation links. No source allowlist expansion is required. Preserve the approved CMS projection and held-service exclusion. Retrieve the current same-origin `GET /api/leads` configuration without credentials or caching. Fail closed for unavailable configuration, missing verification or unavailable codes. Reconcile selected codes with active services on refresh.
2. Replace the isolated preview in the approved web application with the reviewed transport. Keep preview code disconnected. Wait at least 1.5 seconds after proof issuance, refresh before one hour, and send the current proof in `X-Request-Proof`. Keep same-origin browser checks, query-free `POST /api/leads`, exact `application/json`, 16,384-byte limit and UUID v4 `Idempotency-Key`. Preserve service contact consent, server validation, rate limits and redacted logs. Add the optional surname to the application adapter.
3. Keep the same key and payload through a timeout or lost response. Require explicit confirmation before starting a separate request after an ambiguous result. Handle 400 with correction, 403 with verification renewal, 404 with disabled intake, 409 with reconciliation, 413/415 with payload review and 429 with Retry-After. Treat 5xx, timeouts and malformed receipts as unresolved. A successful response requires the expected reference and acknowledges only an inquiry.
4. Before any separately approved rollout, rerun concurrent replay, atomic lead and outbox rollback, notification failure, authorization, CRM display and source checks on disposable infrastructure with synthetic inputs and mock delivery. Verify mobile Safari and Android Chrome on physical devices. Keep the reviewed prior web version available for rollback without touching stored leads or outbox state.
