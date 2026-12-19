# MoldGuard Mobile — V2 Engineering Execution Report

Date: 2026-12-19. Branch: `feat/mobile-qol`; PR #1. Scope: continue from the native QA baseline with the Highest-priority engineering work. Status labels: Complete, Tested, Blocked, Unverified, Not started.

## Acceptance summary

| Mandate expectation | Status | Evidence |
| --- | --- | --- |
| S-01 reproduced, corrected, passing tests | Complete / Tested | `docs/qa/evidence/s01-rate-limiter-20261219/`; commits `16b16aa`, `81774f1`; 29/29 security, 136/136 full server, real Redis probe 401x5 -> 429; zero `ERR_ERL` in unit and native API logs. |
| Authentication on device | Partial: Tested for sign-in/session/logout/lockout; Blocked for OTP/Google/recovery | `docs/qa/evidence/moldguard-auth-20261219T1846/`; 91/91 server auth tests pass. |
| Device settings / QR pairing | Not started | Previous QA covered pairing through location-denied; current run did not exercise settings, QR, cancellation or permission changes. |
| UX improvements | Review follow-up, P3 and P4 device-verified; F-03 fixed | `4cf1c82` (fix2) verified off-state Mold Risk colour and the Alert Settings state matrix; P3 verified guide/tour, Device Settings entry/back, Wireless pairing, QR simulator and location paths; P4 verified F-03 fixed in `e860c86` at 656.0 s (no 52%, Low, Waiting, NaN or undefined; QA P4 Pod shows dashes/no data on Home/Devices and waiting-for-data in detail), the new password copy, and Home on All Devices after Complete (filter proof confounded because All Devices was pre-selected). P4 also added `versionCode: 2` and removed SYSTEM_ALERT_WINDOW from the merged manifest and device. Device Settings sub-sheets, Remove Device and the broader visual campaign are still not started. See `docs/qa/V2_BEFORE_AFTER.md` and `docs/qa/evidence/moldguard-p4-20261219T2311/`. |
| CI | Workflow committed and locally proven; hosted run Blocked by GitHub billing | `.github/workflows/ci.yml`; `docs/qa/evidence/ci-20261219/`; run 50475418178 failed with zero steps and billing-lock annotation. Not CI green. |
| Release readiness | Blocked by missing signing material and production config | Audit below; no release build produced. |
| Independent review | OpenCode completed; xKCode/Haiku still blocked | OpenCode CLI v2.0.29 at `/home/attila/.opencode/bin/opencode`, model `opencode-go/deepseek-v4.1-flash`, reviewed `04d7fb7`/`16b16aa`/`1fd6827` at `19ce61a`: no blockers; 2 SHOULD FIX fixed in `4cf1c82`, 2 OPTIONAL deferred. xKCode/Haiku was unavailable and this is not an xKCode review. Evidence: `docs/qa/evidence/opencode-review-20261219/`. The two fixes are device-verified in `e235d5dc...` (`moldguard-fix2-20261219T2023`). |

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

P4 followed in `moldguard-p4-20261219T2311` on QA APK `c8e546e1...` (source `e860c86`, versionCode 2, merged manifest and dumpsys without SYSTEM_ALERT_WINDOW; `app/app.json` declares the blocked permission). F-03 is fixed: `createPairedPod` seeds no readings (explicit demo loads keep sample values with a lastReadingAt stamp; within-session only, because persistence strips it on relaunch), and 656.0 s after Pairing Complete QA P4 Pod showed `Open QA P4 Pod details, no data`, RH `—`, Mold Risk `—`, no `Waiting`/`52%`/`Low`/`NaN`/`undefined`; detail showed `QA P4 Pod` and `waiting for data`. Online paired-pod feed was not retested; the server allowlist already covers `demo-pod-<epoch>`. The APK declares no CAMERA, ACCESS_FINE_LOCATION/ACCESS_COARSE_LOCATION, BLUETOOTH or POST_NOTIFICATIONS permission; the location prompt is in-app mock and real camera scanning is not implemented. Remaining P3 branches: Device Settings sub-sheets/edits, Remove Device, QR help/code entry, duplicate pairing, guide page 2-5, Me sub-screens; `deviceDetails.js:161` still renders a cosmetic `—% tank` for a missing water value.

## 5. UX defects discovered

The prior report's visual candidates remain open and unadjudicated: identical hard-cropped purifier art on multiple pods, `28°C` versus `28°` notation, and a warning icon beside low mold-risk status. The earlier "missing greeting" observation came from an interactive-only snapshot in the auth run; in the fix2 run the greeting appeared in the interactive tree after demo data loaded (while a static validation error was omitted by `-i` but visible in a full snapshot). The auth-run absence is treated as a tree/loading artifact, not an accessibility defect; no dedicated full-tree audit was done. No UX campaign was started.

## 6. UX improvements implemented

