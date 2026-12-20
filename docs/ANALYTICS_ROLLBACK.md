# Rollback and incident response

This document does not authorize a live change. No database or schema migration is involved.

1. Before an approved release record the web revision, previous flag state, saved GTM version, stream settings and reviewer. Keep the fallback website build available. A draft can simply remain unpublished.
2. If personal data, duplicate events, unauthorized tags, pre-consent traffic, broken intake or material performance problems appear, pause rollout immediately. With production authority remove MARKETING_ANALYTICS or set it to disabled on Web only and redeploy the reviewed revision. No Worker, preview, DNS or database changes. Existing tabs may retain their loaded script until withdrawal or document exit.
3. Under separate tag publishing authority restore the previously reviewed GTM version if required. Restore approved stream settings from the recorded baseline only after reviewing effects on other users. Never overwrite unrelated workspace changes. Existing requests and collected data cannot be recalled by switching off code.
4. On new documents verify no analytics markup, scripts, cookies being set or Google requests. Check public GET, headers, sitemap, navigation, phone and SMS links and estimate opening. Verify the protected routes remain excluded. No production submissions or test alerts without approval.
5. Record time window, release versions, affected event categories and aggregate counts without copying sensitive payloads. Escalate suspected disclosure to the owner for containment, access review, deletion assessment and applicable notice decisions. Retest the isolated matrix, obtain renewed owner approval and release through the protected workflow before re-enabling.
