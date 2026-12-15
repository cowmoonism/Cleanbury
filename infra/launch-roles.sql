-- Run once as a role administrator using psql on the private network.
-- cb_migrate must already own the empty database. Never paste passwords into SQL.
\set ON_ERROR_STOP on
BEGIN;
DO $$ BEGIN
 IF current_database() <> 'cleanbury_production' OR NOT EXISTS (
  SELECT FROM pg_stat_ssl WHERE pid=pg_backend_pid() AND ssl
 ) OR EXISTS (SELECT FROM pg_tables WHERE schemaname='public') OR
 NOT EXISTS (SELECT FROM pg_database WHERE datname=current_database() AND pg_get_userbyid(datdba)='cb_migrate')
 THEN RAISE EXCEPTION 'Expected an empty private TLS installation'; END IF;
END $$;
REVOKE ALL ON DATABASE cleanbury_production FROM PUBLIC;
CREATE ROLE cb_runtime LOGIN NOINHERIT CONNECTION LIMIT 10;
CREATE ROLE cb_auth LOGIN NOINHERIT CONNECTION LIMIT 7;
CREATE ROLE cb_crm LOGIN NOINHERIT CONNECTION LIMIT 5;
CREATE ROLE cb_worker LOGIN NOINHERIT CONNECTION LIMIT 3;
CREATE ROLE cb_cms NOLOGIN NOINHERIT;
CREATE ROLE cb_backup NOLOGIN NOINHERIT;
GRANT CONNECT ON DATABASE cleanbury_production TO cb_runtime, cb_auth, cb_crm, cb_worker;
SET LOCAL password_encryption = 'scram-sha-256';
\password cb_runtime
\password cb_auth
\password cb_crm
\password cb_worker
COMMIT;