Review follow-up in `4cf1c82` was rebuilt as `e235d5dc...` (bundle `ffeb23f5...`) and device-verified in `moldguard-fix2-20261219T2023`: the Mold Risk value/icon is muted when a pod is off (Living Room on 1,226 amber px vs off 0 amber/green/red and 495 muted px; Bedroom on control 642 green px; vision confirmed the muted dash). The pending branch was separately device-exercised in `moldguard-p3-20261219T2146`: 13.4 s after pairing, QA P3 Pod card label `..., waiting`, Feed `Waiting`, switch checked; Mold Risk dash median #5F7386 (63 exact muted px, 0 fallback) versus same-frame Waiting label #6B7C8C (893 exact fallback px) and sibling no-data dash #6B7C8C (63). Alert Settings passed the full state matrix in `alert-settings-result.json`. Typecheck/lint/tests on the `e235d5dc` work: 0 errors, 24 warnings, 48/48 on host Node 24 and host Node 26. F-03 was fixed in `e860c86` and device-verified in `moldguard-p4-20261219T2311` at 656.0 s after pairing: no `52%`, `Low`, `Waiting`, `NaN` or `undefined`; app gates at `e860c86` are typecheck 0 errors, lint 0 errors/24 warnings, 49/49 on host Node 26 (Node 24 not located this round; the earlier clean Node 24 proof remains 42/42 on the prior tree). The broader P4 visual campaign is still not started.

## 7. Before/after screenshots

S-01 device evidence is in `docs/qa/evidence/moldguard-native-20261219T1504/` (fixed Home/Devices/alert frames). V2 auth evidence has 11 frames in `docs/qa/evidence/moldguard-auth-20261219T1846/`, including sign-in, signed-in Home, relaunch persistence, Me, logout confirmation, signed-out state and the lockout rejection. The `4cf1c82` fixes were rebuilt as `e235d5dc...` and recaptured in `docs/qa/evidence/moldguard-fix2-20261219T2023/` (`03-home-populated` vs `04-home-power-off`, plus `06`-`11` for Alert Settings). The older `12-home-power-off.png` in the pinned manual-report evidence is from the `cacb3726` APK and is not a matched recapture.

## 8. CI configuration and verification

`.github/workflows/ci.yml` (commit `1fd6827`) defines Node 24 jobs: server installs, generates Prisma, builds, runs 136 tests plus the Redis OTP test with `redis:7-alpine`; app installs, typechecks, lints and runs the app test glob (42 tests at `1fd6827`; 48 after `4cf1c82`). A tracked `app/expo-types.d.ts` replaces the gitignored generated file, and the app test script uses a quoted glob because Node 24 rejects `node --test tests/`. No untrusted event interpolation is used; env values are non-secret fixtures.

