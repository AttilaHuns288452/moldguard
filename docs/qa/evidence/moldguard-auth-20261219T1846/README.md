# Native auth QA run — moldguard-auth-20261219T1846

Date: 2026-12-19 (Asia/Manila). Device: AVD `Pixel_8_API_34`, `emulator-5554`, Android 14 / API 34, x86_64, 1080x2400 at 420 dpi. App: `com.moldguard.mobile` 1.0.0; tested APK SHA-256 `cacb37260e8ca916facf967fba8356d7f70c16b13053e41fdb880fefa78b5edb` (the QA build from the prior run; at the time of this run no app runtime code had changed since cacb3726. The later review fix `4cf1c82` postdates this run and was rebuilt as `e235d5dc...` and device-verified in `moldguard-fix2-20261219T2023`; this auth run's pinned APK remains `cacb3726`).

Backend: disposable Postgres 16.15 on `127.0.0.1:55432` with `citext`, a local `uuidv7()` shim, and the real `0001_init` migration; Redis 7 on `127.0.0.1:56379`; API on `127.0.0.1:3001` via `tsx` with a scratch env file and `DOTENV_CONFIG_PATH=/dev/null`. Seeded synthetic accounts: `qa.happy@example.com` (`MoldGuard QA`) and `qa.lock@example.com` (`Lockout QA`). Passwords were only in the deleted scratch env and are not recorded here.

## Results

**Passed on device**

- Intro: four `Next` presses reached slide 5; `Sign In` opened the sign-in form. Frames `01` to `03`.
- Happy sign-in: filled `qa.happy@example.com` and a masked password; Sign In reached Home and vision confirmed `Hi, MoldGuard QA!`. One active DB session after sign-in. Frames `04`, `05`.
- Cold-start persistence: force-stop and relaunch stayed on Home, not Sign In. Frame `06`.
- Me screen: showed `MoldGuard QA`, `qa.happy@example.com`, and the settings list including `Log Out`. Frame `07`.
- Logout: `Log Out` opened a confirmation. `Cancel` returned to Me with the session still active (`active=1`). `Log Out -> Yes` returned to Sign In; DB `active=0`, `total=1`, `revoked_at=2026-12-19T10:55:50.441Z`. Frames `08`, `09`.
- Signed-out persistence: force-stop and relaunch stayed on the Sign In screen. Frame `10`.
- Account lockout: after resetting only the disposable DB/Redis QA state, five wrong-password attempts produced `failed_attempts` 1, 2, 3, 4, 5 and set `locked_until` on the fifth. A sixth attempt with the correct password stayed on Sign In showing `Invalid email or password` with zero sessions. Frame `11`; `lockout-result.json`. Redis email and IP buckets both showed `6` at capture (TTL 857 s at that moment). The UI frame does not distinguish 429 from 401.
- DB-lock isolation: `db-lockout-probe.json` deleted the email bucket first; the correct password then returned `401 {"error":"Invalid email or password"}` with the email bucket reset to `1` and the IP bucket `7`. The DB lockout alone rejects the correct password.
- S-01 runtime: the real default auth router produced one API log line (`Backend successfully started at PORT:  3001`) and zero `ERR_ERL_CREATED_IN_REQUEST_HANDLER` lines (`api-server.txt`).

**Blocked / not tested**

- **Blocked:** sign-up and OTP delivery/verification on device; Google sign-in (button observed, not tapped; requires a real provider token/client); Forgot Password completion (requires email delivery/mailbox). The disposable backend had placeholder Gmail/Google values and no mailbox. Server tests cover the logic separately (91 auth tests passed).
- **Not tested:** empty/malformed form submission (the form was only rendered empty, then filled correctly); change password; session expiry/refresh wait; 429-specific UI copy (it is intentionally the same generic message); device settings; QR/location pairing; rotation; TalkBack; iOS; physical hardware; UX changes. These are not passes.

## Findings and harness notes

- **Accessibility candidate not claimed:** the Home greeting `Hi, MoldGuard QA!` is visibly painted; it was absent from this auth run's interactive snapshot, but in the later fix2 run it appeared in the interactive tree after demo data loaded. A static validation error was omitted by `-i` but visible in a full snapshot. Treat the earlier absence as a tree/loading artifact, not an established accessibility defect; a dedicated full-tree audit was not done.
- **S-02 confirmed:** five failed attempts for an email block even a correct password for the 15-minute window from any IP. Tests assert this cross-IP bucket and the run reproduced it; the direct probe separately proved DB lockout. Thresholds were not changed; this remains a product decision.
- **Discarded first lockout attempt:** an earlier script targeted `label="Email"` after the field's label had changed to its value; it made only two valid attempts according to the DB and was reset and discarded. The retained lockout sequence used snapshot refs, verified value lengths, and started from a clean DB/Redis reset. The invalid attempt is not evidence and no frame from it remains.
- **No secrets in evidence:** the raw lockout result contains synthetic `@example.com` addresses and hash-prefixed Redis key labels only. The scratch env and Postgres initializer were deleted at cleanup.

## Files

`01-auth-intro.png` through `11-auth-lockout-blocked.png`; `api-server.txt` (deliberately `.txt`, because `docs/.gitignore` ignores `*.log`); `db-lockout-probe.json`; `lockout-result.json`; `cleanup.txt`; `manifest.json`.
