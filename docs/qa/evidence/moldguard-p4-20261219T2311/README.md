# Offline P4 device retest — moldguard-p4-20261219T2311

Date: 2026-12-19 (Asia/Manila). Device: AVD `Pixel_8_API_34`, serial `emulator-5554`, Android 14 / API 34, x86_64, 1080x2400 at 420 dpi. App: `com.moldguard.mobile` 1.0.0. Source: `e860c86a97f7e7d7f8acfc79c503e5e2fa78ed52`; QA docs at `7298203`. Build: QA APK `c8e546e1db5a268498fbef52090f9fb58e75a2b1d51565fbc933e1b036d303b2` (63,814,201 bytes), bundle `edff94521b32a8ecc5c7913f3aa8a31bdd71eb80754511ec61bb241385140a9f` (1,824,528 bytes). The QA-only cleartext attribute was added to the untracked generated manifest for the build, observed `usesCleartextTraffic="true"` in the merged manifest, then reverted. No backend was running; this is an offline retest.

Install: `adb install -r` over the versionCode 1 build succeeded. On-device `base.apk` sha256 matched `c8e546e1…`; `versionCode=2`, `versionName=1.0.0`, `firstInstallTime=2026-12-19 20:24:38` unchanged, `lastUpdateTime=2026-12-19 23:11:12`. The merged manifest had `SYSTEM_ALERT_WINDOW_count=0`; installed `dumpsys package` had no `SYSTEM_ALERT_WINDOW` (and no CAMERA/location/Bluetooth/POST_NOTIFICATIONS). `app/app.json` declares `versionCode: 2` and `blockedPermissions: ["android.permission.SYSTEM_ALERT_WINDOW"]`; Expo config introspection keeps the permission only as a `uses-permission` node carrying `tools:node="remove"`; the durable removal was observed in the merged manifest and on-device dumpsys. `app/android` is untracked and a clean prebuild should be re-verified. Package facts: `device-package.txt`.

## What changed in this build

- **F-03 fix.** `createPairedPod` in `app/src/lib/sensors.js` builds a new pairing pod with no `humidity`, `water`, `riskPercent`, `risk` or `lastReadingAt`, and `MainTabs.js` calls it at Pairing Complete. `loadDemoData` keeps its explicit sample readings and now stamps `lastReadingAt = now` so demo pods read `Simulated` then `Stale`; that demo-load semantic was not exercised on the device in this run.
- **Pairing password copy.** The under-8 error now reads `Enter a sample password with 8 to 20 characters.` (`01-password-error-new-copy.png`).
- **Home filter.** Pairing Complete now sets both filters to `All Devices`. **Device proof is confounded:** `All Devices` was selected on Home before pairing to inspect the legacy pod (`00-home-all-devices-upgraded.png`), so this run cannot prove the filter change caused visibility. After Continue the interactive snapshot showed `All Devices` selected for Home, and the new QA P4 Pod was present below the fold after one scroll. The source change is real; a clean Favorites-before-pairing retest remains open (P4 candidate).
- **Config.** `versionCode: 2` and the overlay-permission block as above; CI concurrency added (see gates).

## Device results

