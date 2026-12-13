-- Apply after all migrations as cb_migrate. No customer or lead access.
BEGIN;
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM cb_auth;
GRANT USAGE ON SCHEMA public TO cb_auth;
GRANT SELECT, INSERT, UPDATE ON "User","Account","StaffInvite" TO cb_auth;
GRANT SELECT, INSERT, UPDATE, DELETE ON "Session","Verification","TwoFactor","Throttle","SpentCode" TO cb_auth;
GRANT SELECT, INSERT (actor,target,action,success,"correlationId") ON "SecurityEvent" TO cb_auth;
COMMIT;
