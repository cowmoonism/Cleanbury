# Custom domain preparation

Status on 2026-12-14 (Pacific time). Preparation only. No DNS, billing, deployment,
indexing or forwarding changes. Never point the registered domain at the demo.

## Public baseline

Google Public DNS responses for cleanburycleaning.com, checked by record type.
A public resolver cannot list a full GoDaddy zone or prove mailbox availability.

| Name | Type | Observed |
| --- | --- | --- |
| @ | NS | ns67.domaincontrol.com and ns68.domaincontrol.com |
| @ | A | 15.197.148.33 and 3.33.130.190 |
| @ | AAAA, CAA, MX, TXT | No answers, including no visible SPF |
| www | CNAME | cleanburycleaning.com |
| crm | A, AAAA, CNAME | NXDOMAIN |
| _dmarc | TXT | DMARC quarantine, relaxed alignment, reporting configured |

DKIM selectors and the complete mail configuration are unverified. Keep
CleanburyCleaning@gmail.com. Do not create domain mailboxes or change nameservers,
MX, verification TXT, SPF, DKIM, DMARC, forwarding or unrelated records. Without
explicit MX, mail routing can fall back to the apex address. Confirm mail use
and any dependency on that fallback before replacing A records.

## Configuration boundaries

Use src/server/origins.ts. The deployment contract requires WEBSITE_BASE_URL
https://cleanburycleaning.com and both CRM_BASE_URL and AUTH_BASE_URL
https://crm.cleanburycleaning.com. This contract does not enable deployment.
The website address in CMS is read-only. Keep the CRM off public and preview hosts.
No wildcard trusted origins, domain cookies, forwarded-host URL generation or
credentialed cross-origin requests. Only the CRM origin may own privileged login,
invitation, recovery, MFA and session routes. Use host-only HttpOnly Secure cookies
with SameSite=Lax over TLS. Retain origin and Host validation and CSRF protection.
See [Better Auth security](https://better-auth.com/docs/reference/security).

Development and test share an exact loopback origin per instance. Staging is
disabled pending separate hosts, credentials, storage and access review. Static
https://cleanbury-preview.onrender.com remains independent with no staff routes,
intake or drafts. Keep demo noindex. Local pages use canonical, OG and WebPage
JSON-LD from validated origin and approved CMS paths. Draft metadata is noindex,
with no JSON-LD or sitemap. Robots disallows all. Enable indexing separately only
after testing approved public canonicals and sitemap, excluding staff, draft,
API, private media and preview URLs. Recheck the root and index.html alias.

## Future change window, only after written authorization

1. Approve production hosting, cost, legal copy and recovery plan. Create a separate
   production service. Test staff isolation, backups, monitoring, cookie security,
   authorization and TLS. Obtain exact service targets from its dashboard.
2. In GoDaddy Domain Portfolio select cleanburycleaning.com, DNS, DNS Records.
   Export the zone and capture current TTLs and forwarding privately. Compare
   against the table above. Stop on drift, unknown mail use or managed records.
3. For a future Render deployment add the apex to the **production** service
   first. Verify www redirects to the apex. Recheck [Render DNS targets](https://render.com/docs/configure-other-dns)
   at change time. With approval replace the conflicting pair of apex A records
   with one A @ to 216.24.57.1 if still required. Use an approved ALIAS/ANAME
   instead if supported. Do not combine target strategies. Review conflicting AAAA.
   Set www CNAME to the actual production service hostname. Never use the preview.
   See [GoDaddy A](https://www.godaddy.com/help/edit-an-a-record-19239) and
   [CNAME](https://www.godaddy.com/help/edit-a-cname-record-19237) editors.
4. Defer crm CNAME until a separate approved protected service exists. Point it
   only to that verified service. Never leave a dangling CNAME. No tunneling to the demo.
5. Verify authoritative and external DNS, certificate chains, HTTP to HTTPS,
   permanent www redirect preserving path/query, host allowlists, mail, anonymous
   CRM denial, metadata and monitoring. Keep the previous service available through
   DNS cache expiry. On failure restore the saved web records and TTLs, verify mail
   and TLS again, then remove unused provider mappings after propagation.

## Cost constraints

No new recurring charge for local tests. A static preview can stay within included
usage. [Render custom domains](https://render.com/docs/custom-domains) include
managed TLS, two Hobby domain slots and $0.25/month for each additional counted
domain. Check automatic redirect accounting, quotas and [pricing](https://render.com/pricing)
before adding any hostname. [Free web](https://render.com/docs/free) shares
750 hours per workspace/month, sleeps after 15 idle minutes and has cold starts.
Free Postgres expires after 30 days. This does not support the required production
durability or continuous dispatch worker. Budget compute, database, worker, storage,
backups, traffic and monitoring separately. Domain renewal remains with GoDaddy.
