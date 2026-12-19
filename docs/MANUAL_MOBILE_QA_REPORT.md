# MoldGuard Mobile: Manual Device QA Report

- Run ID: `moldguard-native-20261219T1504`
- Date: 2026-12-19, Asia/Manila
- Operator: Hermes Agent, operating the app directly through `agent-device 0.22.4` and ADB
- Repository: `/home/attila/Documents/Projects/moldguard-main`
- Branch: `feat/mobile-qol`, base commit `05cc96f` plus local fix and report changes
- Target: Android preview build, package `com.moldguard.mobile`, versionName `1.0.0`, versionCode `1`
- Evidence directory: `docs/qa/evidence/moldguard-native-20261219T1504/`
- Verdict: **Hands-on QA is complete for the exercised surfaces. Two real P2 defects were found, fixed, rebuilt, reinstalled and retested on device. This is not a release sign-off and does not cover every discoverable screen.**

## 1. What was actually operated

The real debug-signed release APK was built from the working tree, installed on the Android emulator, launched, and driven as a user through onboarding, sign-in, Home, device detail, alert settings, My Devices, the full pairing wizard, the new pod's first-run guide and readings tour, Analytics, Me, Me notifications, Quiet Hours, Home notifications, Weather, a force-stop lifecycle test, and a 48 second API outage followed by recovery.

I inspected the running UI through accessibility snapshots and took 76 screenshots. Key screens were inspected visually with the vision model: intro slides 1 and 2, Sign In, Home empty and populated, the pre-fix powered-off card, Living Room device detail, alert settings and its error states, the pairing location chooser, the first-run readings tour, the Analytics report, Me in dark mode, Notifications with the Needs attention filter, Weather, the fixed Home and Devices off-states, the fixed invalid-threshold sheet, and the offline and recovered sensor screen. The remaining captures were checked against the UI tree and file integrity, not all were individually vision-inspected.

The app under test uses only simulated sensor data and preview controls. No physical hardware was involved.

## 2. Device and environment facts

| Item | Value |
| --- | --- |
| Host | Linux Mint 22.3, X11, Acer Nitro AN515-57 |
| Emulator | `Pixel_8_API_34` on `emulator-5554` |
| Android | 14, API 34 |
| Model / ABI | `sdk_gphone64_x86_64`, x86_64 |
| Display | 1080 x 2400, 420 dpi |
| App package | `com.moldguard.mobile` / `.MainActivity` |
| Device tools | `agent-device 0.22.4`, `adb 1.0.41` (37.0.1), ADB keyboard helper |
| Emulator runtime | headless AVD in a 6 GiB `systemd-run --user` scope |
| Build | Gradle `:app:assembleRelease`, x86_64 only, minify off, debug keystore |
| API fixture | local Express server on port 3001, local PostgreSQL 16.15 and Redis 7 in disposable Docker containers |

The API fixture was started only for this run against loopback ports `55432` and `56379`. The hosted Neon and Upstash values in `server/.env` were never contacted. The migration in `server/prisma/migrations/0001_init/` was applied locally after installing the `citext` extension and a QA-only `uuidv7()` shim that maps to `gen_random_uuid()` because PostgreSQL 16 has no built-in `uuidv7()`. A disposable QA account was created with `server/scripts/seed-demo.mjs`. Sign-in returned 200 and created a local `user_sessions` row. The seed password was supplied through the environment and is not recorded here.

## 3. Build provenance and QA-only deviations

| Artifact | Value |
| --- | --- |
| Pre-fix APK | `app/android/app/build/outputs/apk/release/app-release.apk` built 15:03, 63,813,037 bytes |
| Pre-fix APK SHA-256 | `fbe7a5f9dd642687a42c63f275f30c5b7f67c1ed89228d0490ab4041f00fa161` |
| Pre-fix JS bundle SHA-256 | `5f7c25aef1ea33f4183d9da55cd3fa7d0ce5a04baae27dfd118e900a6c225ed6` (1,823,368 bytes) |
| Fixed APK | built 16:11, 63,813,205 bytes |
| Fixed APK SHA-256 | `cacb37260e8ca916facf967fba8356d7f70c16b13053e41fdb880fefa78b5edb` |
| Fixed JS bundle SHA-256 | `151bb9f4f68fed52b7abc0dffb54cf496c7d1e94596c20204b10433f3e16adc1` (1,823,536 bytes) |
| Installed base APK SHA-256 | `cacb37260e8ca916facf967fba8356d7f70c16b13053e41fdb880fefa78b5edb`, equal to the fixed build |

