# MoldGuard V2 — Before and After the Session

Baseline for the measured delta: **`05cc96f`**, the `feat/mobile-qol` tip entering this QA/engineering session (`9238bff` is the upstream baseline it sits on; `04d7fb7^ = 05cc96f`). Earlier branch work `9238bff`→`05cc96f` (the `feat(app)` hardening commit) is inside PR #1 but not in the measured delta. So "before this session" here means the branch tip before the first session commit; if you mean before the whole branch work, the baseline is `9238bff`. Current source: **`e860c86`** plus this documentation commit. Device proof: QA APK `c8e546e1…` built from `e860c86`; prior QA APKs `cacb3726…`, `e235d5dc…`; the initial native QA pre-fix build was `fbe7a5f9…` on `05cc96f` base code.

No complete pre-session device screenshot set exists. The "before" visuals are the defect frames the first native QA pass captured on the baseline build (then `05cc96f` code plus local fix/report changes): the manual report lists them explicitly. The "after" visuals come from the fix2, P3 and P4 runs. Everything below is measured or captured; unproven items are labelled.

## Measured delta

| Signal | Before (`05cc96f`, measured in detached worktree) | After (`e860c86`) |
| --- | --- | --- |
| App unit tests | 42/42 | **49/49** (host Node v26.8.1) |
| App typecheck | **2 errors** (CSS module declarations) | **0 errors** |
| App lint | 0 errors / 24 warnings | 0 errors / 24 warnings |
| Server tests | 125/125 (91 auth, 10 sensors, 18 security, 6 seed) | **136/136** (91, 10, 29, 6) |
| Server build (`tsc`) | pass | pass |
| Sign-in rate-limiter log | 6 `ERR_ERL_CREATED_IN_REQUEST_HANDLER` lines in the native QA API log | 0 `ERR_ERL` lines after S-01; sign-in policy itself unchanged |
| CI | none | `.github/workflows/ci.yml` (app + server, Node 24) + concurrency group; locally proven at `1fd6827` on a clean Node 24 worktree; hosted run still blocked by fork-owner GitHub billing |
| Android versionCode | 1 | **2** (manifest + on-device dumpsys) |
| Overlay permission | `SYSTEM_ALERT_WINDOW` requested/installed | declared blocked in `app/app.json`; merged manifest count 0; on-device dumpsys absent |
| QA APK chain | `fbe7a5f9…` (pre-fix native QA) → `cacb3726…` (F-01/F-02) | `cacb3726…` → `e235d5dc…` (review fixes + fix2/P3 runs) → `c8e546e1…` (P4) |
| Evidence frames | No pre-session frame set (native QA produced 76 frames and the report in this session; the pre-fix build `fbe7a5f9…` is the visual baseline) | + 15 fix2, 29 P3, 11 P4 PNGs, all hash-manifested; five manifest chains pin the report hash |

Node 24 was not located on this host this round; the 49-test after run is host Node 26, and the earlier clean Node 24 worktree proof (42 tests at `1fd6827`) is retained as that point-in-time record. The before and after server totals are recorded in `p4-before-server-test2.txt` and `p4-server-test.txt` under `docs/qa/evidence/moldguard-p4-20261219T2311/`.

## What the app could and could not do

| Area | Before | After |
| --- | --- | --- |
| Power-off card / alert sheet | F-01: off-state card left orphaned labels and green feed indicator; F-02: Cancel kept switch changes while discarding only the threshold draft | F-01 fixed in `04d7fb7`; F-02 fixed in `04d7fb7`; fix2 device-verified both (`4cf1c82` review fixes: off-state risk colour muted; Alert Settings model + 6 tests). Off state and pending state were verified separately (fix2 off; P3 pending). |
| Auth server | S-01 warning: sign-in limiters created inside request handler; security tests 18 | Eager limiter construction (`16b16aa`), 11 new tests, 29 security, 136 total; real Redis probe 401×5 → 429; OpenCode review at `19ce61a`: no blockers |
| Review follow-ups | No independent review | OpenCode CLI `opencode-go/deepseek-v4.1-flash` review; 2 SHOULD FIX fixed in `4cf1c82`; 2 OPTIONAL: CI concurrency now added, action SHA pinning deferred |
| Pairing a pod (offline) | After the 10-minute wait the paired pod showed seeded `RH 52%` / `Mold Risk Low` while its label said `No data` (F-03, P3) | `createPairedPod` seeds no readings; after 656.0 s QA P4 Pod shows `no data`, dashes, and detail `waiting for data`, with no `52%`, `Low`, `Waiting`, `NaN` or `undefined` (P4). Loaded demo pods keep explicit sample values with a `lastReadingAt` stamp (`Simulated`, then `Stale`); that branch is code-reviewed only, and because persistence strips `lastReadingAt` on relaunch (pre-existing), demo pods show `No data` after restart. |
| Pairing password validation | Under-8 error said `at least 8 characters` while helper copy said `8 to 20` | Error and helper both say `8 to 20` (`01-password-error-new-copy.png`); 5-char submit is rejected |
| Home after Pairing Complete | Home stayed on persisted `Favorites`, hiding the non-favorite new pod | Source now sets Home and Devices filters to `All Devices` on Complete. Device proof is **confounded**: Home was already on All Devices before pairing in the P4 run; after Continue it showed All Devices selected and QA P4 Pod was present after scrolling. Clean Favorites-before-pairing retest remains open. |
| Permissions / release metadata | No versionCode in `app.json`; overlay permission declared | `versionCode: 2`, overlay permission blocked in `app/app.json` and absent from merged manifest + device; signing/keystore/`eas.json`/production config still absent |
| Device QA breadth | First native pass: onboarding, sign-in, demo, power, alert, pairing, guide, notifications, analytics, outage/recovery, 76 frames | Plus: auth 11 frames incl. lockout/DB-lock probe; P3 29 frames incl. guide/tour dismissal, Device Settings entry/back, full Wireless pairing, QR simulator + Done, location Deny/Allow/Continue without location, pending colour; P4 11 frames incl. upgrade, password copy, pending and 656 s deadline. Still untested: Device Settings sub-sheets/Remove Device, duplicate pairing, QR help/code entry, guide pages 2–5, Me sub-screens, online paired-pod feed, real camera. |

