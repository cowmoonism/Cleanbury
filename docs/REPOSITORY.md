# Repository bootstrap and operational evidence

Target: https://github.com/cowmoonism/Cleanbury (the supplied /settings URL identifies
this repository). Inspection date 2026-12-11. Git 2.54.0.windows.1; no existing local
repository. Public GitHub remote was empty before bootstrap. Visibility was already
public and was not changed. No existing commits/files were overwritten or force-pushed.

## Baseline verified

- Branch `main`, commit `3c4711c71b5b9f3511cb1344ca72c8939c756a40`.
- Annotated tag `v0.2.0`, tag object `56344fa4f1139e57d30f26d28c1c9041f7eed6a4`,
  peeled commit matches main.
- Executed `git push -u origin main`, `git push origin refs/tags/v0.2.0` and
  `git ls-remote origin`; remote refs matched the local baseline.
- 33 original files plus .gitignore/.gitattributes; original HTML/CSS/JS/README bytes
  preserved. The internal brief/master attachment and machine-local tools are not published.

Authentication uses Git Credential Manager's secure device flow/OS credential storage.
Several accounts exist; a repository-local credential username selects `cowmoonism`.
No credentials are in Git remote URLs, tracked files or logs. Authenticated GitHub API
confirmed admin/push permissions. No passwords or access tokens were requested in chat.

## Development workflow and CI

Audit branch: `feature/v0.3.0-project-audit`; review through a PR into main. No permanent
develop branch is justified. v0.3.0 is a review candidate, not a production release tag.
CI runs on push/PR/manual dispatch: Python static integrity and selected secret patterns,
then JavaScript syntax. Job/check name: `static-integrity`. Official checkout v6.1.0 and
setup-python v6.3.0 actions are pinned to verified full commit SHA values; token is
read-only and checkout does not persist credentials. No deployment or secret access.

Remote audit branch was verified at `7019d543359db56c295d44d58256b7cd7a0796d8`.
[PR #1](https://github.com/cowmoonism/Cleanbury/pull/1) is open into main; it is not merged.
Both push and pull-request CI completed successfully for that commit:
[push run](https://github.com/cowmoonism/Cleanbury/actions/runs/48937947506) and
[PR run](https://github.com/cowmoonism/Cleanbury/actions/runs/48937949391).
The check name `static-integrity` was observed from GitHub Actions app ID 15368.
The final chat report supplies the latest follow-up commit/CI identity to avoid a
self-referential commit hash inside the same commit.

## Security settings

Read-only verification after CI: native secret scanning and push protection enabled;
no main branch protection; dependency vulnerability alerts not enabled (endpoint 404);
automated security fixes disabled and not paused. Default Actions workflow token already
read-only, and Actions cannot approve PRs. Public visibility/main default unchanged.

An attempted settings update was rejected by the automatic approval review before
execution. Its stated reason was that the trusted authorization was not specific enough
for these consequential repository settings. No settings were changed, no alternate
write mechanism was attempted, and the current state above was read back afterwards.

## Concrete settings awaiting owner approval

- Apply [main-protection.proposed.json](github/main-protection.proposed.json) to main:
  strict successful `static-integrity` from GitHub Actions app 15368; one independent
  approval; dismiss stale approvals; resolve conversations; enforce for admins; disable
  force pushes/deletion. This blocks merging until the branch is up to date, checks pass
  and another reviewer approves. It affects repository workflow, not website runtime.
- Enable GitHub dependency vulnerability alerts and automated security-fix PRs. No
  automatic merge is requested; manifest support applies when dependencies are introduced.
- Retain existing read-only Actions token/no PR approval, native scanning and push protection.

Owner confirmation is required to clear the automatic approval rejection. No visibility,
collaborator access, paid-plan or production-deployment changes are part of this proposal.

The owner must arrange an independent reviewer if one approval is required; authors
cannot approve their own PR. Do not weaken branch protection to merge this audit. No
production deployment occurs merely from a push or a green integrity workflow.