QA-only deviations, all local to this run:

- `EXPO_PUBLIC_API_URL=http://10.0.2.2:3001` was forced by the scratch build script so the emulator could reach the local API. `app/.env.local` was not modified.
- `android:usesCleartextTraffic="true"` was added only to the generated, gitignored `app/android/app/src/main/AndroidManifest.xml` so a release APK could talk to loopback HTTP. That edit was reverted after testing; the tracked tree has no cleartext change. The tested APK therefore is not reproducible from the committed manifest.
- The release APK is signed with the debug keystore, contains only the x86_64 ABI, and was built with minify disabled. It was built for QA, not distribution.
- The local database uses the `uuidv7()` shim described above.
- Containers, services and the seeded password environment file were removed during cleanup.

## 4. Verification levels

| Level | What it proves | What this run did |
| --- | --- | --- |
| Source inspection | The code appears logically correct. | Read `deviceCard.js`, `alertSettings.js`, `notifications.js`, `pairing.js`, `firstPodGuide.js`, `sensorDetails.js`, `MainTabs.js`, `useSensorFeed.js`, `sensors.js`, and related files. |
| Automated and scripted UI checks | A scripted interaction produces an expected result. | 42/42 app tests, `tsc --noEmit` clean, ESLint 0 errors and 24 pre-existing warnings; scripted `agent-device` taps and assertions with saved snapshots. |
| Hands-on visual QA | The running application looks and behaves correctly when actually operated. | Drove the emulator directly, captured screenshots and UI trees, vision-inspected key screens, fixed two defects, rebuilt, reinstalled, and repeated the affected interactions. |

A scripted pass alone is not treated as visual QA; a vision-observed screenshot alone is not treated as a functional pass. Where only source was checked, the item below is marked unverified.

## 5. Screen inventory and manual test results

