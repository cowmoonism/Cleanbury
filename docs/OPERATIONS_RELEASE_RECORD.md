# Operations release record

This file defines the release boundary. The package version identifies the candidate. Deployment is established separately by a running Web commit, the corresponding annotated release and the redacted operational record.

The source baseline is 779d084, based on Website 2.1.0 at 11dee19. Web and delivery deploy independently. Initial read-only inspection found the existing Worker at 4695aba and auto-deploy off for both. Keep that Worker if the scoped delivery contract passes. Marketing PR 38 is independent.

Require successful checks and resolved threads on PR 39, one hour of synthetic Operations traffic with cooldown, business acceptance, a fresh encrypted restore and Prisma rehearsal, an exact privilege comparison, recovery rehearsal and a quiet cutover. Compare original columns, immutable IDs, role boundaries, catalog and active work. Keep privileged migration credentials away from runtime services.

The private release file records the actual gate decisions, post-deploy Owner checks, a single controlled lead, delivery evidence, hourly observations, export and follow-ups. Do not tag on merge alone. Any gap in integrity, access, delivery or availability must be resolved before declaring commercial availability. See [Operations](CRM_OPERATIONS_V220.md).
