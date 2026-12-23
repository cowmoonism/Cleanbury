WITH objects(k,a) AS (
 SELECT 'schema',nspacl FROM pg_namespace WHERE nspname='public'
 UNION ALL SELECT 'rel:'||relname,relacl FROM pg_class WHERE relnamespace='public'::regnamespace AND relkind IN ('r','v','p','S','m','f')
 UNION ALL SELECT 'col:'||relname||'.'||attname,attacl FROM pg_attribute JOIN pg_class ON attrelid=pg_class.oid WHERE relnamespace='public'::regnamespace AND attnum>0 AND NOT attisdropped
 UNION ALL SELECT 'fn:'||oid::regprocedure,coalesce(proacl,acldefault('f',proowner)) FROM pg_proc WHERE pronamespace='public'::regnamespace
 UNION ALL SELECT 'default:'||defaclobjtype::text||':'||(defaclnamespace=0)::text,defaclacl FROM pg_default_acl WHERE defaclrole=current_user::regrole AND defaclnamespace IN (0,'public'::regnamespace)
)
SELECT k,case when grantee=0 then 'PUBLIC' else pg_get_userbyid(grantee) end AS principal,privilege_type,is_grantable FROM objects CROSS JOIN LATERAL aclexplode(a)
WHERE grantee=0 OR pg_get_userbyid(grantee) IN ('cb_auth','cb_runtime','cb_crm','cb_cms','cb_worker','cb_backup')
