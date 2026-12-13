# ADR-0004. Website intake and delivery recovery

Accepted for local v0.8 development. Extends ADR-0003. The static demo must remain
incapable of submission. The configured application must acknowledge a committed
inquiry even during a provider outage.

Use the existing Next.js application, PostgreSQL and a separate process from the
same checkout. A request key lock and normalized digest bind one receipt to one
body. Write Lead, WebsiteSubmission, OutboxEvent and AuditEvent together. Rate
counters deliberately survive transaction failure. The immutable destination
binding prevents reinterpreting mocked work as a real test.

Widen uniqueness to lead, type and operation while retaining one original acceptance.
Leases keep database transactions short. A restricted worker receives only routing
fields. Acknowledgement is fenced by the lease token. A network timeout cannot
prove non-delivery, so trade automatic recovery for explicit Owner reconciliation
in that case. A verified provider refusal can be retried under a bounded policy.

Synchronous provider calls would couple the receipt to third-party availability.
An in-memory queue loses committed work across crashes. An external broker would
still require atomic handoff and additional operations. Reconsider only with
measured PostgreSQL contention or delivery latency. Monitor the oldest pending
event and exercise restore with the worker stopped before allowing real traffic.
