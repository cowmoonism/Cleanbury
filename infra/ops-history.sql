WITH status AS (
 SELECT c.id, CASE WHEN c.state='Completed' THEN 'completed'
 WHEN c.state<>'Cancelled' THEN 'active'
 WHEN l.id IS NULL THEN 'missing'
 WHEN NOT EXISTS(SELECT FROM "OutboxEvent" o WHERE o.operation=c.operation::text AND o.type='lead.followup' AND o."leadId"=l.id)
 AND EXISTS(SELECT FROM "Activity" a JOIN "RecordNote" n ON n."activityId"=a.id
 WHERE a.entity='leads' AND a.target=l.id AND a.success AND a.actor=c.actor AND n.body LIKE 'Cancel callback %'
 AND n.body LIKE '%'||to_char(c.due AT TIME ZONE 'America/New_York','YYYY-MM-DD')||'%') THEN 'manualEvidence'
 WHEN l.status='CONVERTED' AND EXISTS(SELECT FROM "OutboxEvent" o WHERE o.operation=c.operation::text AND o.type='lead.followup' AND o."leadId"=l.id) THEN 'likelyConversion'
 WHEN NOT EXISTS (SELECT FROM "Activity" a WHERE a.target=l.id) THEN 'missing'
 ELSE 'undetermined' END AS reason FROM "Callback" c LEFT JOIN "Lead" l ON l.id=c."leadId"
)
SELECT coalesce(json_object_agg(reason,n),'{}'::json) AS counts FROM (SELECT reason,count(*) n FROM status GROUP BY reason) c;
