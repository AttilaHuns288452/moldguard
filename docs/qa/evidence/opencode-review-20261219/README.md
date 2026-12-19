# OpenCode independent review — 2026-12-19

- Reviewer: OpenCode CLI v2.0.29 at `/home/attila/.opencode/bin/opencode`
- Model: `opencode-go/deepseek-v4.1-flash` (`run --standalone --auto`)
- Reviewed tree: detached worktree at `19ce61a`
- Reviewed commits: `04d7fb7` (F-01/F-02), `16b16aa` (S-01), `1fd6827` (CI)
- Raw output: `review-output.txt` (stdout, 18 lines). Stderr is intentionally not copied. The reviewer inspected the repo and ran a gitignored Prisma generate during review; `git status` in the worktree was clean after the run and the worktree was removed. No tracked files were changed by the reviewer.
- Result: **No blocking findings.**

This was the OpenCode/DeepSeek route requested after xKCode/Haiku was unavailable. It is not an xKCode/Haiku review, and that tool blocker is not presented as resolved.

## Findings and dispositions

1. **SHOULD FIX — `app/src/components/dashboard/alertSettings.js` F-02 has no automated tests.** Fixed in `4cf1c82`: validation and change staging moved to `app/src/lib/alertSettingsModel.js`; six `node:test` cases added in `app/tests/alert-settings.test.mjs`. This tests the pure model, not a rendered component; Cancel still calls `onClose` directly and `saveThreshold` still backs `onBlur`. The fix2 device matrix later confirmed Cancel rollback, back commit and invalid-draft blocking on `e235d5dc`.
2. **SHOULD FIX — `app/src/components/dashboard/deviceCard.js` off-state risk colour.** Fixed in `4cf1c82`: line 137 passes `muted` for the Mold Risk value and icon while the pod is off or readings are pending. It was rebuilt as `e235d5dc...`; device verification in `docs/qa/evidence/moldguard-fix2-20261219T2023/` exercised the **off** state (Living Room on 1,226 amber px vs off 0 amber/green/red and 495 muted px; Bedroom on control 642 green px; vision confirmed the muted dash). The pending branch was separately device-verified in `moldguard-p3-20261219T2146` on the same build: 13.4 s after pairing, pending Mold Risk dash median `#5F7386` (63 exact muted px, 0 exact fallback) while the same-frame `Waiting` label was `#6B7C8C` (893 exact fallback px). The old `cacb3726...` APK remains the auth/manual-run artifact.
3. **OPTIONAL — GitHub Actions pinned to mutable major tags (`actions/checkout@v4`, `actions/setup-node@v4`).** Deferred; resolving and verifying real SHAs was not done, and the CI evidence folder holds the byte-exact workflow snapshot from `1fd6827`.
4. **OPTIONAL — add a `concurrency` group to avoid push+PR duplicate runs.** Deferred for the same reason; no workflow edit was made after the sealed CI run.

## Gates at `4cf1c82`

- Host Node `v26.8.1`: `npm run typecheck` exit 0; `npm run lint` 0 errors, 24 warnings; `npm test` 48/48.
- Cached Node `v24.24.0`: `npm run typecheck` exit 0; `npm run lint` 0 errors, 24 warnings; `npm test` 48/48.
- The review itself ran at `19ce61a`; the fixes were not re-reviewed by OpenCode in this pass.
- Raw gate logs: `gate-host-node26-typecheck.txt`, `gate-host-node26-lint.txt`, `gate-host-node26-test.txt`, `gate-node24-typecheck.txt`, `gate-node24-lint.txt`, `gate-node24-test.txt`.
- Folder manifest: `manifest.json` indexes this README, `review-output.txt` and the six gate logs.