1. **Legacy upgrade.** After install, the persisted `QA P3 Pod` showed `Open QA P3 Pod details, no data` and `No data`; no `52%`/`Low` survived. Persisted storage strips volatile readings, so the old in-memory defect could not survive a relaunch; the persisted pod is clean.
2. **Fresh pairing, offline.** Wireless -> Bluetooth preview pod -> Allow this time only -> Found it! -> Home_WIFI_5G -> 5-character password error with the new copy (`01`) -> valid 11-character sample -> Name `QA P4 Pod` (`02-name.png`) -> Complete (`03-complete.png`) -> Continue. A successful pairing also confirms the password copy and the paired-pod shape. The sample password value is not stored; `p4-actions.jsonl` records only `value_len`.
3. **Pending, 18.14 s after Continue.** Devices and Home showed `Open QA P4 Pod details, waiting`, `QA P4 Pod`, `Waiting`, switch present. Home frame: `05-home-after-continue.png` (after scrolling to the new card); Devices `04-devices-after-continue.png`; Home pending detail `06-home-pod-detail-pending.png` (`Collecting first readings`); `07-home-pending.png`.
4. **Deadline, 656.0 s after Continue** (`valid_deadline_check=true`). Home card: `Open QA P4 Pod details, no data`, RH `—`, Mold Risk `—`, no `52%`, no `Low`, no `Waiting`, no `NaN`/`undefined`/`null` (`08-home-after-deadline.png`). Home detail: `QA P4 Pod`, `Water Level: waiting for data`, `Mold Risk: waiting for data`, no `Collecting`, no bad values (`09-home-pod-detail-after-deadline.png`). Devices: `On · No data`, QA P4 card `Open QA P4 Pod details, no data` (`10-devices-after-deadline.png`). The first detail capture at 656 s showed `Living Room Pod` because a stale ref was pressed after a full-tree snapshot; that frame was retaken from a force-stopped cold open with a stable card rect and verified as QA P4 (`p4-detail-attribution.json`). The 417 s mid-window check and its frames are scratch-only in `p4-invalid-run` and are not evidence.
5. **Still open from this build.** Online API feed after pairing was not retested; `isSimulatorDeviceId` already has a `demo-pod-<epoch>` positive test. `deviceDetails.js:161` renders `—% tank` when water is absent (cosmetic, record only). Demo-loaded `Simulated`/`Stale` semantics, Notifications/Analytics with a zero-reading pod, and a clean Home Favorites-before-pairing proof remain unexercised.

## Gates

- App after: typecheck exit 0; lint 0 errors, 24 warnings; `node --test` 49/49 (host Node v26.8.1). Node 24 was not available on this host this round; CI pins Node 24, and the earlier clean Node 24 worktree proof remains at 42/42 for the prior tree.
- Server after: `npm run build` exit 0; tests 136/136 (91 auth + 10 sensors + 29 security + 6 seed), 0 fail. No server source changed for P4; the simulator-id positive test already includes `demo-pod-1764620000000`.
- Baseline at `05cc96f` (detached worktree, symlinked node_modules/generated client, server env symlink removed with the worktree): app 42/42, typecheck 2 pre-existing errors (CSS module declarations), lint 0 errors/24 warnings; server build exit 0, tests 125/125 (91/10/18/6). Logs: `p4-before-app-test.txt`, `p4-before-app-typecheck.txt`, `p4-before-app-lint.txt`, `p4-before-server-build.txt`, `p4-before-server-test2.txt`.
- CI: `.github/workflows/ci.yml` gains `concurrency` (`github.workflow-github.ref`, cancel in progress); YAML parse and jobs `app`/`server` checked. Hosted run remains blocked by the fork owner's GitHub billing lock; SHA pinning remains deferred.
- app.json introspection: `p4-expo-config.json`, `p4-expo-introspect.json`; QA build output facts: `build-facts.txt`.

## Cleanup

`cleanup.txt`: `agent-device close` ok; `adb emu kill`; `qa-emu-p5.scope` and `qa-p5-teardown.timer` inactive; `adb devices` empty; no listeners on 3001/55432/56379; no containers. Backend was never started. AVD data was not wiped and retains demo pods, `QA P3 Pod`, `QA P4 Pod` and the P4 test mutations. Invalid 417 s artifacts and the backup APK stay in scratch, not the repo.

## Frames (11 unique PNGs)

`00-home-all-devices-upgraded.png`, `01-password-error-new-copy.png`, `02-name.png`, `03-complete.png`, `04-devices-after-continue.png`, `05-home-after-continue.png`, `06-home-pod-detail-pending.png`, `07-home-pending.png`, `08-home-after-deadline.png`, `09-home-pod-detail-after-deadline.png`, `10-devices-after-deadline.png`. No derived crops.
