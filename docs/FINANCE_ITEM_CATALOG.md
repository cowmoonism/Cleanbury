# Internal items and service revisions

Open Finance → Item catalog with the synthetic Owner. Search by name or SKU, narrow the category or type and check whether you are looking at active items or archived ones. The published services are read-only here. They originate from the active service and pricing records. The English descriptions in src/crm/items.ts describe the scope, without representing an inspection or additional work as completed.

Use **+ New catalog item** to add an internal service, product, material or approved charge. A category is a reusable text label. Enter a unit and description, choose the pricing model and optionally record SKU, cost, classification and an allowed service link. A fixed or starting price and a base price plus parts need a positive default. Quote, condition and parts/labor models leave the price unset until the operator has a scope. No tax determination follows from the classification. Confirm materials and quantities separately. Use the service picker for published work, particularly packages and restricted scopes.

Editing creates the next InvoiceItemRevision with the actor and time. The first and last revisions identify creator and last editor. Duplicate starts an independent entry. Archive hides the choice for future work. Restore creates another revision. Inspect History before changing a used item. A stale save requires a refresh. Existing documents keep their original line snapshots. A changed unit price in one invoice does not update the catalog. **Save to catalog** is explicit for a new custom line, within the same transaction as the draft.

All writes require a current Owner session in the local scope. The server checks type, amounts, service link, text and expected version. Sanitizing and EnviroCON are held in the public and private selection paths. Text screening cannot infer the intent of arbitrary paraphrases. The operator remains responsible for scope. Do not turn an internal entry into a substitute package or a new public offering. There is no CMS publication, analytics export or delivery triggered by item maintenance.

## Acceptance examples

The local journey includes a synthetic connector, a vent clamp and a quote with no default. The settlement regression creates a $3.99 material, uses 1.5 units, changes the default to $5, archives and restores the item. The saved document retains $5.99. A stale edit and a new bill containing the archived revision are rejected. The service projection before and after is equal.
