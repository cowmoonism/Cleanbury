# Inspect CRM Core locally

Keep this demo and the normal worker on MOCK. The [isolated Telegram test](TELEGRAM_INTEGRATION.md)
has already run once. It does not forward demo submissions or grant CRM access.

## Review v0.9 locally

Use branch feature/v0.9.0-scheduling-dispatch. For a prepared installation open
two PowerShell terminals in the checkout with Docker Desktop running.

```powershell
node scripts/demo.mjs start
```

```powershell
node scripts/demo.mjs worker success
```

For a first upgrade stop both processes, follow the backup procedure in [RUNBOOK](RUNBOOK.md),
rebuild, run `node scripts/demo.mjs upgrade` then `node scripts/demo.mjs dispatch` once.
The dispatch import is guarded by a transaction and its activity marker. It adds three
synthetic profiles, nine example jobs and seven visits. It never creates an identity.
Examples use the Eastern import date and next day. Return to the import date if needed.

1. [Sign in](http://127.0.0.1:17849/admin/login) using the existing Owner and MFA.
   In [Technicians](http://127.0.0.1:17849/admin/crm/technicians) review River, Taylor
   and Casey. Add an unavailable period to a free interval or change a future weekly
   shift. Blocking an occupied interval must identify the affected visit and roll back.
2. Open [Dispatch Center](http://127.0.0.1:17849/admin/crm/dispatch), review the daily
   lanes, week, month, upcoming view and filters. Use Schedule for an unscheduled job,
   or open [Jobs](http://127.0.0.1:17849/admin/crm/jobs) and choose Schedule visit.
3. On the import date choose River at 09:30 for 45 minutes. Expect a conflict.
   Retry at 15:30, using zero demo buffers. Verify the saved visit, then open Assign
   crew, deselect River, select Taylor and enter a reason. Reschedule to 16:00.
   Cancel with a reason and inspect visit and job history. The job remains.
4. For a separate field login use Owner > Team to invite field-demo@example.invalid
   as Technician. Open the corresponding ignored local mailbox privately on this
   workstation in a trusted editor. Use a separate browser profile for acceptance.

   ```powershell
   notepad.exe .local\mail\8e74e6a1001ce8893f746579e048f4b243309c6aba53fdf85767b42d2a71e123.json
   ```

   Accept the link, set a unique password, sign in and complete MFA enrollment.
   Back as Owner link that employee to River in Edit profile. Confirm the profile
   before granting access. In the employee profile open [My schedule](http://127.0.0.1:17849/admin/crm/schedule).
   Check the assigned visits, field steps, and denial of /admin/crm/jobs and
   /admin/crm/notifications. Use mobile emulation on the same workstation. No
   public tunnel, test credentials or bypass is needed. The isolated automated suite
   exercises this flow independently. Do not share the local invitation or MFA material.

## Existing v0.8 demo with MOCK

For an existing installation keep .local/crm-dev.json, .local/delivery-dev.json (when
present), the database volume and MFA material private. Stop this demo's web and
worker processes before updating. Start Docker Desktop and back up first. In PowerShell
run the following from the checkout. Upgrade resumes the identified local container,
deploys pending migrations and reapplies grants. Never repeat init, seed or invite
to upgrade an existing Owner.

```powershell
npm.cmd ci --strict-peer-deps
npm.cmd run build
node scripts/demo.mjs upgrade
node scripts/demo.mjs start
```

1. In another terminal run `node scripts/demo.mjs worker success`. For later restarts
   use just start and the worker command. Stop each foreground process with Ctrl+C.
2. [Sign in](http://127.0.0.1:17849/admin/login) with the existing Owner and current
   authenticator code. In a separate private window open [the site](http://127.0.0.1:17849/).
3. Open the quote form. Enter Website, website-demo@example.invalid, choose Fresh Home
   Bundle and check service consent. Send once. Copy the CB reference. No booking occurs.
4. In CRM open Leads, inspect the new website record and follow delivery status.
   Search [Notifications](http://127.0.0.1:17849/admin/crm/notifications) by reference.
   Refresh after processing. Check MOCK, Delivered and the first attempt.
5. With no other eligible work, stop the success worker. Submit a new synthetic request.
   Run `node scripts/demo.mjs worker temporary`. Watch RETRY_DUE, then automatic success.
   Stop that worker. Submit another request and run `node scripts/demo.mjs worker fail --once`.
   Review the rejection. As Owner choose Retry delivery and restart the success worker.
   Confirm both attempts and the recovery entry. Use ambiguous instead of fail to rehearse
   an unknown outcome. Reconcile before retrying. --once takes at most one eligible event.
   Do not run competing workers when demonstrating a particular simulated outcome.

Use a trusted local Windows account, Git, Node 24.19.0 with npm, Docker Desktop in
Linux container mode, a TOTP authenticator and a current browser. Start Docker Desktop.
The web application binds to 127.0.0.1 on port 17849. PostgreSQL 17 uses port 55432
on that same interface. Use a dedicated browser profile for the demo to isolate
loopback cookies from unrelated local apps. Keep both ports private. All data must be synthetic.

## First installation only

In PowerShell from a clean checkout of feature/v0.9.0-scheduling-dispatch, run

```powershell
npm.cmd ci --strict-peer-deps
npm.cmd run build
node scripts/demo.mjs init
node scripts/demo.mjs seed
node scripts/demo.mjs dispatch
node scripts/demo.mjs invite
node scripts/demo.mjs start
```

The initializer starts the digest-pinned cleanbury-crm-dev container, creates
cleanbury_dev and distinct database roles, deploys the versioned migrations and
grants, and loads the catalog. It refuses to overwrite .local/crm-dev.json. Do not
share this file, the Docker environment, .local/mail or browser history. Restrict
local filesystem and Docker access to the operator. No credentials belong in Git.

The optional seed command creates seven leads, three customers, three properties
and three jobs through the operational transaction service. It records Demo import
as actor without creating a staff identity. It skips a prior import and refuses
unrelated existing records. Skip it to inspect empty lists.

## First Owner and MFA

1. On this device open the local invitation file in a trusted editor.

   ```powershell
   notepad.exe .local\mail\8d908553a686ef0a505497c56515cf158ae94de10cf22f6f0c678f39cea3a3d5.json
   ```

2. Open its link privately in the local browser, including the fragment. Do not
   send it to anyone. Use owner@example.invalid, a synthetic display name and
   a unique password of 15–128 characters. This is an isolated mailbox. No email
   leaves the machine. The invitation expires after one hour and works once.
   If expired before acceptance, run the invite command again. A live invitation
   or an existing staff user blocks the initial bootstrap.
3. [Sign in](http://127.0.0.1:17849/admin/login). Select Set up authenticator,
   add the displayed key to the authenticator, store recovery codes privately
   and verify a new TOTP. Sign out and sign in with the next code to test MFA.
   Keep the only Owner's factor and recovery codes safe. See [recovery](AUTHENTICATION.md).
4. Open the [dashboard](http://127.0.0.1:17849/admin/crm/dashboard). Open a new lead,
   mark it contacted and qualified, then confirm the customer and property.
   Create a linked job later. Check the original address, job snapshot and history.
   Do not submit real contacts, addresses or credentials in notes.

## Restart and maintenance

Stop Next with Ctrl+C. The optional command `docker stop cleanbury-crm-dev`
stops only the demo database. Run `node scripts/demo.mjs start` to resume both.
After pulling reviewed updates, stop Next, rebuild and run `node scripts/demo.mjs upgrade`
before starting. Never reinitialize an existing database. If ports are busy or Docker
identity differs, investigate first. Do not remove containers or volumes to bypass
a guard. The service is local only and requires the terminal to remain open.

The [acceptance suite](TESTING.md) captures synthetic screens as the staff-ui
artifact in GitHub Actions. Its extra records and prices are isolated test fixtures.
Never use a demo database as the target of a destructive acceptance drill.

## Website acceptance

Open [Website CMS](http://127.0.0.1:17849/admin/crm/website) with the same
Owner session. Follow the [draft and rollback exercise](WEBSITE_CMS.md).
Use only synthetic images and content. Restore the earlier About revision after
the exercise. Do not change real prices or connect the worker to Telegram.
