# Otherwise — stability and release standard

Keep the public lab small and dependable. Working prototypes are not production services; do not add private data, credentials or customer integrations without a separate security review.

## Before release

1. Work on a branch. Run `bash scripts/check.sh` locally (Git, Python 3.9+ and Node 20+).
2. Run browser smoke checks against an isolated local copy: install the pinned Playwright version with `npm install --no-save --package-lock=false --ignore-scripts playwright@1.62.1`, then `npx playwright install chromium` and `node scripts/smoke.cjs`. If a compatible Chromium is already installed, set `CHROMIUM_PATH` to that executable.
3. Open a pull request and wait for the **Otherwise quality checks** workflow. Review the important interactions for the changed product, including error paths and narrow screens; record what actually passed.
4. Merge after review and smoke-check the deployed public routes. Keep known unsupported features and limitations visible.

The workflow runs on pushes and pull requests using read-only repository permissions, pinned action commits and isolated synthetic browser data. It is a check, not branch protection: direct pushes to main may still publish before it finishes unless required checks are configured separately. No runtime dependencies or backend have been added.

## Coverage

| Check | What it verifies |
|---|---|
| Static references | Literal local HTML href/src/poster and stylesheet URL/import targets exist; directories need an index. |
| Credential patterns | Common recognizable secrets in current tracked text files and committed environment-file names; reports locations, never matched secret values. |
| JavaScript syntax | Node can parse the tracked JS, MJS and CJS files. |
| Unit/component suites | Existing Felt model/project, Intent + Signal storage/retrieval/investigation/capture, and legacy Signal checks. |
| Browser smoke | Main pages load without local request or uncaught JavaScript errors; homepage artwork works; synthetic Intent → Signal save, search and reload; legacy handoff and stored-status rendering. Felt is load-only; its implementation is unchanged. |

## Limits

This is not a complete security audit, dependency or git-history scanner, nor a test of external links, live AI services, performance, accessibility, mobile gestures or all interactions. GitHub's native secret scanning/push protection and a required-status-check rule are recommended as separate repository settings. If a real secret is ever exposed, revoke and rotate it rather than only deleting the file. Keep browser-local data synthetic; it is not an authorization boundary or durable backup.

## Stability pass — 2026-12-21

- Fixed the Intent/Signal store test's hard-coded seed counts and identified the decision by stable ID.
- Repaired the archived Intent/Signal asset paths and archived Signal's home link. Kept their public routes.
- Restricted the archived Intent display status to known CSS classes rather than passing stored status directly into markup. Existing user-entered text continues to use escaping; no claim of comprehensive XSS remediation.
- Added repeatable static, component and browser checks; no Felt design, behavior or project-storage changes.
- Local baseline: 319 local references checked, no recognizable credential patterns found, all existing component suites passed (17 Felt, 24 Intent + Signal, legacy Signal engine). Local browser execution was blocked by the installed Chromium wrapper pointing at a missing executable; CI browser result must be checked before merge.
