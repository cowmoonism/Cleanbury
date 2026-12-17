# 0007. Limited launch with a separate delivery process

Status update, December 2026. Accepted for the limited public website, Owner CRM and live website alerts. The earlier proposal, cost pause and bootstrap restrictions below describe the initial rehearsal. No expansion to other commercial features. See [release scope](../RELEASE_READINESS.md).

Original status: proposed for hosted acceptance, 2026-12-15. Implementation branch release/production-launch. Billing paused by owner.

Maintain one Next application on one HTTPS origin. Use /admin with server verification of one specific Owner, enrollment, MFA, role and object checks. No extra CRM hostname, CMS editing, private images, field execution, invoices, payment posting, administrative invitations or background consumers for those domains. Keep independent entity histories. Defer new internal work.

PostgreSQL is authoritative. Store each accepted request and its notification in one transaction. A separate single-process worker claims only eligible website events for its destination. Delivery failure does not change acceptance. The worker has no application, migration, auth or CRM connection. Verify the Telegram bot and private group manually before enabling. Outbound delivery cannot guarantee exactly-once receipt. Reconcile ambiguous responses manually. Old TEST and MOCK records remain isolated.

Use the paid Render sizing in [the runbook](../PRODUCTION_LAUNCH.md) only after the billing pause ends. The free preview and Windows demo remain separate. A shared region and small database constrain availability. This decision does not authorize spending, enable production, close open security gates or release v1.
