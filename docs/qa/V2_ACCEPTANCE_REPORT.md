# MoldGuard Mobile — V2 Engineering Execution Report

Date: 2026-12-19. Branch: `feat/mobile-qol`; PR #1. Scope: continue from the native QA baseline with the Highest-priority engineering work. Status labels: Complete, Tested, Blocked, Unverified, Not started.

## Acceptance summary

| Mandate expectation | Status | Evidence |
| --- | --- | --- |
| S-01 reproduced, corrected, passing tests | Complete / Tested | `docs/qa/evidence/s01-rate-limiter-20261219/`; commits `16b16aa`, `81774f1`; 29/29 security, 136/136 full server, real Redis probe 401x5 -> 429; zero `ERR_ERL` in unit and native API logs. |
| Authentication on device | Partial: Tested for sign-in/session/logout/lockout; Blocked for OTP/Google/recovery | `docs/qa/evidence/moldguard-auth-20261219T1846/`; 91/91 server auth tests pass. |
| Device settings / QR pairing | Not started | Previous QA covered pairing through location-denied; current run did not exercise settings, QR, cancellation or permission changes. |
| UX improvements | Not started | Prior visual candidates remain unadjudicated; no UX code changed in V2. Auth run found one accessibility candidate (below). |
| CI | Workflow committed and locally proven; hosted run Blocked by GitHub billing | `.github/workflows/ci.yml`; `docs/qa/evidence/ci-20261219/`; run 50475418178 failed with zero steps and billing-lock annotation. Not CI green. |
| Release readiness | Blocked by missing signing material and production config | Audit below; no release build produced. |
| Independent xkCode review | Blocked | xKiro model-list error and 150 s timeout; no independent review completed. |

Verdict: **not production-ready**. S-01 and the CI workflow are real, verified progress; native authentication is only partially verified and provider-backed flows remain untested.

## 1. S-01 root cause and resolution

The sign-in IP and email limiters (and the Google-link limiter) were constructed lazily inside their returned handlers. express-rate-limit flagged construction inside `Layer.handleRequest` (`ERR_ERL_CREATED_IN_REQUEST_HANDLER`) and `RedisStore.init`/`SCRIPT LOAD` was deferred to the first sign-in. Throttling itself already persisted: all eight throttling-behaviour tests passed on the unmodified code. Those two pre-fix failures were the construction warning and the store-created-at-setup assertion.

Fix: build the IP, email and Google-link limiters with the router while keeping the IP-then-email chain. `SIGNIN_*` constants and a `LimiterStoreOptions.storeFactory` test seam were added; the production default remains `RedisStore`. A Redis store failure returns 500 (fail-closed), while signup/reset quota remains documented fail-open. `createDefaultAuthRouter` is a function reference; bare import is clean and `index.ts` connects Redis before `createApp()`.

Tests: 11 new live-HTTP tests in `server/src/lib/signinRateLimiter.test.ts`, including below/at/over limits, success-skip, distinct identities, shared IP, cross-IP email bucket, concurrency, shared-store multi-instance, window expiry, fail-closed store error and setup-time construction. Results: security 29/29, full server 136/136 (91 auth + 10 sensors + 29 security + 6 seed), `tsc` clean. Real Redis probe: 401,401,401,401,401,429 with 5 controller calls, 2 keys, zero captured errors. Device sign-in through the default router produced one API log line and zero `ERR_ERL` lines.

Open security/product finding **S-02**: five failed sign-ins for an email block the correct password for 15 minutes from any IP (email bucket plus DB lockout). Observed on device; direct DB-lock probe returns 401 after removing the email bucket. Thresholds were not changed; options are accept, notify, or soften the per-email bucket.

## 2. Server test results

`npm test` after S-01: 91 auth, 10 sensor, 29 security, 6 seed tests, all passing. `npm run build` (`tsc`) exit 0. `otpService.redis.test.ts` against Redis 7: 1/1 pass. `npm run test:auth:redis` uses `--env-file=.env` and remains a manual/local command; CI runs the equivalent test file directly with `TEST_REDIS_URL`. No server test connects to PostgreSQL in this repository; `DATABASE_URL` is still required to import `src/lib/prisma.ts`.

## 3. Authentication coverage

- **Passed on device:** happy sign-in with `qa.happy@example.com`; Home greeting visually confirmed; session persisted across force-stop/relaunch; Me identity; Log Out confirmation; Cancel non-destructive; Yes revoked the DB session and returned to Sign In; relaunch stayed signed out; five wrong attempts advanced `failed_attempts` 1..5 and set `locked_until`; a sixth correct-password attempt stayed on Sign In with the generic message.
- **Server-covered, not device-exercised:** registration validation and duplicate handling, OTP issue/verify/expiry/resend/rate limits, Google token and account-link logic, password-recovery token flow, session refresh/rotation/replay, and authenticate middleware. See `docs/qa/evidence/s01-rate-limiter-20261219/04-green-full-server-suite.txt`.
- **Blocked:** sign-up/OTP delivery, Google sign-in and password-recovery completion lacks real provider credentials and a mailbox. **Not tested:** empty/malformed form submit, change password, session-expiry wait, 429-specific copy (the app deliberately shows the same generic message), device settings/QR, rotation, TalkBack, iOS, physical hardware.

## 4. Device settings and pairing QA

