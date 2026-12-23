WITH t AS (SELECT oid, relname FROM pg_class WHERE relnamespace='public'::regnamespace AND relkind IN ('r','p','v','m','S','f')),
objects(name,definition) AS (
 SELECT 'table:'||relname,relname::text FROM t
 UNION ALL SELECT 'col:'||relname||'.'||attname,concat_ws('|',format_type(atttypid,atttypmod),attnotnull,attidentity,attgenerated,pg_get_expr(adbin,adrelid))
 FROM pg_attribute a JOIN t ON t.oid=a.attrelid LEFT JOIN pg_attrdef ad ON ad.adrelid=t.oid AND ad.adnum=a.attnum WHERE attnum>0 AND NOT attisdropped
 UNION ALL SELECT 'idx:'||indexname,indexdef FROM pg_indexes WHERE schemaname='public'
 UNION ALL SELECT 'con:'||t.relname||'.'||conname,pg_get_constraintdef(c.oid) FROM pg_constraint c JOIN t ON t.oid=conrelid
 UNION ALL SELECT 'trigger:'||relname||'.'||tgname, pg_get_triggerdef(g.oid) FROM pg_trigger g JOIN t ON t.oid=tgrelid WHERE NOT tgisinternal
 UNION ALL SELECT 'fn:'||oid::regprocedure::text,CASE
 WHEN oid='public.check_addition()'::regprocedure
 THEN replace(pg_get_functiondef(oid),prosrc,$1::text)
 ELSE pg_get_functiondef(oid) END FROM pg_proc WHERE pronamespace='public'::regnamespace
 UNION ALL SELECT 'enum:'||typname||'.'||enumsortorder,enumlabel FROM pg_type JOIN pg_enum ON enumtypid=pg_type.oid WHERE typnamespace='public'::regnamespace
)
SELECT md5(string_agg(name||'='||trim(regexp_replace(replace(definition,chr(13),''),'[[:space:]]+',' ','g')),chr(10) ORDER BY name COLLATE "C")) AS fingerprint,
 encode(sha256(convert_to(jsonb_agg(jsonb_build_array(name,definition)
 ORDER BY name COLLATE "C",definition COLLATE "C")::text,'UTF8')),'hex') AS strict
 FROM objects;