| Area / screen | What I drove | Result | Evidence |
| --- | --- | --- | --- |
| Splash and 5-slide intro | Waited for splash; pressed `Next` through all five slides; used the final `Sign In` button. | Pass: all slides rendered, pagination updated, final CTA reached. | `01-intro-slide1.png`, `02-intro-slide2.png`, `03-intro-slide3.png`, `04-intro-slide4.png`, `05-intro-slide5.png` |
| Sign In | Submitted empty form; saw `Enter a valid email address.`; filled the seeded account; keyboard never visibly opened; submitted; session row count moved from 1 to 2; landed on Home after the verification screen. | Pass for validation and authentication. Keyboard-up visuals are unverified because the test IME helper reported `visible=false`; the earlier `keyboard-open` capture was a duplicate and was removed. | `06-signin.png`, `07-signin-empty-error.png`, `08-signin-filled.png`, `10-post-signin.png` |
| Home, empty state | Opened Home with no pods; checked `Favorites`, `All Devices`, `Bedroom`; saw the empty prompt and `Add devices`. | Pass. | `10-post-signin.png` |
| Home, demo data and power | Loaded demo data; two pods appeared; powered Living Room off and on; later repeated on the fixed build. | F-01 found before fix; passed after fix. | Before: `11-home-populated.png`, `12-home-power-off.png`. After: `69-fixed-home-power-off.png` |
| Device detail (Home -> pod card) | Opened Living Room Pod; inspected water level and mold risk gauges, signal control, `Set Mold Risk Alerts`, `Turn off Living Room Pod`, and the preview note. | Screen rendered and navigation worked. The large `Turn off` control on this screen was not separately activated; power was verified on Home and the Devices tab. | `13-device-details.png` |
| Alert settings sheet | Baseline `60`, buzzer on, tank on; invalid `19` blocked back and showed the red error; changed values; closed by Cancel and by back; reopened to read persisted values; repeated after the fix. | F-02 found before fix; passed after fix. | Before: `14-alert-settings.png` through `21-alert-reopened-after-cancel.png`. After: `71-fixed-alert-staged.png`, `72-fixed-alert-cancel-discarded.png`, `73-fixed-alert-back-commits.png`, `74-fixed-alert-invalid.png` |
| My Devices tab | Viewed Favorites, All Devices and Bedroom; toggled Living Room power; observed the compact card in off and on states; confirmed three pods after pairing and after the APK upgrade. | Pass; compact off-state was already coherent and remained so. | `24-devices-tab.png`, `39-devices-after-pairing.png`, `63-devices-after-ready.png`, `70-fixed-devices-power-off.png`, `76-fixed-devices-three-pods.png` |
| Pairing wizard | Chose Wireless; passed the Power Up step; selected `MoldGuard_Pod_8F2A`; denied the custom location prompt; continued without location; saw Connecting and Found it; chose `Home_WIFI_5G`; submitted an empty password; entered an 8-character sample network password; waited through pairing; skipped naming; completed. | Pass. A third pod named `MoldGuard Pod` appeared in the Bedroom and moved from `Collecting readings` to ready readings after its 10 minute window. | `25-pairing-start.png` through `35-pairing-password-error.png`, `37-pairing-name.png`, `38-pairing-complete.png`, `39-devices-after-pairing.png`, `40-first-run-guide-p1.png`, `64-living-room-tour-overlay.png` |
| First-run guide and readings tour | Opening a new pod showed `Welcome to MoldGuard`; Close advanced to the readings tour; Skip tour dismissed it. Opening Living Room later went straight to SensorDetails, indicating the tour flag persisted for that pod. | Pass for display, dismissal and the persisted skip on the same pod. | `40-first-run-guide-p1.png`, `41-readings-tour-first-open.png`, `42-readings-tour-first-open-stable.png`, `65-living-room-sensor-details.png` |
| Living Room and MoldGuard sensor details | Read `Last reading`, Mold Risk Index, relative humidity, ambient temperature, surface dew point, tank level, device fault; saw the pending state for the new pod; confirmed recovery after outage. | Pass; all values shown honestly with `Sample feed` labels. | `43-moldguard-pod-waiting-details.png`, `65-living-room-sensor-details.png`, `77-pre-network-loss.png`, `78-api-unreachable.png`, `79-api-recovered.png` |
| Analytics | Opened Living Room analytics; switched through Mold Risk, Dehumidifier, Water Tank and Power Saved; used Previous day and Next day; attempted to scroll to the report bottom. | Pass: limited-history copy is honest and the chart shows only the latest reading. The report fits on one screen; no hidden content below. | `44-analytics-tab.png`, `45-analytics-report.png`, `46-analytics-dehumidifier.png`, `47-analytics-water-tank.png`, `48-analytics-power-saved.png`, `49-analytics-previous-day.png`, `50-analytics-next-day.png` |
| Me and theme | Viewed Me rows; enabled Dark Mode and verified actual dark surfaces; reverted to light theme. | Pass. Dark Mode changes background, cards, text, icons, dialogs and navigation, not just the switch. | `52-me-tab.png`, `53-me-dark-mode.png`, `54-me-light-restored.png` |
| Me notifications and Quiet Hours | Opened Me -> Notifications; opened System and saw Device Sharing, Firmware Update and New Device Found switches; opened Do Not Disturb; opened Quiet Hours; closed it with system back. | Pass for the exercised paths. The full-screen backdrop button target resolves to the sheet center in automation, so closure was verified with system back. | `55-me-notifications.png`, `56-notifications-system.png`, `57-notifications-dnd.png`, `58-quiet-hours.png`, `59-after-quiet-hours-back.png` |
| Home bell notifications | Opened Notifications from Home; saw the summary, Needs attention and Updates sections; switched all three filters; verified the waiting-era entries and later ready entries. | Pass for list rendering and filtering. The empty `Needs attention` result was legitimate after the tank cycle reset. View device and Mark all as read were not exercised. | `60-home-notifications.png`, `61-notifications-needs-attention.png`, `62-notifications-updates.png` |
| Weather | Opened the sample forecast from Home; observed current conditions, hourly list and seven-day list. | Rendered with demo-data label. Temperature, Rain and Wind tabs were not individually exercised. | `66-weather.png` |
| Lifecycle | Force-stopped the app, reopened it, verified session restored, no intro or guide replay, and later confirmed all three pods persisted across the in-place upgrade. | Pass. | `67-lifecycle-relaunch.png`, `76-fixed-devices-three-pods.png` |
| Network loss | Stopped the local API for 48 seconds while on Living Room sensor details; observed the stale message; restarted the API on a fresh transient unit; waited for the next poll. | Pass: at 47 s the screen read `Last reading 47 s ago · Showing last known values`; after recovery it read `Last reading 0 s ago` with updated values. | `77-pre-network-loss.png`, `78-api-unreachable.png`, `79-api-recovered.png` |

