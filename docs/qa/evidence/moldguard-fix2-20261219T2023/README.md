# Review-fix device verification — moldguard-fix2-20261219T2023

Date: 2026-12-19 (Asia/Manila). Device: AVD `Pixel_8_API_34`, serial `emulator-5554`, Android 14 / API 34, x86_64, 1080x2400 at 420 dpi. App: `com.moldguard.mobile` 1.0.0. Build base: `4cf1c82`; parent docs commit: `2c791e7`.

## Artifact chain

- Previous tested APK: `cacb37260e8ca916facf967fba8356d7f70c16b13053e41fdb880fefa78b5edb` (63,813,205 bytes), bundle `151bb9f4f68fed52b7abc0dffb54cf496c7d1e94596c20204b10433f3e16adc1` (1,823,536 bytes). Preserved only until cleanup; hash recorded here.
- Review-fix APK: `e235d5dc1214601bf5cdda367ba632ed0bf8cda4dedca65702c5ab92272c6d18` (63,813,925 bytes), bundle `ffeb23f52ccf8a88ec69a0a2206264bdf1a1fc11222e6529b56a2562698aec3c` (1,824,256 bytes). The pulled on-device `base.apk` hash matched this build (`installed_hash_matches=True`).
- Build: `BUILD SUCCESSFUL in 52s`, x86_64 only, minify off, debug keystore. The bundle has exactly one `http://10.0.2.2:3001`, zero LAN URLs, zero `http://localhost:3001`, and one each of `parseAlertThreshold` and `alertSettingsChanges`. `build-log.txt` is the raw Gradle log; it contains `/home/attila/...` paths and no `.env.local` values (checked against the actual env values without printing them).
- QA-only cleartext was added to the gitignored generated `AndroidManifest.xml` for `http://10.0.2.2:3001`; the merged manifest showed `usesCleartextTraffic="true"`. The source override was reverted after testing; the source manifest now has zero occurrences.
- There is no matched old-APK recapture. The prior run's `12-home-power-off.png` is from `cacb3726` under a different QA state; the fix2 frames are all from `e235d5dc`.

Backend: disposable Postgres 16.15 on `127.0.0.1:55432` with `citext`, a local `uuidv7()` shim and `0001_init`; Redis 7 on `127.0.0.1:56379`; API on `127.0.0.1:3001` via `tsx` with scratch env and `DOTENV_CONFIG_PATH=/dev/null`. Seeded synthetic account: `qa.happy@example.com` (`MoldGuard QA`); password was only in the deleted scratch env. Fresh install opened the five-slide intro (Slide 1 through Slide 5, reached with four `Next` presses); I navigated it to Sign In (no intro frames retained in this run), signed in through the real default router, and loaded demo data. `api-server.txt` has 1 line (`Backend successfully started at PORT:  3001`) and zero `ERR_ERL_CREATED_IN_REQUEST_HANDLER`.

## F-01 — off-state Mold Risk colour (review finding 2)

- `03-home-populated.png`: Living Room Pod on. `04-home-power-off.png`: after tapping `Living Room Pod power`; the accessibility label became `Open Living Room Pod details, off, simulated, favorite`, the switch is unchecked, and vision confirmed the Home card shows `Current Mode: Off` with a muted dash and muted warning icon. `05-device-details.png` was captured later, after toggling the pod back on and before opening the alert sheet.
- Pixel counts within +/-36 per channel (`color-check.json`): Living Room on **1,226 amber** (Medium risk); off **0 amber/green/red** and **495 muted**; Bedroom still-on control **642 green** (Low risk). At capture Living Room was Medium/amber when on and Bedroom was Low/green.
- Vision check on `04-home-power-off.png` confirmed the Mold Risk dash and warning-triangle icon are muted/neutral, with `Current Mode: Off` and a clearly off card.
- `color-on-crop.png`, `color-off-crop.png` and `color-bedroom_control-crop.png` are derived crops of the full frames, not independent device captures.

