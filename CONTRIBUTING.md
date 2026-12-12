# Contributing

Read AGENTS.md and the current tasks first. Use a small feature/fix branch from main;
no permanent develop branch is needed for the current team. Use Conventional Commits.
Preserve approved visual direction, business facts and historical baseline.

Keep customer information, credentials, the private business brief and local exports
outside Git. Run checks from README, stage intended files, repeat the tracked-file
secret scan, and inspect `git diff --cached` before committing. Report real failures.

Open a PR with the concrete behavior/problem, scope, checks run, limitations and any
debt/decision references. Merge through a PR after CI passes and conversations are
resolved. Required independent approvals are zero during solo development. Revisit
when the team grows. Production deployment requires separate owner approval.
