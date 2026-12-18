# Cleanbury v2.1.0 | December 18, 2026

The [public site](https://cleanburycleaning.com/) and [Owner desk](https://cleanburycleaning.com/admin/crm/dashboard) share a Web process. The release applies to one MFA Owner with the existing linked technician profile, manual follow-ups and approved estimates. No payment, invoice delivery, outgoing customer messages, staff expansion or production CMS editor. Sanitizing stays unavailable. Retain approved service areas, warranty, discounts and prices, including the optional $279 Fresh Home Bundle.

## Revision and checks

| Protected PR | Merge | Main Actions |
| --- | --- | --- |
| [34 Website](https://github.com/cowmoonism/Cleanbury/pull/34) | `da1a1c2db6e715914e0755fbb4e10a2d40a17b1d` | [Passed](https://github.com/cowmoonism/Cleanbury/actions/runs/50302928147) |
| [35 Commercial orders](https://github.com/cowmoonism/Cleanbury/pull/35) | `a8ee544ab68a3f079319f0efc1e1a6248889d1ce` | [Passed](https://github.com/cowmoonism/Cleanbury/actions/runs/50304185769) |
| [36 Version alignment](https://github.com/cowmoonism/Cleanbury/pull/36) | `11dee190d5adf7c1555948b26ac58f0b782c5d17` | [Passed](https://github.com/cowmoonism/Cleanbury/actions/runs/50305617306) |

After 34, the updated 35 tree matched the reviewed candidate. PR 36 changed only the version, lockfile root metadata and changelog. The [release](https://github.com/cowmoonism/Cleanbury/releases/tag/v2.1.0) identifies the deployed Web commit. The unchanged delivery worker runs `4695aba9428f1a26d38e5569fc3d7249c1a0d06c`.

## Production evidence in UTC

- The 12:59 independent encrypted export passed checksum validation and an isolated PostgreSQL 17 restore. A 1.38-second local restore and rehearsal is not a full recovery time objective. Compared the 19-entry history, previous columns, 107 site revisions, publication 1, existing account and MFA, original submissions and outbox. There were no existing jobs or visits to validate against real historical orders.
- The isolated migration process verified role boundaries, eligibility and an empty pending queue. At 13:41 the ledger advanced from 19 to 21. Comparison preserved prior data in 47 business tables. The grant check counted 393 before and 402 after attribution access. All 12 existing pricing entries matched. Twelve new QUOTE revisions have no default amount. There were no pending editorial heads. No seed, manual client edits or destructive rollback.
- Web went live first at 13:45 with the new public layout off. All 32 legacy pages returned 200. Delivery readiness returned 204. The signed-out Dashboard redirected to login. At 13:47:55 the same SHA went live with the command below. No change to DNS, preview, delivery configuration or recurring plans. Auto-deployment and Blueprint synchronization remain off for production.

```sh
env OWNER_OPERATOR=enabled OWNER_DESK_SCOPE=manual CRM_V2=enabled WEBSITE_V2=enabled node --max-old-space-size=300 node_modules/next/dist/bin/next start -H 0.0.0.0 -p $PORT
```

- One synthetic mobile-width Chromium inquiry at 13:49 returned 200. Verified the unique Chimney Repair request, landing and form pages, campaign, consent, audit, one outbox event and one delivered attempt with a message ID. The Owner confirmed one message, MFA, the card, individual quote and available screens. The card showed the original submission, CTA and delivery status. No production test job or financial transaction. The isolated migration service was removed by 13:51. Its estimated prorated cost was under one cent. The recurring plan remains $21.50 per month before usage fees.
- The live audit covered 33 HTTPS pages, 30 indexable URLs, 1,129 internal links, 51 historical fragments, metadata, structured data and 54 identical assets. Privacy, terms and unavailable Sanitizing stay out of the sitemap. One file request timed out before a successful repeat. Lighthouse 13.8.0 reported mobile SEO 92 on the first home page run due to robots.txt. Direct validation passed and the two repeats scored 100. All other measured SEO scores were 100. This does not establish search engine inclusion. Tested the menu, gallery, pricing, phone mask, optional street, ZIP and selected service at 390 and 1440 CSS pixels. No physical mobile or assistive-technology certification.

## Isolated evidence and boundaries

On the exact Web revision, 23 synthetic submissions retained their original service identities through completion, including 16 manual price paths. A separate role-restricted rehearsal passed an individual repair estimate, adding a dryer service and materials, idempotent approval, reporting and review. The local build had 3 GiB available. The Web and delivery runtimes passed at 512 MiB each without OOM or restart. The two hosted Web builds completed on the existing plan. This does not demonstrate a build inside a 512 MiB process. No production load tests or live commercial transaction tests.

## Observation and follow-up

From 13:48:02 to 14:49:02 UTC, 62 consecutive one-minute samples returned expected health, delivery and form configuration responses. External p95 times were 486, 482 and 490 ms respectively. No HTTP 5xx in the monitoring windows or active alerts at the end. Peak sampled memory was 204.60 MiB for Web and 65.43 MiB for delivery. PostgreSQL CPU reached 12.01% of quota with two to four connections. The rolling instance count flagged Web changes for 14 samples including two turnover warnings. Series timestamps showed the two planned replacements, one stable final instance and one unchanged worker. No OOM or subsequent restart was observed. This is a limited observation window, not a capacity guarantee.

The Windows backup and health tasks remain scheduled. They depend on the PC being powered and connected. Preserve recovery material separately. See [rollback and recovery](DISASTER_RECOVERY.md) and the [Owner guide](OWNER_OPERATOR_WORKFLOW.md).

- After four hours, compare the active revisions, HTTP errors, latency, CPU, connections, memory, queue age and failed deliveries. Confirm the published site and Owner access.
- After 24 hours, verify the latest independent encrypted archive and checksum, alert delivery, pending follow-ups and any real inquiry-to-quote discrepancies. Avoid replaying the test.
- After seven days, review sustained usage, charges, rollbacks, pricing history and real-device feedback. Rehearse isolated recovery before expanding access. Obtain approval before changing resources.