## 6. Findings ledger

### F-01: Powered-off device card left orphaned labels and a green feed indicator (P2, fixed)

- Area: Home device card; same rendering logic is shared by the Devices tab compact card's status.
- Repro: with at least one favorite pod, turn its power switch off on Home. Before the fix, `Current Mode` disappeared, `RH` and `Mold Risk` labels stayed with blank value areas, and `Feed` still showed a green `Simulated` dot on a grayed card.
- Expected: an off card should still state its mode and should either show neutral placeholders or hide the whole metric. The card must not imply live readings while powered off.
- Actual before fix: dangling `RH` and `Mold Risk` labels, no mode line, green feed text and dot. Captured in `12-home-power-off.png`.
- Source: `app/src/components/dashboard/deviceCard.js:132-138`. The mode line was conditional on `device.on`, and the RH and Mold Risk values passed `null` when off while their labels remained.
- Fix: always render the mode line as `Current Mode: Off` when off; show `—` for RH and Mold Risk while off; mute the feed text and dot. The compact card already derived `Off` and a muted dot from `device.on`, so no separate compact change was needed.
- Verification: typecheck and lint clean, tests 42/42; new APK installed with matching SHA; on-device snapshot and screenshot confirm `Current Mode: Off`, `—`, `—`, muted feed dot. Off then on restored live values. Evidence: `69-fixed-home-power-off.png`, `70-fixed-devices-power-off.png`, and the fixed build's UI tree.
- Residual P3 observation on the fixed card: the `—` placeholder for Mold Risk still uses the amber risk color while the card is off. It no longer looks blank, but it can still suggest a caution state. Not fixed in this pass.

### F-02: Alert settings Cancel kept switch changes while discarding only the threshold draft (P2, fixed)

- Area: `Set Mold Risk Alerts` sheet.
- Repro before fix: open the sheet; toggle `Pod Buzzer` off; change the threshold to `70`; press `Cancel`; reopen. The threshold came back as `60`, but the buzzer remained off. Controller state was written immediately for switches while the threshold was held in local draft state.
- Expected: `Cancel` discards every uncommitted change, including both switches and the threshold draft. A valid close action (Android back, backdrop or sheet dismissal) commits all three values. Invalid threshold input must keep the sheet open with an error.
- Actual before fix: Cancel discarded only the threshold and retained both switch changes. Closing by back or sheet dismissal retained only the threshold and dropped staged switch changes. Evidence: `21-alert-reopened-after-cancel.png`, `23-alert-after-cancel.png`, and earlier tree diffs.
- Source: `app/src/components/dashboard/alertSettings.js:15-35` and the two `onValueChange` handlers at lines 56-58 and 75-77.
- Fix: the sheet now stages threshold, buzzer and tank locally. `close()` validates the threshold and commits all three changes through `onChange`, then calls `onClose`. `Cancel` calls `onClose` directly and discards all staged values. `onBlur` validates only; it no longer commits.
- Verification on the fixed build: staged `70` with both switches off -> Cancel -> reopen showed `60`, buzzer on, tank on (`71`, `72`); `65` with tank off -> back -> reopen showed `65`, buzzer on, tank off (`73`); invalid `19` -> back kept the sheet open (`74`) and the red `Enter a number from 20 to 80.` footer was vision-confirmed. Baseline `60/on/on` was restored and confirmed by reopen.
- Accessibility note: the error text was not exposed as a node in the Android accessibility tree even though it is painted. The screen reader path was not verified and is listed as an accessibility verification gap.

### S-01: Server rate-limiter warning on each sign-in (P3, observed, not fixed)

