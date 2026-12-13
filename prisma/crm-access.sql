-- Apply after the intake and identity grants as cb_migrate.
BEGIN;
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM cb_crm;
GRANT USAGE ON SCHEMA public TO cb_crm;
GRANT SELECT ON "Category","Service","ServicePrice","PackageComponent" TO cb_crm;
GRANT SELECT (id,name,role,enabled,"twoFactorEnabled") ON "User" TO cb_crm;
GRANT SELECT (id,"userId","verifiedAt","expiresAt","seenAt","createdAt") ON "Session" TO cb_crm;
GRANT SELECT (id,reference,"firstName","lastName",phone,email,street,unit,city,state,zip,"requestedCode","preferredDate","preferredStart","preferredEnd",comments,source,status,"customerId","propertyId","createdAt","updatedAt") ON "Lead" TO cb_crm;
GRANT INSERT (reference,"requestKey",digest,"firstName","lastName",phone,email,street,unit,city,state,zip,"requestedCode","preferredDate","preferredStart","preferredEnd",comments,source,"updatedAt"), UPDATE(status,"customerId","propertyId","updatedAt") ON "Lead" TO cb_crm;
GRANT SELECT, INSERT ("firstName","lastName",phone,email,"updatedAt"), UPDATE ("firstName","lastName",phone,email,"updatedAt","archivedAt") ON "Customer" TO cb_crm;
GRANT SELECT, INSERT ("customerId",street,unit,city,state,zip,"sizeSqFt",hvac,dryer,chimney,access,"updatedAt"), UPDATE (street,unit,city,state,zip,"sizeSqFt",hvac,dryer,chimney,access,"updatedAt") ON "Property" TO cb_crm;
GRANT SELECT, INSERT, UPDATE ("assigneeId","followUp") ON "LeadWork" TO cb_crm;
GRANT SELECT, INSERT (reference,"customerId","propertyId","leadId","updatedAt"), UPDATE(stage,"updatedAt") ON "Job" TO cb_crm;
GRANT SELECT, INSERT ON "JobLine","RecordNote" TO cb_crm;
GRANT SELECT, INSERT (actor,entity,target,action,"correlationId",success) ON "Activity" TO cb_crm;
COMMIT;