## Key evidence before → after

- **F-01:** `docs/qa/evidence/moldguard-native-20261219T1504/12-home-power-off.png` → `docs/qa/evidence/moldguard-fix2-20261219T2023/04-home-power-off.png` (manual report §8).
- **F-02:** native QA report §8 frames `14-alert-settings.png` through `21-alert-reopened-after-cancel.png` → fix2 `06-alert-baseline.png` through `12-home-final.png` (state matrix in `alert-settings-result.json`).
- **F-03:** P3 `22-home-after-deadline.png` and `27-devices-after-deadline.png` (values with `No data`) → P4 `08-home-after-deadline.png`, `09-home-pod-detail-after-deadline.png`, `10-devices-after-deadline.png` (no fabricated values).
- **Password copy:** P3 `16-password-error.png` → P4 `01-password-error-new-copy.png`.
- **S-01:** `docs/qa/evidence/moldguard-native-20261219T1504/api-server.log` (6 ERR_ERL) → fix2 `api-server.txt` (0) and `docs/qa/evidence/s01-rate-limiter-20261219/` (29 security, 136 full).
- **Pending colour:** P3 `20-home-pending.png` and `pending-color-check.json` (dash `#5F7386`; `Waiting` label fallback `#6B7C8C`).
- **P4 beta:** `docs/qa/evidence/moldguard-p4-20261219T2311/` (11 frames, 656 s result, detail re-attribution, gates, package facts, cleanup).

## Not achieved — why, and whose action

1. **Release-ready APK:** signing keystore, `eas.json`, `google-services.json`, production API URL and Google OAuth config do not exist. `app/src/lib/config.js` still falls back to `localhost:3001` in non-web builds without `EXPO_PUBLIC_API_URL`. QA APK `c8e546e1…` is debug-signed, x86_64-only, minify off. Owner action: supply signing/config.
2. **Hosted CI green:** workflow exists and is proven locally, but GitHub Actions refuses to start jobs for this fork account (`The job was not started because your account is locked due to a billing issue`). Owner action: resolve billing. PR #1 has no checks because the workflow is only on the fork branch.
3. **S-02 lockout decision:** five failed sign-ins for an email lock the credential for 15 minutes from every IP, including a correct password. Untouched by design; this is a security/product trade-off (accept, notify, or soften the per-email bucket). Owner decision required.
4. **Real provider paths:** OTP delivery, Google sign-in and forgot-password completion need real Google/Gmail credentials and a mailbox; only the UI/server paths with test fixtures exist. QR is a simulated preview with no camera dependency; Device Settings sub-sheets, Remove Device, duplicate pairing, Me sub-screens and guide pages 2–5 remain untested.
5. **Deferred engineering:** CI action SHA pinning, a second OpenCode review of `e860c86`, clean Favorites-before-pairing Home proof, online paired-pod feed retest, demo-load `Simulated`/`Stale` device check, and the `—% tank` cosmetic in `deviceDetails.js:161` (P4 candidate).
6. **The original manual report and P3 evidence are frozen point-in-time records** (`docs/MANUAL_MOBILE_QA_REPORT.md` sha `e77ecbf6…`; P3 README still says F-03 open at that time). The board and V2 acceptance report carry the current status.

## Bottom line

The defects, warnings, missing tests and stale states surfaced in this session are fixed and evidenced, and the app no longer fabricates paired-pod readings. The app is not shippable yet because release signing/config, hosted CI billing and real provider credentials are external, and S-02 needs a product decision. Remaining code follow-ups: clean Home-filter proof, the `—% tank` cosmetic, online paired-pod retest, and the wider UX/release sweep.