- `api-server.log` records `ValidationError: express-rate-limit instance should be created at app initialization, not when responding to a request` (`ERR_ERL_CREATED_IN_REQUEST_HANDLER`) from `createSigninIpLimiter` at `server/src/lib/rateLimiter.ts:108` and `createSigninEmailLimiter` at `server/src/lib/rateLimiter.ts:121`.
- The limiters were constructed inside request handling. Sign-in still worked and the Redis-backed counters still returned 401/200 as expected, so this is logged as a server-side log-quality issue, not an app failure.
- Suggested direction: construct and reuse the limiters at router/app initialization instead of per request. Not fixed in this pass; server code was outside the mobile fix scope and no server tests were rerun.

### Investigated and closed as non-defects

- `MoldGuard Pod` showing `Readings within range` while it had recently been `waiting`: the 10 minute `readingsReadyAt` window had expired before the notification was checked; the waiting state is correctly gated in `notifications.js` by `readingAttention`.
- The `Water tank full` warning disappearing by the next check, and the tank later reading `8%` then `19%`: the simulator's tank cycle (`TANK_CYCLE_MS`, 3 hours) had wrapped and the tank restored to its lower range. The warning was not stale. `sensorSimulator.ts:75-82`.
- The threshold field appearing to lack an accessibility label in the UI tree: the `TextInput` already has `accessibilityLabel="High mold risk threshold, 20 to 80 percent relative humidity"` in source (`alertSettings.js:72-73`) and the shared wrapper forwards props (`theme.js:147-152`). `agent-device` reports an EditText's text as its label, which explains the mismatch. Screen-reader announcement itself was not tested.

## 7. Other observations not fixed

- The custom `Allow location access for pairing?` sheet imitates the Android permission dialog with vendor wording and shows no selected state on `Precise` or `Approximate` until one is tapped. It rendered cleanly and the Deny path worked, but this is a P3 trust and clarity concern.
- First open of a new pod presents two consecutive onboarding layers: the `Welcome to MoldGuard` guide, then the `Readings tour` for the same pod. This is functional but adds one extra dismissal step.
- Weather units are inconsistent on the same screen: `28°C` and `Sample forecast` versus `Feels like 28°`, `32°` and `23°` with no unit.
- Long single-colour empty areas on Home and the onboarding screen remain visually sparse on a 2400 px tall display.
- Product cutout art is hard-cropped in the Home card and the signal/temperature tick labels in the alert sheet are 9 to 10 px.

## 8. Fixes and verification gates

Files changed:

- `app/src/components/dashboard/deviceCard.js`
- `app/src/components/dashboard/alertSettings.js`

Checks run after the edits:

- `npm run typecheck`: exit 0
- `npm run lint`: exit 0, 24 pre-existing warnings, 0 errors
- `npm test`: 42 passed, 0 failed
- Baseline drift: the task board's early baseline listed 26 app tests and 26 lint warnings; the board's later web-pass verification and this native pass report 42 tests, and the current lint count is 24 warnings.
- `git diff --check`: clean at the time of the checks
- Rebuild: `BUILD SUCCESSFUL` in 1m 03s on the incremental pass; a new bundle hash proves the JS changed, not just the APK timestamp
- Install: `adb install -r` succeeded; installed base APK SHA-256 equals the fixed build SHA-256
- Functional retest: F-01 on Home and compact card; F-02 cancel, commit, invalid and restore; network stale and recovery; lifecycle and three-pod persistence

Review status: the mission asked for an independent xKCode/Haiku review. That provider was unavailable in this session, and no independent review was run for these two diffs. The changes were self-reviewed against their callers (`DeviceCard` compact branch, `MainTabs.updateSelectedAlerts`, `SwipeableSheet.onDismiss`) and verified by the checks above.

## 9. Untested areas and limitations

The following were not manually driven in this run and must not be read as passing:

