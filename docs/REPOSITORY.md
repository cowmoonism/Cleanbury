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

PR #1 merged at 5f78742 after its checks passed. Annotated tag v0.3.0 points to the merge.
The foundation branch starts at that commit.

## Active GitHub settings

Verified via the GitHub REST API on 2026-12-11. Main requires a PR with zero
independent approvals, resolved conversations and an up-to-date successful
static-integrity check from GitHub Actions app 15368. Administrators are included.
Force pushes and deletion are disabled. Dependabot alerts returned HTTP 204 and
the automated-security-fixes endpoint returned enabled=true, paused=false.
Secret scanning and its push protection are enabled. Revisit independent review
when an additional reviewer joins.