## F-02 — Alert Settings matrix (review finding 1)

Values below are from `alert-settings-result.json`; `threshold/buzzer/tank`:

1. Baseline `60/on/on` (`06-alert-baseline.png`).
2. Stage `65/off/off` (`07-alert-staged.png`); Cancel; reopen → `60/on/on` (`08-alert-cancel-discarded.png`): Cancel discarded all three staged fields.
3. Stage `65/off/off`; press back to commit; reopen → `65/off/off` (`09-alert-committed.png`).
4. Enter `19`; back keeps the sheet open. Full snapshot shows draft `19` and error `Enter a number from 20 to 80.` (`10-alert-invalid-blocked.png`). The `-i` snapshot omitted that static TextView; the aborted first script therefore failed its assertion even though the sheet stayed open.
5. Cancel discards the invalid draft; reopen → still `65/off/off`. Reset to `60/on/on`, back commit; reopen → `60/on/on` (`11-alert-baseline-after-reset.png`); back closes; Home (`12-home-final.png`).

Harness notes: the first script (`alert-run1-aborted.txt`) staged and cancelled correctly, committed `65/off/off`, then aborted at the invalid assertion. It pressed back twice (both blocked, sheet still open with `19`); `in_note` in `alert-settings-result.json` records that. The continuation (`alert-run2-continuation.txt`) verified the error using a full snapshot, then completed Cancel, reset, commit and close. `10-alert-invalid-blocked.png` was captured while the sheet was in that aborted-state screen. Frames `06`-`10` are from the first script; `11`-`12` are from the continuation.

## Not done / limits

- P3 was not exercised in this fix2 run; it was exercised in the separate offline `moldguard-p3-20261219T2146` run on the same `e235d5dc...` build (no backend/rebuild). That run covered Device Settings entry/back, QR simulator, full Wireless pairing, location prompt Deny/Allow/Continue without location, and removed the pending-branch caveat. Still untested there: Device Settings sub-sheets/edits, Remove Device, duplicate pairing, QR help/code entry, guide pages 2-5 and Me sub-screens. Permission revocation is not applicable: the package declares no location/camera permission; real camera scanning is not implemented.
- P4 UX campaign not started; prior visual candidates remain open. The greeting `Hi, MoldGuard QA!` did appear in the fix2 interactive snapshot after demo data loaded, while static validation error labels are omitted by `-i` and visible in a full snapshot; the earlier auth-run absence is treated as a tree/loading artifact, not an accessibility defect.
- The two review fixes were **not re-reviewed** by OpenCode. `e235d5dc` is QA-only (debug keystore, x86_64, minify off) and not shippable. S-02, release signing/config, hosted CI billing lock and the two OPTIONAL review items remain open.

## Cleanup

See `cleanup.txt`: adb empty, `mg-fix2-api` and `qa-emu-fix2` inactive, no listeners on 3001/55432/56379, no `mg-fix2-*` containers, scratch env/initializer and temp APKs removed, source cleartext override reverted, credential-literal scans returned 0 across scratch/run/docs.

## Evidence (23 indexed files plus `manifest.json`)

`01-signin.png`, `02-home-empty.png`, `03-home-populated.png`, `04-home-power-off.png`, `05-device-details.png`, `06-alert-baseline.png`, `07-alert-staged.png`, `08-alert-cancel-discarded.png`, `09-alert-committed.png`, `10-alert-invalid-blocked.png`, `11-alert-baseline-after-reset.png`, `12-home-final.png`; `color-check.json`; `color-on-crop.png`, `color-off-crop.png`, `color-bedroom_control-crop.png` (derived); `alert-settings-result.json`; `api-server.txt`; `build-log.txt`; `alert-run1-aborted.txt`; `alert-run2-continuation.txt`; `cleanup.txt`; `README.md`.
