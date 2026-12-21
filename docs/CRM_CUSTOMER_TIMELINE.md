# Customer notes and activity

This candidate extends R-07, R-08, R-12 and R-17 in local development and test. The hosted CRM allowlist remains closed to the timeline endpoint.

## Staff workflow

1. Open a customer, then Notes & Activity. Select Applies to before writing. Choose Customer for an instruction across locations or select one property, job, visit or lead. The source determines where the note follows the work. Category describes its subject.
2. Choose visibility. Office Only is the default. Select Operational Team only when an assigned technician needs this information. Financial and Management Only entries require Owner Only. Never include passwords, payment credentials, door codes, medical details or secrets.
3. Use Pin note for information that should stand out. Pinning a Follow-up note also marks the profile for follow-up until unpinned or archived. No external reminder is generated.
4. Use search, author name, category, service address, job and Eastern date to narrow the history. Notes only is the default. All activity includes operational changes and note actions. Archived notes keeps the archived text accessible to authorized office users. Load older entries follows the history beyond the first 25 rows.
5. Edit changes only your own new note. Edit history shows the author name, role, time, action and each saved text revision. Archive requires confirmation and clears any pin. Historical operational records, field reports, approval decisions and financial documents remain read-only here.

## Data and access

One TeamNote references exactly one source through a restricted foreign key. Lead conversion attaches an existing lead to a customer and property. The original note then appears in the customer projection by that edge. Contact details never determine membership. Lead-only pins remain on the lead and in the linked profile. Customer pins follow all locations. Migration 25 binds new property, job and visit notes to the current address version. A material change retains historical text and its original location but removes it from operational pins and technician results. Add a new instruction after rechecking the location. Property pins follow matching jobs and visits. Job pins follow visits of that job only. Visit pins stay within their appointment. The profile groups all permitted pins with source labels.

| Principal | Visible information | Changes |
| --- | --- | --- |
| Owner | All linked sources, including financial and management entries | Create, edit own, pin, unpin and archive |
| Administrator and Manager | Operational and office notes on authorized CRM records, including field review | Create, edit own, pin, unpin and archive own |
| Dispatcher | Office and team information on customer, lead, property and dispatch visit records. Full job details, field reports, owner-only and financial entries are excluded. | Same changes on authorized sources |
| Technician | Current open visit with active, unreleased assignment. Team-visible visit notes and applicable team pins only. The response omits CRM relationship IDs and financial history. | Create a Technician note and edit own visit note while assigned |
| Other, disabled, stale or missing MFA | Denied | Denied |

The private POST route verifies origin, host, account and MFA. The transaction rechecks session and live role under the staff lock. Source and assignment checks apply on every call, including retries. TeamNoteRevision is an append-only journal for the application role. Version one saves author, role, name, text and pin state. Only edits save additional text. A unique actor/request key plus a request digest handles retry. A stale version or changed retry conflicts. A client must refresh before applying a new decision. A note cannot change source or visibility in place. Archive an incorrect entry and add a corrected one.

The customer feed joins earlier Activity and RecordNote, lead submissions, contact outcomes and next steps, callback action notes, property access, visit dispatch text, technician report comments and recommendations, additions, financial event reasons and payment comments. Older system actions appear under All activity. Historical data retains the source's limitations. An existing actor ID may resolve to the current directory name. Missing role or author is shown as unrecorded. Older mutable access and dispatch fields show their current content and source update time. Earlier overwritten values cannot be recovered. The stored timeline uses UTC instants. Date boundaries and display use America/New_York. A timestamp and unique source key break paging ties.

The UI uses text rendering, private responses and no persistent browser storage for note bodies. The timeline is separate from document snapshots, approval panels, analytics and customer delivery. Input screening rejects familiar credential labels and long payment-number patterns. It cannot identify arbitrary secrets or redact pre-existing free text. Access review, appropriate data entry and the retention decisions in TD-019 remain necessary. Screens already displayed cannot be recalled after revocation.

## Migration, verification and fallback

Use the reviewed migration owner on an isolated, restorable test database. Apply 20261222010000_customer and the other candidate migrations in ledger order, regenerate the client and apply the matching scoped grants. The migration creates two tables with foreign keys, indexes and shape checks. No existing note rows are updated or copied. Only the local CRM service needs SELECT and INSERT on both new tables. The restricted launch grants revoke these permissions. Test access with the actual scoped roles.

Run npm run test:staff with the repository's isolated PostgreSQL and browser harness. tests/staff/timeline.mjs plugs into the CRM and field suites. It covers lead links, address isolation, staff audiences, assignment loss, replay, concurrent edits, pin lifecycle, restore and 108 historical comments sharing a timestamp. Review browser and document evidence separately. The standalone transaction probe on the local test database verified status filters, role projections, version conflicts, lead conversion and paging with rollback. It used an injected synthetic author name while that isolated database had no staff accounts. It does not establish live authentication or launch readiness.

For rollback stop the candidate writers, preserve the database and use only a compatible reviewed application and grants. Older code cannot display these notes. Reconcile important instructions privately before resuming dispatch. Never drop the journal or replay uncertain writes. Follow the separate finance and direct booking compatibility decisions before rolling back a combined release. Long histories, many linked records, the shared writer lock and per-visit pin requests need workload evidence under TD-018 and TD-022.