- Sign-up, email OTP delivery, OTP verify, resend and rate limits; forgot password and reset password; Google sign-in; change password; sign out.
- Me -> Profile details, Password, Connection Mode, About application, Support and User Guide, and Log Out; Device settings; device manage/edit/remove/favorite flows from the overflow menu.
- QR-code pairing branch, manual network entry, Bluetooth off state, location Allow paths (`While using the app`, `Allow this time only`), and the `Previous`/swipe gestures inside the readings tour.
- Analytics search and device picker; Weather Temperature/Rain/Wind tabs; `View device` and `Mark all as read` actions in Notifications.
- Rotation, other display densities and font scales, TalkBack traversal, backgrounding the app mid-request, Android permission dialogs, deep links, push or local notifications, iOS, and any physical device.
- Real hardware, live MQTT/ESP32 data, HTTPS production builds, and any backend behaviour beyond the local fixture. Server tests were not rerun.
- The explicit `Turn off Living Room Pod` control on the device detail screen was only viewed; power toggling was exercised on the Home and Devices cards.

Keyboard-up screenshots could not be captured honestly: `agent-device` used the headless test IME and reported the keyboard as not visible. The false `keyboard-open` duplicate was removed rather than reported as evidence.

## 10. Evidence and cleanup

- Screenshots and logs: `docs/qa/evidence/moldguard-native-20261219T1504/`
- Screenshot count: 76 PNGs, plus `api-server.log` and `cleanup.txt`; `manifest.json` indexes those 78 files.
- Machine-readable ledger: `docs/qa/evidence/moldguard-native-20261219T1504/manifest.json`
- Run-side raw tool outputs and the interactive driver scripts are kept under `/home/attila/.hermes/team/projects/ai-infrastructure-audit/android-qa/runs/moldguard-native-20261219T1504/` and `/home/attila/.hermes/cache/scratch/` and are not part of the repository commit.
- `cleanup.txt` records: emulator scope inactive, API service inactive, no listeners on ports 3001, 55432 or 56379, no devices attached, no QA containers remaining. The seeded password environment file was deleted.
- Two captures were deleted on purpose because they were byte-identical duplicates: `36-pairing-joining.png` duplicated the retained name-step frame `37-pairing-name.png`, and `51-analytics-report-bottom.png` duplicated the retained `50-analytics-next-day.png` (the report fits one screen). The retained frames are the canonical evidence.

## 11. Final acceptance checklist

| Deliverable | Status |
| --- | --- |
| Device and environment information | Complete (section 2) |
| Screen inventory | Complete for the exercised surfaces (section 5) |
| Manual testing checklist and results | Complete for the exercised surfaces (section 5) |
| Screenshot evidence | 76 PNGs in `docs/qa/evidence/moldguard-native-20261219T1504/` |
| Visual QA report | Complete; key screens vision-inspected |
| Functional bug report | F-01, F-02, S-01 (section 6) |
| Edge-case report | Empty sign-in, alert cancel/back, empty pairing password, location deny, offline, lifecycle (sections 5 and 6) |
| Implemented fixes | F-01 and F-02 (section 8) |
| Before-and-after comparisons | `12-home-power-off.png` vs `69-fixed-home-power-off.png` and `70-fixed-devices-power-off.png`; `21-alert-reopened-after-cancel.png` and `23-alert-after-cancel.png` vs `71-fixed-alert-staged.png` to `74-fixed-alert-invalid.png` |
| Independent review result | Not run; xKCode provider unavailable (section 8) |
| Remaining problems and untested areas | Section 7 and section 9 |
| Final acceptance assessment | Hands-on QA complete for the exercised surfaces; not a full release sign-off |

### Relationship to the earlier web pass

`docs/AGENT_TASK_BOARD.md` records a separate earlier pass that used headless Chromium, Playwright checks and a web export, and states that native runtime checks were not available then. That work is not re-run or re-verified here; this report covers the first hands-on Android run. No prior `docs/MANUAL_MOBILE_QA_REPORT.md` existed in this working tree when this run began, so this file is the native-run record. The earlier web pass's 68-check Playwright result and its P3 backlog remain documented in the task board rather than being folded into this native run's claims.

## 12. Operator conclusion

I drove the app, saw the failures, changed the two owning components, rebuilt, reinstalled and drove it again. The two bugs that would have survived a build-only or test-only check are fixed and the fixed states are captured visually. The remaining unverified areas are listed plainly above; the next useful QA pass is a sweep of the secondary Me/settings screens, sign-up and OTP, and the non-taken pairing branches, followed by an independent review of the two small diffs.
