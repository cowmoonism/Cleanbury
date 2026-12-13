# ADR-0002: Authentication candidate and security acceptance

## v0.6 implementation decision

Retain pinned Better Auth 1.7.30 for the controlled application candidate with
[Prisma adapter](https://better-auth.com/docs/adapters/prisma), [two-factor plugin](https://better-auth.com/docs/plugins/2fa)
and [versioned secrets](https://better-auth.com/docs/reference/options). Recheck
[advisories](https://github.com/better-auth/better-auth/security/advisories)
and the complete locked graph before every upgrade. Prefer provider functionality
over custom factors. Keep the outer assurance and replay checks because raw
account flags and native TOTP acceptance alone failed both original gates.

[Application verification](../TESTING.md) supersedes the experiment-only status
below for Prisma, persistent events and tested recovery scenarios. Retain the
original experiment as an independent regression gate. Production approval,
key retirement, distributed hardening and a phishing-resistant factor decision
remain open. Evaluate passkeys before enabling privileged live access.

## v0.5 owner decision

Better Auth is conditionally approved as the primary candidate. Final approval
requires integration with the actual application and Prisma Client and passing
all existing security regressions. The isolated native pg experiment remains
unchanged. See [ADR-0003](0003-database-foundation.md).

Status as of 2026-12-12. The revised experiment passed its MFA regression gates.
Better Auth with a Cleanbury policy layer is the proposed candidate for further
integration. The owner has yet to approve a production provider.
Scope: a single Cleanbury staff directory, initially three technicians. No tenant
or organization hierarchy is justified. This ADR does not authorize deployment.

## Candidates and trade-offs

| Candidate | Strengths | Cost and operational responsibility | Limits and recommendation |
|---|---|---|---|
| Better Auth 1.7.30, MIT, self-hosted | TypeScript, database sessions, direct Next integration, local control of identity data | No library subscription; Cleanbury owns patching, email, monitoring, backups, recovery and custom policy. No infrastructure quote approved | Lowest integration overhead, but accept only after security gates pass; not selected for production |
| Keycloak, Apache-2.0, self-hosted OIDC | Separate identity boundary and standard OIDC/SAML; independent of Next/Prisma versions | No software license charge; an additional service/database, upgrades, TLS, backups and recovery drills consume engineering time and hosting | Preferred self-hosted alternative to evaluate if Better Auth security gates fail. More operations for a small team; not yet integration-tested |
| Auth0, managed OIDC | Provider operates identity infrastructure; configurable MFA and management tooling | Recurring plan/usage charges and vendor availability dependency. Pricing page currently shows Essentials from $35/month for 500 MAU with Pro MFA; exact B2B/features/environment requirements need a quote | Preferred managed alternative if owner accepts recurring cost. Tenant policy, export/migration, Actions and log retention create lock-in beyond OIDC; not yet integration-tested |

Sources checked: [Keycloak repository/license](https://github.com/keycloak/keycloak),
[OIDC integration](https://www.keycloak.org/securing-apps/overview),
[Auth0 pricing](https://auth0.com/pricing). Costs exclude labor, email and tax;
neither an account nor subscription was created. A provider does not replace
Cleanbury role, object, audit or deactivation policy.

## Better Auth compatibility and maintenance

The installed npm metadata declares Next 14/15/16, React 18/19, Prisma and client
5/6/7, and pg 8 peer ranges. Our exact pins are Next 16.5.1, React 19.3.1, Prisma
CLI 7.10.1 and pg 8.23.1 on Node 24.19.0. Lockfile installation and npm ls are
compatible; zero reported npm advisories is not an application security guarantee.
The maintained [release stream](https://github.com/better-auth/better-auth/releases)
requires continuing review, not a one-time dependency choice.

The [Next adapter](https://better-auth.com/docs/integrations/next) mounts a standard
HTTP handler. This experiment calls that handler directly and deliberately does
not mount it in the production app. Official [Prisma adapter documentation](https://better-auth.com/docs/adapters/prisma)
uses Prisma 7 and says Prisma 8 is not yet supported. The experiment uses Better
Auth's native PostgreSQL adapter: **Prisma Client auth-adapter execution remains
NOT VERIFIED**. The separate Prisma migration probe is not evidence for that adapter.

## Native mechanisms versus Cleanbury policy

| Concern | Native capability exercised/configured | Cleanbury responsibility / boundary |
|---|---|---|
| Registration | email/password disableSignUp; no social/admin/organization plugin | Provision only via verified invitation; never expose test bootstrap helpers |
| Invitations | Organization invitations are membership features, not complete account provisioning | Single-tenant invitation table with hashed bearer token, intended mailbox, expiry, revoked/used state; transactional consume + identity + staff creation; technician role fixed by server |
| Sessions | DB-backed tokens, expiry, individual/global revocation; cache explicitly disabled | Every sensitive operation checks current enabled/role/assignment state, independent of UI or middleware |
| Cookies/CSRF | Secure, HttpOnly, SameSite=Lax; trusted origin allowlist | HTTPS deployment, proxy trust, response/cache policy and cookie domain verification in staging |
| MFA | TOTP enrollment/challenge and encrypted recovery material | Enforce MFA for privileged operations, reject replay, revoke sessions on enrollment/reset/disable, audit privileged recovery; do not rely only on an account-level flag |
| Password recovery | Expiring reset tokens, single use, session revocation option, redirect checks | Mock mail in tests; production delivery, rate policy, safe logs and operator recovery policy |
| Rate limits | Database-backed HTTP limits enabled explicitly in tests | Trust only proxy-overwritten client address; add account-based/concurrent abuse controls and rate-limit custom invitation endpoints |
| Authorization/admin | Framework is not a CRM object permission engine | Server deny-by-default role/action/object policies; no self-role assignment; separately audited grants/deactivation |
| Hooks/logging | Before/after and database hooks can extend behavior | Fail-closed transactional design and sanitized security events; never log request bodies, cookies, passwords, recovery codes or reset URLs |

References: [sessions](https://better-auth.com/docs/concepts/session-management),
[rate limits](https://better-auth.com/docs/concepts/rate-limit),
[MFA](https://better-auth.com/docs/plugins/2fa),
[hooks](https://better-auth.com/docs/concepts/hooks),
[password authentication](https://better-auth.com/docs/authentication/email-password).
Native rate limits apply to HTTP handlers, not direct auth.api invocations. The
experiment uses HTTP for attacker-controlled auth requests; direct getSession is
only used by the server authorization boundary.

## Schema and experiment

`experiments/auth/fixture.mjs` creates native user/account/session/verification,
MFA and rate-limit tables from the selected configuration, plus minimal staff,
invitation and synthetic job tables. No approved business schema is implied.
Invitation acceptance updates the unused/unexpired row and inserts the identity
within the same PostgreSQL transaction. Only possession of the token delivered
to the bound mock mailbox allows acceptance. Hashes, not invitation bearer tokens,
are persisted. Parallel acceptance is tested against the database, not a mock.

The bootstrap administrator and test passwords exist only in the test process.
The production bootstrap must be a separately audited, one-time owner procedure.
Tests never send mail or customer data. Auth material is not stored in screenshots
or committed fixtures. The acceptance suite remains a hard failure in the required
CI job if a security requirement fails; see [verification](../TESTING.md).

## Original findings at 38fc341

CI [48974801584](https://github.com/cowmoonism/Cleanbury/actions/runs/48974801584)
on 38fc341 ran the real PostgreSQL/handler suite: eight groups passed and two
security groups failed (node:test also counts the failed parent, hence 8 pass / 3
fail in its aggregate). No expected failure or continue-on-error masks them.

**AUTH-01 — P0: account-level MFA is not session-level proof.** Two sessions log
in before enrollment. Enrolling/verifying MFA rotates the current session but
leaves the other alive. Our simple custom authorize function checks the current
user.twoFactorEnabled flag and therefore grants that older session admin access
(200 instead of expected 401). This is an unsafe Cleanbury integration pattern,
not a claim that every Better Auth integration is vulnerable. A production design
must bind assurance to the particular session and atomically invalidate all
pre-factor/reset/disable sessions, including race cases. A flag-only guard is rejected.

**AUTH-02 — P0 against the stated acceptance requirement:** the same TOTP accepted
during enrollment was accepted in a distinct subsequent login challenge. The
pinned native plugin does not provide the required cross-challenge one-use evidence
in this test. This is an observed acceptance gap, not an assigned CVE or a claim
that a time window alone is an implementation bug. Resolving it requires a reviewed
upstream capability or atomic per-user time-step replay protection across workers,
with concurrency, clock-skew, rollback and recovery tests. Never patch node_modules.

## Remediation and decision

Commit bb0a2c1 passed the original denial assertions in both
[PR CI](https://github.com/cowmoonism/Cleanbury/actions/runs/49049534775)
and [push CI](https://github.com/cowmoonism/Cleanbury/actions/runs/49049531916).
All 11 scenario groups passed. The Node runner counts the enclosing test as a
twelfth pass. The following controls belong to Cleanbury's experiment.

- AUTH-01. Only a newly issued session returned by successful native verification
  can receive a verified_session row. The application withholds the native response
  until commit. Enrollment deletes other sessions in that transaction. Revoking
  the underlying session cascades to its assurance record. Each admin operation
  checks the live session, role, enabled state, MFA status and session proof.
- AUTH-02. PostgreSQL serializes grants per user. A unique keyed digest of user ID
  and code reserves that combination for 120 seconds, covering the pinned plugin's
  three 30-second windows. Reuse deletes the losing session and returns a generic
  denial without its cookie. Parallel verification must grant exactly one session.
  The [TOTP specification](https://www.rfc-editor.org/rfc/rfc6238#section-5.2)
  requires one-time acceptance even within a valid time step.
- The server restricts the handler to an explicit route list. It disallows device
  trust, self-service factor removal and arbitrary account updates. A separate
  verified admin can lock a synthetic account, remove factor material, invalidate
  pending challenges and revoke sessions in one transaction. Reopening access
  requires a separate identity review. The experiment has no public reset route.

Recommend keeping Better Auth for the next integration evaluation because the
required denials now have executable PostgreSQL evidence and the team can retain
the existing application boundary. Reject direct exposure of the raw handler.
Keycloak is the self-hosted fallback if maintaining custom assurance becomes too
costly. Auth0 is the managed alternative subject to the owner's budget decision.
Neither OIDC option has undergone these integration tests.

The experiment generates its replay key per fixture and shares it between handlers.
Deployment would require a shared protected key that survives restarts, rotation
with overlap, bounded expiry cleanup and tests across independent machines with
clock skew. The digest approach may reject a legitimately recurring six-digit
value during the retention period. Native session creation precedes the application
transaction. A failed grant never confers admin rights, but interrupted requests
may leave unverified sessions requiring cleanup. Verify crash recovery and native
schema migrations before any deployment. Never log or persist plaintext codes.

Password reset, single-use recovery code, revoked/expired/email-bound/concurrent
invitations, public/alternate signup denial, cookie attributes, rate limits,
individual/global revocation, server object checks and CSRF passed their covered
scenarios. Full real-world staff identity verification and reenrollment, distributed abuse
and the Prisma Client adapter remain NOT VERIFIED; they are not implied by those passes.

## Recovery, upgrade and production prerequisites

Lost-factor recovery must verify the employee through an approved independent
channel, require an authorized operator and record the decision. Password reset
alone must not remove MFA. Revoke all sessions and trusted-device grants on factor
reset or deactivation; reenroll and verify a factor before privileged access.
Recovery-code use is a security event; require reauthentication for grants/exports.
There is no production reset console or approved final recovery policy yet.

Pin coordinated auth packages, read release notes/advisories, generate and review
schema differences, rerun this entire negative suite on disposable PostgreSQL and
then test a staging migration/restore before promotion. Keep an immutable prior
build and expand/contract schema changes; never roll back by deleting identities.
Monitor security releases with Dependabot alerts and security updates. No automatic
production upgrades. On a critical finding, keep staff endpoints disabled and
evaluate an upstream fix or the OIDC alternative before asking the owner to select.

Open acceptance items include Prisma adapter integration, durable security audit,
production proxy/TLS configuration, distributed/account-level abuse tests, complete
recovery operations and independent security review. A successful PoC would still
not make these operational controls implemented.
