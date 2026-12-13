# Active staff permissions and ownership

Deny by default in src/server/staff/policy.ts and handler.ts. All six roles
require a live enabled account and session-specific MFA. Public flows only
authenticate, initiate recovery, redeem a bound link or complete a challenge.

| Role | Overview, own profile, password and own sessions | Event history | Directory, invitations and role or status changes | Reset another factor | Future scope, currently denied |
|---|---|---|---|---|---|
| Owner | Yes | All | Other users of all roles | Yes | Authorized management and ownership |
| Administrator | Yes | Own actor | Manager, Dispatcher, Technician and Accountant only | No | Delegated operations |
| Manager | Yes | Own actor | No | No | Customers, properties, leads, jobs and estimates |
| Dispatcher | Yes | Own actor | No | No | Scheduling, assignments and necessary contacts |
| Technician | Yes | Own actor | No | No | Assigned work, own updates, expenses and reports |
| Accountant | Yes | Own actor | No | No | Authorized financial records with minimal customer data |

No CRM data grants. No user deletion, self role change, self deactivation or
self factor reset. Both existing and proposed roles must be manageable. A shared
transaction lock serializes management with acceptance. SQL additionally rejects a
last active Owner downgrade. Changes invalidate target sessions, verification
records and outstanding invitations issued by that user. Individual session
revocation is scoped by actor and session ID. A page link never grants authority.

B-06 must confirm Owner-to-Owner delegation, administrator scope, the MFA
requirement for all staff, operator identity proof and emergency recovery.
Before enabling CRM implement resource-specific decisions, field selection and
cross-object denial tests for each role, including reassignment and concurrency.
