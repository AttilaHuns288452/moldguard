# MoldGuard Mobile QoL Task Board

Branch: `feat/mobile-qol`; current native-QA base is `05cc96f` (this board's earlier web-pass baseline was `9238bff`).

Commit state: local checkpoint commit on `feat/mobile-qol`; not pushed. PR #1 still tracks `fork/feat/app-auth-integration` at `9238bff`.

## Baseline evidence

- Server `npm test`: 117 tests passed.
- App `npm test`: 26 tests passed.
- App `npm run typecheck`: passed.
- App `npm run lint`: 0 errors, 26 warnings.
- App `npx expo-doctor`: 19/20 checks, package-version drift was the open failure.
- No local API server was listening on port 3001.
- Native runtime/device testing was not available at that web-pass baseline; see the 2026-12-19 native QA entry below.

## Backlog outcomes

| ID | Priority | Area | Outcome and evidence |
| --- | --- | --- | --- |
| MG-QoL-01 | P1 | Auth/session | `app/src/lib/auth.js` treats only 401/403 as terminal; network status 0 and 5xx preserve the stored refreshable session. |
| MG-QoL-02 | P2 | Settings/device state | `deviceModeLabel`, `signalLabel`, and `signalBars` use safe fallbacks; DeviceDetails handles missing signal values. |
| MG-QoL-03 | P2 | Device readiness | DeviceDetails and SensorDetails clear the waiting deadline with timer cleanup; timeout delay is clamped to the 32-bit maximum. |
| MG-QoL-04 | P2 | Legacy device data | Old `jessica` and `nads` IDs migrate to `demo-pod-living` and `demo-pod-bedroom` without weakening the server allowlist. |
| MG-QoL-05 | P2 | Account recovery/deletion | Fake password-reset and account-deletion success states removed; honest unavailable copy added. |
| MG-QoL-06 | P2 | Reverse proxy | Validated opt-in `TRUST_PROXY` parser added; default Express behavior unchanged. |
| MG-QoL-07 | P3 | OTP input | Deferred. The 1x1 hidden input avoids the duplicate visible OTP text defect; resizing it is intentionally not done. |
| MG-QoL-08 | P3 | Release hygiene | Expo, React Native, and related ranges updated; Expo Doctor 20/20 and `npm ls --depth=0` exit 0. Lockfile overrides preserved, including `source-map` 0.5.7. |
| MG-QoL-09 | P1 | Auth response validation | `requireTokens()` rejects malformed 2xx token responses with a non-terminal status-502 `AuthError` before persistence. Three regression tests cover malformed refresh, non-JSON refresh, and malformed sign-in. |
| MG-UX-01 | P1 | Navigation and tab state | Verified-screen back is a no-op; `reset-new` has a visible back arrow and returns to `reset`; Pairing ignores back while busy and trims the location/confirmed stack so Back from Found it lands on pod selection; Bluetooth Add opens Pairing; Home and Devices use separate persisted-session filters; dead `connectionRequest` plumbing removed. |
| MG-UX-02 | P1 | Interaction and data loss | Alert Settings rejects invalid thresholds with a visible error, keeps the sheet open, and pins error, footnote, and Cancel in a footer visible at 390x844 and 320x568; SwipeableSheet has a 44dp tap-to-dismiss handle, reduced-motion handling, and reset after false dismissal; support draft survives tab switches via lifted MainTabs state; Pairing clears errors on edit, supports keyboard submit, and clears stale errors. |
| MG-UX-03 | P2 | Accessibility, contrast, layout | Touch targets raised to 44dp across pairing, notifications, analytics, SensorDetails, weather, device list, and shared sheets; pairing, notifications, analytics, device-card, DeviceSettings, and dark PreviewNotice contrast values corrected; 5px DeviceCard text removed and metric titles raised to 10px; risk gauge palette maps Low/Medium/High/Risk; reduced motion honored in sheets, weather, and the power slider; SensorDetails adds bottom safe-area inset; ARIA checked/pressed aliases added for radio, checkbox, and filter controls; Time Zone exposes a checked radio; `useAnnounce` announces validation feedback on iOS. |
| MG-UX-04 | P2 | Data honesty and copy | Notifications suppresses stale Medium-risk alerts and shows a filter-specific empty state for Updates; Analytics report shows waiting, missing, stale, and offline freshness notices; Me Location shows the real room with a pairing note; FAQ, Privacy Policy deletion, Me preview notices, and saved quiet-hours times are consistent with preview limits. |
| MG-UX-05 | P2 | Final visual geometry | DeviceCard measures its width and scales/anchors the pod image so the title stays clear at 320px and 390px; Alert Settings has bounded height with a fixed footer so error and Cancel are never below the fold. |

## Review record

- Independent DeepSeek QA review of the auth/core diff returned `NO_BLOCKERS`, with one MUST FIX: malformed 2xx token responses could overwrite a stored session. Fixed by OpenCode Go in MG-QoL-09 with three tests. Subsequent UI batches were self-reviewed and verified by the app/server gates, the 68-check Playwright probe, geometry diagnostics, and screenshot inspection; they were not reviewed by a second independent agent.
- xKCode is blocked by the environment: three headless plan attempts timed out with `could not load the xKiro model list (invalid)`. The DeepSeek QA reviewer is the independent fallback.
- Three read-only DeepSeek UX lanes completed: navigation/interaction, forms/feedback/error recovery, and accessibility/ergonomics/visual consistency. Findings were re-anchored against the tree before implementation.
- Visual pass: 19 screenshots captured from the final export. Vision-inspected screens: Home at 390 and 320, SensorDetails for the High-risk pod, Alert Settings error state, Analytics report, Notifications at 320, Weather at 320, and Pairing Found it at 320. The probe's `06-device-details-high-390.png` is actually the High-risk SensorDetails view opened from Devices; DeviceDetails' High-risk gauge mapping is source-verified, not screenshot-captured. The SensorDetails gauge is visually confirmed warm amber, not teal.

## Verification

- App: `npm test` 42 pass (31 auth-lib), `npm run typecheck` pass, `npm run lint` 0 errors / 24 pre-existing warnings, `git diff --check` clean.
- Server: 125 pass across four suites (91 auth, 10 sensor, 18 security, 6 seed). No server source changed after this run.
- Expo Doctor: 20/20. `npm ls --depth=0`: exit 0.
- Web export: `/home/attila/.hermes/cache/scratch/moldguard-qol-web-final5-1797656282`.
- Headless Playwright probe: 68 checks, 0 failures on that export. Covers Home, devices, filters, SensorDetails, DeviceSettings, Alert Settings, Analytics report, pairing at 320, Bluetooth Add, Me support/notifications/Connection sheet, weather at 390 and 320, stale/waiting states, 320px tab overflow, and dark-mode PreviewNotice contrast.
- Alert Settings geometry diagnostic: PASS at 390x844 (Cancel bottom 832, error bottom 746) and 320x568 (Cancel bottom 556, error bottom 470).
- Home title/image geometry diagnostic: PASS at 320 (title right 170, image left 177, image right 300, card right 301) and 390 (title right 170, image left 216, image right 370, card right 371).
- Screenshots: `/home/attila/.hermes/cache/scratch/moldguard-visual-final5-20261219/` (19 PNGs) plus `/home/attila/.hermes/cache/scratch/alert-diag-390x844.png`, `alert-diag-320x568.png`, `home320-diag.png`, and `home390-diag.png`.
- Validation scripts: `/home/attila/.hermes/cache/scratch/moldguard_visual_probe_final.js`, `alert_diag.js`, and `home320_diag.js`. These are scratch-only diagnostics, not committed tests.

## Remaining limitations and deferred work

- At the web-pass baseline, native Android/iOS runtime was not exercised: `adb devices` was empty and all rendered checks were headless Chromium against the web export; TalkBack/VoiceOver traversal, native hit-slop clipping, native sheet geometry, iOS bottom inset, and dynamic type remained code-evidence only.
- xKCode independent review could not be completed because of the provider model-list failure. The DeepSeek reviewer and automated gates are the available review evidence.
- Analytics search open/query state is still lost when opening a device report and returning (P3).
- Visual normalization of screen title sizes, header icon sizes, and primary CTA heights/radii was not applied; section 12 of the UX audit remains P3 backlog.
- Me and standalone NotificationSettings still present overlapping notification surfaces; MeConnection backdrop dismissal and nested back are not fully symmetrical; MainTabs hardware back on non-Home tabs exits the app rather than returning Home (possibly intentional). These remain P3 or product-decision items.
- Compact device cards and some sensor-detail captions still use 8px secondary labels; they were not raised in this pass.
- `restoreSession` returning `null` on a transient refresh failure with no cached user preserves the refreshable session on disk but shows sign-in. A legacy short or malformed stored refresh token can receive a server 400 and remain non-terminal; server-issued tokens are 32-512 characters.
- Support draft survives tab switches only, not an app reload or sign-out, and is intentionally not persisted to storage.
- `useAnnounce` iOS announcements are code-only and were not exercised on an iOS device.
- At the web-pass baseline, the existing APK artifacts predated that pass and were stale; the 2026-12-19 native run built and tested a fresh APK (see the entry below).
- No push or merge was performed. The next decision is whether to push `feat/mobile-qol` as a new fork branch, or fast-forward `fork/feat/app-auth-integration` so PR #1 picks up this commit without force.

## Native Android QA pass (2026-12-19)

- Run `moldguard-native-20261219T1504`; report at `docs/MANUAL_MOBILE_QA_REPORT.md`; evidence at `docs/qa/evidence/moldguard-native-20261219T1504/` (76 PNGs, `manifest.json`, `api-server.log`, `cleanup.txt`). This entry is part of the native QA docs commit on top of `05cc96f`; the earlier text above remains the web-pass record.
- Environment: AVD `Pixel_8_API_34`, Android 14 / API 34, 1080x2400 at 420 dpi, x86_64, serial `emulator-5554`, `agent-device 0.22.4`, `adb 1.0.41`.
- Hands-on coverage: 5-slide intro, empty and seeded sign-in, Home empty/populated/power off-on, device detail, alert settings, My Devices filters and compact cards, the full pairing wizard through a denied-location fallback, first-run guide and readings tour, Analytics tabs/day stepper, Me, dark mode, Me notifications, Quiet Hours, Home notifications filters, Weather, force-stop lifecycle, and a 48 second local API outage with recovery.
- Fixes verified on the rebuilt APK (installed base APK SHA-256 matched the build):
  - F-01, P2: powered-off device card left orphaned RH/Mold Risk labels and a green feed indicator. `app/src/components/dashboard/deviceCard.js` now shows `Current Mode: Off`, em-dash placeholders, and a muted feed style while off.
  - F-02, P2: alert settings Cancel kept switch changes and discarded only the threshold draft. `app/src/components/dashboard/alertSettings.js` now stages buzzer, tank, and threshold together; Cancel discards all three, while a valid back/backdrop/sheet-close commits all three. Invalid `19` still blocks back with the painted error.
- Open, not fixed: S-01, P3 server log warning `ERR_ERL_CREATED_IN_REQUEST_HANDLER` from `createSigninIpLimiter` and `createSigninEmailLimiter` at `server/src/lib/rateLimiter.ts:108,121`. Server tests were not rerun in this pass.
- Gates after fixes: app `tsc --noEmit` exit 0; ESLint 0 errors and 24 warnings; app `npm test` 42/42; incremental release `BUILD SUCCESSFUL` in 1m 03s; new bundle SHA `151bb9f4...`; fixed APK SHA `cacb3726...`.
- QA-only setup: `EXPO_PUBLIC_API_URL=http://10.0.2.2:3001`, temporary cleartext entry in the gitignored generated manifest (reverted after testing), debug keystore, x86_64-only ABI, minify off, local `uuidv7()` shim. The tested APK is therefore not reproducible from the committed manifest; do not treat it as a release build.
- Not exercised (full list in report section 9): sign-up/OTP, Google auth, forgot/change password, sign out, Me profile/password/connection/about/support, Device settings, QR pairing and location-allowed paths, Analytics search, Weather tabs, notification actions, rotation, TalkBack, iOS, physical hardware. Keyboard-up screenshots were not obtainable because the test IME reported `visible=false`.
- Independent review: not run; the xKCode/Haiku provider was unavailable. The two-file, 14-insertion/9-deletion diff was self-reviewed and device-retested only.
- Cleanup recorded in `cleanup.txt`: adb device list empty, emulator scope inactive, API service inactive, no listeners on 3001/55432/56379, no `mg-qa-*` containers, seeded env file deleted. No push or merge performed.

## Engineering execution mandate V2 (2026-12-19)

- Push addendum to the native QA section above: fork `feat/mobile-qol` was pushed and fast-forwarded into PR #1 branch `feat/app-auth-integration` at `e1935bc`; V2 commits `16b16aa`, `81774f1`, `1fd6827` and subsequent bookkeeping commits followed on both branches; no merge. The pinned `docs/MANUAL_MOBILE_QA_REPORT.md` is not edited because its SHA-256 is inside `docs/qa/evidence/moldguard-native-20261219T1504/manifest.json`; this section is the live V2 record.
- Tooling probe: `/usr/bin/opencode` is `opencode-rune 2.6.3` (desktop playground, wrong binary); the OpenCode CLI is `/home/attila/.opencode/bin/opencode` v2.0.29. `/usr/bin/xkcode` is the Electron app and needs X; `/home/attila/.local/bin/xkiro` returned `OK` through the deepseek-v4.1-flash shim, not Haiku 5.5.

| Task | Priority | Owner | Depends on | Status / verification |
| --- | --- | --- | --- | --- |
| S-01: sign-in rate-limiter construction-scope fix | P1 | Hermes (implemented); OpenCode review completed (xKCode/Haiku blocked) | server tests | Implemented and verified; OpenCode review completed at 19ce61a with no blockers: lazy construction, not a throttling bypass (all eight throttling-behaviour tests in the 10-test red revision passed pre-fix; only the warning and store-at-setup assertions failed). Eager construction for IP, email and Google-link limiters. 11 new tests; 29/29 security, 136/136 full server, `tsc` clean; real Redis probe 401x5 -> 429, 5 controller calls, 2 keys, zero errors. |
| S-01 server regression tests | P1 | Hermes | S-01 fix | Complete: `server/src/lib/signinRateLimiter.test.ts` covers below/at/over, success-skip, distinct identities, shared IP, cross-IP email, concurrency, shared-store multi-instance, window expiry, fail-closed store error, setup-time and Google-link construction. |
| S-02: per-email sign-in lockout denial-of-service surface | P2 | decision needed | S-01 evidence | Confirmed on device in `moldguard-auth-20261219T1846`: five failed sign-ins for an email block even a correct password for 15 minutes from any IP. Pre-existing; tests assert the wrong-password bucket follows the email across IPs, not a correct-password attempt. Direct DB-lock probe returned 401 after removing the email bucket. No threshold change made. Options: accept, notify on lockout, or soften the per-email bucket. |
| Auth server coverage review | P2 | Hermes | baseline `npm test` | Baseline after S-01: 91 auth, 10 sensors, 29 security, 6 seed tests; `tsc` clean. Coverage summary in `docs/qa/V2_ACCEPTANCE_REPORT.md` section 3; no per-case matrix. |
| Native auth, OTP, Google, recovery, session QA | P2 | Hermes | emulator plus disposable server, real provider credentials | Partial (`moldguard-auth-20261219T1846`): Tested for happy sign-in, cold-start session persistence, Me identity, Log Out Cancel/Yes with DB revocation, signed-out relaunch, five wrong attempts -> `failed_attempts` 1..5 + `locked_until`, sixth correct rejected with generic error, and isolated DB-lock probe 401. Blocked: sign-up/OTP delivery, Google provider, Forgot Password completion (no real provider credentials/mailbox). Not tested: empty/malformed submit, change password, session-expiry wait, device settings/QR, UX, rotation, TalkBack, iOS, hardware. Evidence: `docs/qa/evidence/moldguard-auth-20261219T1846/`. |
| Native device settings, QR pairing, location QA | P3 | Hermes | emulator | Completed offline in `moldguard-p3-20261219T2146` on unchanged `e235d5dc` (no rebuild/backend): FirstPodGuide `Close guide`, Readings `Skip tour`, Device Settings entry + hardware-back return, full Wireless pairing (Deny/Allow/Continue without location/network/password/name/Complete), QR simulator `Done` -> Bluetooth, and pending-branch colour + 10-minute deadline captured. F-03 open (next row). Not exercised: Settings sub-sheets/edits, Remove Device, QR help/code entry, duplicate pairing, guide pages 2-5, Me sub-screens. Evidence: `docs/qa/evidence/moldguard-p3-20261219T2146/`. |
| F-03: resolved paired pod shows seeded values with a `No data` label | P2 | Hermes | product decision | Open, not fixed. Observed offline in `moldguard-p3-20261219T2146` at 628.7 s after pairing (deadline 600 s): QA P3 Pod shows `RH 52%`, `Mold Risk Low`, `Current Mode: Standby`, but Home card label `Open QA P3 Pod details, no data` and Devices row `On · No data`; no `Simulated`. Pairing insert `MainTabs.js:255-262` seeds `humidity: 52`, `water: 0`, `riskPercent: 15`, `risk: 'Low'` without `lastReadingAt`; sweep `MainTabs.js:85-110` only clears `readingsReadyAt`; `feedStatus` `deviceCard.js:15-20` keys `No data` on `lastReadingAt`. Online reproduction not run. Candidate fix: suppress seeded RH/Mold Risk when no reading exists (stamping `lastReadingAt` would fabricate a reading and show `Stale` after 30 s). |
| UX campaign and before/after evidence | P4 | Hermes | screenshots plus emulator | Full visual campaign not started; prior visual candidates remain open. Review follow-up in `4cf1c82` is device-verified in `e235d5dc` (run `moldguard-fix2-20261219T2023`): pixel counts prove muted off-state risk colour; the pending branch was separately device-verified in `moldguard-p3-20261219T2146`. Alert Settings state table passed; the greeting appears in the fix2 interactive snapshot after demo load and the earlier absence is treated as a tree/loading artifact. New P4 candidates: Home stays on Favorites after Complete and hides the new pod; password helper says 8 to 20 characters while Next stays enabled on 5 characters and then errors. |
| CI for app and server | P5 | Hermes | clean `npm ci` and test commands | Workflow committed at `1fd6827`; clean Node 24 worktree at `1fd6827` passed server 136 tests, build, Redis OTP 1/1, and app typecheck/lint (0 errors, 24 warnings)/42 tests. At `4cf1c82` the app glob collects 48 tests, green on host Node 24 and Node 26 (typecheck, lint 0 errors/24 warnings, 48/48). Hosted run 50475418178 failed with zero steps: "The job was not started because your account is locked due to a billing issue." User action: resolve GitHub billing, then rerun. PR #1 still shows no checks because the workflow lives only on the fork branch; do not call CI green. No Android APK build in CI. |
| Release configuration and build audit | P6 | Hermes | signing credentials decision | Audited; build Blocked: no signing material, no `eas.json`/`versionCode`, no production API/Google config, `config.js` localhost fallback. See `docs/qa/V2_ACCEPTANCE_REPORT.md` sections 9-10; no release APK produced. |
| Independent review | P7 | OpenCode CLI | S-01 diff | Completed by OpenCode CLI v2.0.29 on `opencode-go/deepseek-v4.1-flash` (not xKCode/Haiku, which stayed blocked): reviewed `04d7fb7`, `16b16aa`, `1fd6827` at `19ce61a`; no blockers; 2 SHOULD FIX fixed in `4cf1c82`, 2 OPTIONAL deferred. Evidence: `docs/qa/evidence/opencode-review-20261219/`. |
| Final acceptance report | P8 | Hermes | all above | Report written: `docs/qa/V2_ACCEPTANCE_REPORT.md` (complete status report; overall work partial; not production-ready). Remaining open items listed there. |

- S-01 evidence: `docs/qa/evidence/s01-rate-limiter-20261219/` (README, raw red/green logs, real-Redis probe, bare-import probe, manifest). Fail-closed trade-off: a Redis store failure returns 500; signup/reset quota remains fail-open. `createDefaultAuthRouter` is a function reference; bare route import is clean, and `index.ts` connects Redis before `createApp()`.
- Attribution: Hermes implemented S-01 and the review follow-up; OpenCode CLI v2.0.29 at `/home/attila/.opencode/bin/opencode` performed the independent review on `opencode-go/deepseek-v4.1-flash` (review of `19ce61a`; fixes in `4cf1c82`; not re-reviewed). xKCode/Haiku stayed blocked and was not used.
- CI evidence: `docs/qa/evidence/ci-20261219/` (README, redacted run metadata/jobs/annotations, upstream query, workflow snapshot and clean Node 24 logs; manifest). Upstream Actions runs for `1fd6827` = 0 and PR #1 reports no checks. Billing lock on the fork owner is a user action item.
- Native auth evidence: `docs/qa/evidence/moldguard-auth-20261219T1846/` (11 screenshots, API log, DB-lock probe, lockout result, README, cleanup, manifest). Device sign-in through the real default router produced one API log line and zero `ERR_ERL`; S-02 reproduced on device.
- V2 acceptance report: `docs/qa/V2_ACCEPTANCE_REPORT.md` (completed/tested/blocked/unverified; not production-ready).
- OpenCode independent review: `docs/qa/evidence/opencode-review-20261219/` (review output, README, manifest). Reviewer: CLI v2.0.29, `opencode-go/deepseek-v4.1-flash`; reviewed `19ce61a`; 2 SHOULD FIX fixed in `4cf1c82`; both fixes rebuilt as `e235d5dc` and device-verified in `moldguard-fix2-20261219T2023`; not re-reviewed by OpenCode.
- Review-fix device evidence: `docs/qa/evidence/moldguard-fix2-20261219T2023/` (12 frames, 3 derived colour crops, `color-check.json`, `alert-settings-result.json`, API log, build/run logs, README, cleanup, manifest). QA-only APK `e235d5dc...`; old APK `cacb3726`; temporary cleartext override reverted.
