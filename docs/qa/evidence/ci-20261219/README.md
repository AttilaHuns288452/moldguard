# CI workflow and hosted-run evidence (2026-12-19)

Workflow commit: `1fd6827` (added `.github/workflows/ci.yml`, `app/expo-types.d.ts`, and the quoted test glob in `app/package.json`). Snapshot: `17-ci-workflow.yml`.

## Local proof (clean Node 24)

A detached clean worktree at `81774f1` with the three CI edits from `1fd6827` copied in; Node `v24.24.0` (npm 11.21.3) downloaded from nodejs.org into scratch; fresh npm caches; `npm ci` from both lockfiles.

- Server: `npm ci` added 294 packages; `npm run prisma:generate`; `npm run build` (`tsc` exit 0); `npm test` = 136 pass (91 auth, 10 sensors, 29 security, 6 seed); Redis-backed OTP test (`otpService.redis.test.ts`) = 1/1 against `redis:7-alpine`.
- App: `npm ci` added 866 packages; `npm run typecheck` exit 0; `npm run lint` 0 errors, 24 warnings; `npm test` 42/42.
- Host Node `v26.8.1`: app typecheck exit 0, app tests 42/42 (files 15 and 16).

CI needed two portability fixes: a tracked `app/expo-types.d.ts` because `expo-env.d.ts` is generated and gitignored, and a quoted test glob because Node 24 rejects `node --test tests/`. The workflow does not build the Android APK; Android SDK/NDK build and release signing are separate checks.

## Hosted run (blocked, not a workflow failure)

Fork `AttilaHuns288452/moldguard`, workflow CI, event `push`, branch `feat/app-auth-integration`, head `1fd6827d527c2af03df4ffa8d2ab6fb36e59c1c3`, run [50475418178](https://github.com/AttilaHuns288452/moldguard/actions/runs/50475418178). Created `2026-12-19T10:18:31Z`, completed `10:18:38Z`.

Both jobs, `App (Node 24)` and `Server (Node 24)`, have zero steps and conclusion `failure`. Both annotations read verbatim: `The job was not started because your account is locked due to a billing issue.` That is an account-level billing lock on the fork owner, not a workflow defect; no hosted job ran.

- Upstream `AkiraC0de/moldguard` Actions query for this SHA: `{"total_count":0,"workflow_runs":[]}` (`05-upstream-actions-runs.json`). `gh pr checks 1` reports no checks. GitHub runs `pull_request` workflows from the base branch definition, but upstream has no workflow file; PR #1 will keep showing no checks until a workflow exists on a base branch or the branch is merged. No upstream run was observed. Do not call hosted CI green.
- Pushing these bookkeeping commits to either fork branch triggers another `push` run with the same billing-lock failure on the new SHA; no hosted job can execute until the fork owner clears the billing issue. No PostgreSQL service is provisioned because no server test connects to a database; `DATABASE_URL` exists only to satisfy the Prisma module import.

## Evidence notes

- `01-ci-run-metadata.json` was re-serialized with `json.dumps(indent=2)` after replacing `head_commit.author.email` and `head_commit.committer.email` with `[redacted-email]`; files `02` to `16` are captured logs/API files and `17-ci-workflow.yml` is the exact workflow blob at `1fd6827`. Both were `gmail.com` addresses already present in the public commit objects; redaction is evidence hygiene only. Author/committer display names and the commit message are left as returned by GitHub; only the email fields changed.
- All evidence is `.json`, `.txt`, or `.yml` because `docs/.gitignore` ignores `*.log`.
- Residual risk: npm 11 during clean `npm ci` warned that install scripts for `argon2`, `bcrypt`, `esbuild`, `prisma`, and `@prisma/engines` were not covered by `allowScripts`. Installs and all checks still passed locally, but this is untested on a GitHub-hosted runner until the billing lock is cleared.
