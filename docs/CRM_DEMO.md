# Inspect CRM Core locally

Use a trusted local Windows account, Git, Node 24.19.0 with npm, Docker Desktop in
Linux container mode, a TOTP authenticator and a current browser. Start Docker Desktop.
The web application binds to 127.0.0.1 on port 17849. PostgreSQL 17 uses port 55432
on that same interface. Use a dedicated browser profile for the demo to isolate
loopback cookies from unrelated local apps. Keep both ports private. All data must be synthetic.

## First installation only

In PowerShell from a clean checkout of feature/v0.7.0-crm-core, run

```powershell
npm.cmd ci --strict-peer-deps
npm.cmd run build
node scripts/demo.mjs init
node scripts/demo.mjs seed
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