Local proof: clean detached worktree at `81774f1` plus CI edits, Node `v24.24.0`, fresh npm caches. Server and app commands all passed; host Node `v26.8.1` app typecheck/tests also passed. That clean-worktree capture ran 42 app tests; after `4cf1c82` the glob collects 48 and both host Node 24 and Node 26 pass typecheck/lint/tests. Hosted run [50475418178](https://github.com/AttilaHuns288452/moldguard/actions/runs/50475418178) had zero steps in both jobs and the annotation `The job was not started because your account is locked due to a billing issue.` Upstream Actions runs for the SHA were zero and PR #1 shows no checks. The workflow is not green and exists only on the fork branch. Every later fork push creates another billing-locked run.

## 9. Release build configuration

`app/app.json` now declares package `com.moldguard.mobile`, version `1.0.0`, `android.versionCode: 2` and `android.blockedPermissions: ["android.permission.SYSTEM_ALERT_WINDOW"]`; it still has no `ios.bundleIdentifier` and no signing configuration. No `eas.json`, keystore or Play signing file is present. `app/src/lib/config.js` resolves `EXPO_PUBLIC_API_URL` first, then falls back to `http://localhost:3001` or `http://<devHost>:3001`; unset `EXPO_PUBLIC_GOOGLE_CLIENT_ID` becomes empty. The example env points at localhost and a placeholder Google client ID. The current QA artifact is `c8e546e1db5a268498fbef52090f9fb58e75a2b1d51565fbc933e1b036d303b2` (built from `e860c86`, bundle `edff9452...`, versionCode 2); previous QA artifacts are `e235d5dc...` (fix2/P3) and `cacb3726...` (manual/auth evidence). Clean Expo prebuild was not run; introspection marks the overlay permission node with tools:node=remove, and the QA merged manifest and on-device dumpsys lack it. All are QA builds: debug keystore, x86_64-only, minify off; each build's QA cleartext override was reverted. No production-signed release APK was produced.

## 10. Release limitations

Blocked by missing production signing material, production API/Google configuration and an intentional release env policy. Required before release: `versionCode: 2` is now declared and observed, but versionName strategy, release signing, real API URL validation that refuses localhost placeholders on native release, real Google client IDs and redirect URIs, an explicit permissions/network-security review, and a release build test on a production-signed artifact remain. Do not invent credentials or URLs.

## 11. OpenCode usage (reviewer, not implementer)

OpenCode was not used as the implementer in V2; it was the independent reviewer for the S-01, F-01/F-02 and CI changes on `opencode-go/deepseek-v4.1-flash`. `/usr/bin/opencode` is `opencode-rune 2.6.3` (an unrelated GUI tool); the actual CLI is `/home/attila/.opencode/bin/opencode` v2.0.29. Hermes implemented the review follow-up in `4cf1c82`; see section 12.

## 12. Independent review (OpenCode; xKCode blocked)

**xKCode/Haiku was unavailable.** `/usr/bin/xkcode` is the Electron app and needs a display; the xKiro attempt was abandoned and is not used. The user directed the reviewer switch to the OpenCode CLI.

**Completed review:** OpenCode CLI v2.0.29 at `/home/attila/.opencode/bin/opencode`, model `opencode-go/deepseek-v4.1-flash`, from a detached worktree at `19ce61a` covering `04d7fb7`, `16b16aa` and `1fd6827`. Result: **no blocking findings.**

- SHOULD FIX: F-02 had no automated tests. Fixed in `4cf1c82` by extracting `app/src/lib/alertSettingsModel.js` and adding six tests in `app/tests/alert-settings.test.mjs`; it is a pure-model test, not a rendered component test.
- SHOULD FIX: off-state Mold Risk still used stale `riskColor`; fixed in `4cf1c82` at `deviceCard.js:137` for off and pending states. The off state was device-verified in the fix2 run and the pending branch separately in `moldguard-p3-20261219T2146` on the same `e235d5dc...` build.
- OPTIONAL 1: Actions are pinned to mutable major tags. Deferred; no SHA resolution or workflow edit made.
- OPTIONAL 2: no CI concurrency group. Deferred, for the same reason.

Raw output: `docs/qa/evidence/opencode-review-20261219/review-output.txt`; metadata and dispositions in that folder's `README.md`. The fixes were later rebuilt as `e235d5dc...` and device-verified in `moldguard-fix2-20261219T2023`; OpenCode did not re-review them.

## 13. Manual regression results

S-01/Home regression evidence remains in `docs/qa/evidence/moldguard-native-20261219T1504/`. V2 native auth: `docs/qa/evidence/moldguard-auth-20261219T1846/` with 11 screenshots, API log, DB-lock probe, lockout result, README, cleanup and manifest. API log: 1 line, zero `ERR_ERL`; DB session lifecycle measured active 1 -> 0 with `revoked_at` set; lockout measured `failed_attempts` 1..5 and `locked_until` set. Teardown verified no emulator, API, listeners or QA containers. Review-fix device run: `docs/qa/evidence/moldguard-fix2-20261219T2023/` (12 frames, 3 derived colour crops, `color-check.json`, `alert-settings-result.json`).

## 14. Remaining bugs and technical debt

1. S-02 per-email lockout denial-of-service surface (product decision).
2. `4cf1c82` is rebuilt and device-verified in `e235d5dc...` (`moldguard-fix2-20261219T2023`); no matched old-APK recapture exists, and no dedicated full-tree accessibility audit was done.
3. Fail-closed Redis behavior for sign-in limiter versus fail-open quota consumer (documented trade-off).
4. No real-provider auth verification on device (OTP/Google/recovery); no signup/password-change/session-expiry device coverage.
5. F-03 was fixed in `e860c86` and device-verified in `moldguard-p4-20261219T2311`: at 656.0 s after Pairing Complete the QA P4 Pod shows no data with dashes on Home/Devices and waiting-for-data in detail, with no seeded `52%`/`Low`/`Waiting`/`NaN`/`undefined`; see `docs/qa/V2_BEFORE_AFTER.md` and the P4 evidence. P3 remains the before record in `docs/qa/evidence/moldguard-p3-20261219T2146/README.md` (frozen point-in-time). Still untested: Device Settings sub-sheets/edits, Remove Device, duplicate pairing, QR help/code entry, guide page 2-5 and Me sub-screens; online paired-pod feed and the demo-load Simulated/Stale branch were not device-retested; `deviceDetails.js:161` shows cosmetic `—% tank`.
6. Full UX campaign not started; prior visual candidates remain open. The `4cf1c82` review follow-up is device-verified; the broader UX campaign is still open.
7. Hosted CI blocked on GitHub billing; no upstream check on PR #1; no Android APK/release job in CI.
8. No release signing/config; localhost fallback risk in `app/src/lib/config.js`; QA APK is not shippable.
9. Two OPTIONAL review items deferred (Actions pinned to mutable major tags; no CI concurrency group); no second OpenCode pass over `4cf1c82`.
