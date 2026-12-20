# Isolated acceptance and release gates

Run the normal build, npm run typecheck, npm run lint, npm run format:check, npm run test:domain, npm run test:site and npm run test:browser. The protected workflow also covers real local PostgreSQL, grants, intake rollback, staff, MFA, CMS, encrypted recovery and authentication. Never connect these tests to live services.

## Debug without collection

Run `node scripts/analytics-container.ts --check` and `npx --no-install playwright test analytics.spec --reporter=html` after building. Inspect the intercepted-synthetic-layer attachment for the durable receipt case. This is the only debug mode. There is no URL override, production console dump or debug_mode event. The fixture materializes the approved catalog entirely in memory and renders real V2 markup. The entire browser context is intercepted before navigation. All documents, API responses, images and scripts are local or aborted, even when their request URL uses the production hostname. A local observer replaces gtm.js and posts each layer entry to an intercepted sink. No requests reach Google, CRM or Telegram. Never remove the interceptor or add a network fallback.

| Check | Required result |
| --- | --- |
| New visitor, reject, reload, revoke | Zero Google requests before opt-in or after withdrawal. First-party decision only. No replay |
| Accept and restore | Four denied defaults before an analytics-only grant, one loader, one view per document |
| Preview, localhost, legal, unavailable service, admin, CMS, login, MFA, recovery, API, PDF | No Google requests. Test full navigation and a synthetic in-document change |
| Form | No automatic start or select, one trusted start per draft. Validate errors, reopen and receipt redisplay |
| Duplicate submission and lost response | One stored operation in the model. Same key on retry. No conversion on 400, 503, malformed or lost receipt. One after confirmed retry. No replay across consent |
| Blockers and failures | Denied cookies/storage, blocked script, unavailable GTM, failed collection and frame or module loss cannot stop intake |
| Gallery, phone, SMS, ZIP and bundle | Categories only, no address or link targets. All four coverage results. No default action interception |
| Acquisition | Organic home to service, Google Business Profile to service, simulated paid search home to pricing, simulated Facebook gallery and direct service. Preserve landing, CTA and source pages and approved campaigns |
| Browser accessibility | Chromium, Firefox, WebKit and mobile Chromium. Keyboard input, overflow, visible choices, modal behavior, axe rules and Windows visual baselines where supported |

## Local laboratory results

Nine analytics scenarios across four profiles passed. Full local browser run had 86 passes and two platform-specific visual skips. No synthetic contact, comment, ZIP, private path, arbitrary query, fragment, proof, operation key or receipt appeared in the inspected observer traffic. The observer is not the Google runtime.

Lighthouse used the loopback homepage with published-layout fixtures, external host resolution blocked and a local substitute for GTM. The baseline used the v2.1.0 script and no panel. The combined stylesheet removes one render-blocking request when the flag is enabled. Values below are medians of three mobile runs and a single desktop run per condition.

| Choice | Mobile performance / LCP ms | Desktop performance / LCP ms |
| --- | --- | --- |
| Baseline | 96 / 2706 | 100 / 489 |
| Pending | 98 / 2404 | 100 / 486 |
| Rejected | 96 / 2705 | 100 / 565 |
| Accepted with stub | 96 / 2779 | 100 / 485 |

CLS was zero. These directional results do not measure actual Google overhead or field Core Web Vitals. Verify mobile LCP and interaction latency before release. Automated accessibility checks do not certify compliance.

Before combining styles, three mobile runs per condition gave median performance / LCP ms of 98 / 2336 (baseline), 97 / 2554 (pending), 96 / 2781 (rejected), and 95 / 2856 (accepted stub). A second mock script request during the Lighthouse navigation probe followed pagehide and another pageshow. The isolated browser checks separately enforce one loader and one page view per granted document. Cross-tab withdrawal was also verified with two tabs in Chromium, Firefox and WebKit.

The initial GitHub runs rejected the valid synthetic PNG at tests/staff/field.mjs. FreshClam reported a successful update before the scanner socket was available, with a warning that the daemon missed notification. CI now probes the active engine using the application scanner before staff tests, requests a definition reload in that job's container only on failure and requires a successful scan. All upload assertions, signature-age limits and production code remain unchanged.

## Required before activation

Confirm container identity, import and consent order in the real workspace, inspect actual tag behavior with synthetic fields and collection blocked, including any automatic requests on withdrawal, page exit and returning visits. Inspect query, POST body, headers, redirects, cookies and destinations. Check dl, dr, dt, en, campaign fields, link_url, form_destination and every ep.* field. Reject any fragment, unexpected domain, contact, arbitrary field, identifier, history event, automatic form event or duplicate view. Verify storage expiry and deletion, page attribution, cookie continuity across documents and mobile performance with the reviewed vendor runtime. Never send test events to the production stream. Leave vendor and field checks NOT VERIFIED until supported by evidence. Require owner approval of the policy, separate protected merge, deployment, container publication and activation decisions.