Not started in V2. Earlier native QA covered the pairing wizard through the location-denied path and first-run guide; it did not cover location-allowed pairing, cancellation mid-wizard, duplicate pairing, Me sub-screens, QR scanning, or permission revocation. The source does contain a `Scan QR Code` option in `app/src/screens/pairing.js`: it renders a simulated scanner with bundled sample QR artwork, a `Done` control that advances with the demo code, and a `Can't find the QR code?` help link. There is no `expo-camera` or barcode-scanner dependency, and `app.json` sets camera/microphone permission false, so real camera scanning is not implemented; the QR path was not exercised in V2 and no configuration change was made.

## 5. UX defects discovered

The prior report's visual candidates remain open and unadjudicated: identical hard-cropped purifier art on multiple pods, `28°C` versus `28°` notation, and a warning icon beside low mold-risk status. V2 additionally observed that the Home greeting was absent from the interactive accessibility snapshot while painted on screen; root cause is unverified (missing label versus snapshot filtering). No UX change was implemented.

## 6. UX improvements implemented

None in V2.

## 7. Before/after screenshots

S-01 device evidence is in `docs/qa/evidence/moldguard-native-20261219T1504/` (fixed Home/Devices/alert frames). V2 auth evidence has 11 frames in `docs/qa/evidence/moldguard-auth-20261219T1846/`, including sign-in, signed-in Home, relaunch persistence, Me, logout confirmation, signed-out state and the lockout rejection. No before/after UX pair was produced because no UX change was implemented.

## 8. CI configuration and verification

`.github/workflows/ci.yml` (commit `1fd6827`) defines Node 24 jobs: server installs, generates Prisma, builds, runs 136 tests plus the Redis OTP test with `redis:7-alpine`; app installs, typechecks, lints and runs 42 tests. A tracked `app/expo-types.d.ts` replaces the gitignored generated file, and the app test script uses a quoted glob because Node 24 rejects `node --test tests/`. No untrusted event interpolation is used; env values are non-secret fixtures.

Local proof: clean detached worktree at `81774f1` plus CI edits, Node `v24.24.0`, fresh npm caches. Server and app commands all passed; host Node `v26.8.1` app typecheck/tests also passed. Hosted run [50475418178](https://github.com/AttilaHuns288452/moldguard/actions/runs/50475418178) had zero steps in both jobs and the annotation `The job was not started because your account is locked due to a billing issue.` Upstream Actions runs for the SHA were zero and PR #1 shows no checks. The workflow is not green and exists only on the fork branch. Every later fork push creates another billing-locked run.

## 9. Release build configuration

`app/app.json` has package `com.moldguard.mobile`, version `1.0.0`, and no `android.versionCode`; it has no `android.permissions` entry, no `ios.bundleIdentifier`, and no signing configuration. No `eas.json`, keystore or Play signing file is present. `app/src/lib/config.js` resolves `EXPO_PUBLIC_API_URL` first, then falls back to `http://localhost:3001` or `http://<devHost>:3001`; unset `EXPO_PUBLIC_GOOGLE_CLIENT_ID` becomes empty. The example env points at localhost and a placeholder Google client ID. The tested APK is a QA build: debug keystore, x86_64-only, minify off, cleartext allowed only in the gitignored generated manifest; the committed manifest does not have cleartext enabled. No production-signed release APK was produced.

## 10. Release limitations

Blocked by missing production signing material, production API/Google configuration and an intentional release env policy. Required before release: versionCode/versionName strategy, release signing, real API URL validation that refuses localhost placeholders on native release, real Google client IDs/redirect URIs, explicit permissions/network-security review, and a release build test on a production-signed artifact. Do not invent credentials or URLs.

## 11. OpenCode implementation report

OpenCode was not used to implement this V2 delta. `/usr/bin/opencode` is `opencode-rune 2.6.3` (an unrelated GUI tool); the actual OpenCode CLI exists at `/home/attila/.opencode/bin/opencode` v2.0.29. Hermes implemented S-01 and the CI workflow directly, and all changes were verified with tests and device runs. No OpenCode implementation claim is made.

## 12. xkCode independent review

Blocked. `/usr/bin/xkcode` is the Electron app and requires a display; the bounded xKiro smoke returned `OK` after `could not load the xKiro model list (invalid)`, and the later 150 s review timed out with model-list warnings. Its configured shim is `deepseek-v4.1-flash`, not Haiku 5.5. No independent review findings exist and none are claimed.

## 13. Manual regression results

S-01/Home regression evidence remains in `docs/qa/evidence/moldguard-native-20261219T1504/`. V2 native auth: `docs/qa/evidence/moldguard-auth-20261219T1846/` with 11 screenshots, API log, DB-lock probe, lockout result, README, cleanup and manifest. API log: 1 line, zero `ERR_ERL`; DB session lifecycle measured active 1 -> 0 with `revoked_at` set; lockout measured `failed_attempts` 1..5 and `locked_until` set. Teardown verified no emulator, API, listeners or QA containers.

## 14. Remaining bugs and technical debt

1. S-02 per-email lockout denial-of-service surface (product decision).
2. Home greeting missing from interactive accessibility tree (observed, root cause unverified).
3. Fail-closed Redis behavior for sign-in limiter versus fail-open quota consumer (documented trade-off).
4. No real-provider auth verification on device (OTP/Google/recovery); no signup/password-change/session-expiry device coverage.
5. Device settings, QR pairing and permission QA not started.
6. No UX fixes implemented; prior visual defects remain open.
7. Hosted CI blocked on GitHub billing; no upstream check on PR #1; no Android APK/release job in CI.
8. No release signing/config; localhost fallback risk in `app/src/lib/config.js`; QA APK is not shippable.
9. No independent review.
