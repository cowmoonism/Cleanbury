# v0.2 technical audit

Audit date: 2026-12-11. Scope: all 33 supplied files, parsed page structures/content,
shared CSS and JavaScript, local references and secret signatures. This is a source
audit with verification limits, not a production security/accessibility certification.

## Inventory and preservation

30 root HTML pages, `assets/styles.css` (13,808 characters), `assets/main.js` (1,022
characters), and README.txt. No package manager files, dependencies, build pipeline,
tests, backend, database, auth, uploads, runtime configuration or CI were supplied.
Graphics are inline SVG; font stack is Inter/Arial/Helvetica/sans-serif with no supplied
Inter font file. No external script/style runtime dependencies were observed.

Original file hashes: [baseline-manifest.json](baseline-manifest.json).
Baseline commit: `3c4711c71b5b9f3511cb1344ca72c8939c756a40`. Git 2.54.0.windows.1 was
available; no local repository existed. Public remote was empty (`git ls-remote`
returned no refs; GitHub API size 0). Existing visibility was retained.

## Navigation and forms

- 701 local href/src references across 30 pages resolve, including SVG symbol fragments.
  Duplicate IDs and required shared-script DOM element checks pass.
- Every page has the same estimate dialog and menu. The form collects name, phone,
  optional email, ZIP, service and optional comment. Labels wrap their fields; ZIP
  has a five-digit pattern, email uses the email input type.
- `assets/main.js` prevents submit and writes a browser-only preview through textContent.
  No request, lead persistence, availability lookup, server validation, notifications,
  rate limit or consent record exists. The UI expressly labels this prototype behavior.
- Services can be preselected from data-service buttons; menu uses aria-expanded.
  Shared JavaScript assumes all expected nodes always exist and is compressed onto one line.
- Full headers, footers, dialog, service options, SVG symbols and prices are duplicated
  across pages. Editing service options/prices consistently is error prone (TD-002/003).

## Accessibility and responsive source review

- English document language, viewport, main landmark, wrapped form labels, dialog,
  status region, menu label, close label, focus-visible CSS and reduced-motion handling exist.
- `about.html`, `faq.html`, `pricing.html` and `service-areas.html` have no h1 (TD-004).
- Dialog lacks aria-labelledby/aria-label associating an accessible name (TD-005).
  Heading text alone does not name the dialog. No skip-to-main link is present.
- CSS focus-visible rule omits textarea. Browser defaults may still show focus;
  keyboard visibility requires manual verification. Color contrast has not been measured.
- CSS breakpoints at 1050, 800, 720 and 480 pixels, grid changes, mobile menu/bar,
  safe-area padding and viewport-relative dialog sizing exist. This is source evidence
  only; overflow, zoom, focus trapping/return and touch targets are NOT VERIFIED.
- The initial sandboxed localhost server timed out; a loopback server outside the
  sandbox then enabled browser smoke checks. Homepage screenshot reviewed at desktop
  and 390x844; form preview, Escape close and mobile menu/navigation worked. Services
  page at 320x740 had scrollWidth=clientWidth=305 (viewport 320, scrollbar 15).
  This does not establish full responsive or accessibility conformance. See TESTING.md.

## Content, business and SEO

- Supplied phone/email/address/hours and four service hubs are consistent with owner
  instructions in inspected content. Hub copy asks customers to confirm availability.
- Main prices match $220/$99/$119/$279 and bundle savings $40 ($319 combined).
  Additional-service prices match supplied master instructions. Full scope validation
  was compared with both pages of the supplied brief; no material price/policy conflict
  was found. The brief's final publication confirmations remain open (B-01, B-03, B-07, B-09).
- 30-day warranty and discount eligibility align with the brief; legal/product-label
  verification remains required. Copy unchanged. No customer reviews or job photo gallery supplied.
- All 30 pages have titles, descriptions and viewport metadata; no canonical link,
  Open Graph metadata, structured data, sitemap.xml or robots.txt supplied (TD-006).
  No final domain is approved, so canonical URLs must not be invented.
- No favicon supplied; the browser's implicit /favicon.ico request returned 404 during
  local smoke testing (TD-006). Other observed page/CSS/JS requests returned 200.
- FAQ contains warranty/exclusions copy but no standalone privacy policy or terms page.
  Location-specific landing pages are missing. Several extra-service pages use generic
  quote content: do not turn this into fabricated scope or low-quality location pages.
- Source lowercases SVG attributes such as viewbox/preserveaspectratio and gradient tag
  names; HTML parsing may normalize foreign-content names. This is not established as
  a rendering defect. Rendered SVG behavior remains part of browser verification.

## Security and maintainability

- Signature scan over all original text found no private keys, GitHub tokens, AWS access
  keys, Telegram tokens or suspicious quoted credential assignments. This is limited
  pattern coverage, not proof of absence. Email strings were the supplied public business
  email and form placeholder `jane@email.com`; no customer dataset was observed.
- No eval, innerHTML insertion, external JS or actual data transmission in shared script.
  textContent avoids interpreting the echoed form values as HTML.
- No deployment config exists to verify HTTPS, CSP, HSTS, cache rules or response headers.
  Client-side validation cannot protect a future server. Inline style attributes/SVG
  styling require a considered CSP migration rather than blindly disabling protections.
- No supplied test coverage, dependency lockfiles or measurable Core Web Vitals baseline.
  Compression/minification makes review harder; avoid an unapproved rewrite now.
- Public repository requires continuing secret/private-data review before every push.
  No license/asset provenance information supplied; owner must confirm rights.

## Added controls

.gitignore/.gitattributes, baseline tag/hashes, limited tracked-file secret scan, local
link/fragment/DOM-contract checks, JavaScript syntax CI and documented debt/requirements.
Original site files remain byte-for-byte unchanged. Known defects are recorded, not
claimed remediated. The initial CI scope intentionally does not imply production readiness.
