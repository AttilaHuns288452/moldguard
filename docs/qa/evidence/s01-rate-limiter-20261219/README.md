# S-01 evidence: sign-in rate-limiter construction scope

Run date: 2026-12-19. Scope: `server/src/lib/rateLimiter.ts` and `server/src/lib/signinRateLimiter.test.ts`.

Root cause: the sign-in IP and email limiters (and the Google-link limiter) were built lazily inside the returned middleware closure. express-rate-limit's `creationStack` validation flags construction inside `Layer.handleRequest` (`ERR_ERL_CREATED_IN_REQUEST_HANDLER`), and `RedisStore.init` / `SCRIPT LOAD` was deferred until the first sign-in. All eight throttling-behaviour tests in the 10-test red revision passed on the unmodified code; the two pre-fix failures in that revision were the construction warning and the store-created-at-setup assertion. This was a construction-scope defect, not a throttling bypass.

## Files

- `01-red-test.txt`: pre-fix run, 8 pass / 2 fail (10 tests at that time; the Google-link test and the `waitFor` tightening were added afterwards). Failures were the warning test and the store-created-at-setup test.
- `02-green-single-suite.txt`: fixed code, 11/11 pass, zero validation/store-init noise.
- `03-green-security-suite.txt`: 29/29 pass.
- `04-green-full-server-suite.txt`: 91 auth + 10 sensors + 29 security + 6 seed tests, all pass.
- `05-green-build.txt`: `tsc` clean.
- `06-real-redis-probe.txt`: disposable Redis 7 on `127.0.0.1:56379`; statuses `401,401,401,401,401,429`, 5 controller calls, 2 Redis keys, zero captured errors.
- `07-bare-route-import.txt`: importing `authRoutes` with Redis unset prints `bare_import_ok function` and no warnings.

`createDefaultAuthRouter` is exported as a function reference. It is called after `redisClient.connect()` in `server/src/index.ts`; calling it explicitly without a connected Redis is expected to produce async store-init errors and is not a production boot path.

Intermediate runs emitted `ERR_ERL_STORE_REUSE` because the test harness reused one fake store object across two routers. That was a harness bug, fixed before the retained green logs.

A Redis store failure in sign-in returns `500` through `errorHandler` (`passOnStoreError` is left at its default `false`). That is a deliberate fail-closed trade-off; the signup/reset quota consumer remains documented as fail-open.

Raw log note: `01-red-test.txt` was captured from an earlier 10-test revision of the suite, before the Google-link case and the `FakeStore` refactor. To regenerate the red state, revert only the eager constructor call sites in `createSigninRateLimiter` and `createGoogleLinkRateLimiter` to the previous lazy `??=` pattern, while keeping the exported constants, the `LimiterStoreOptions` seam and the final 11-test suite; then run `tsx --test src/lib/signinRateLimiter.test.ts`. Reverting those three call sites against the final 11-test suite is expected to fail three tests: the sign-in construction-warning test, the Google-link eager-construction test, and the store-created-at-setup assertion inside the store-failure test. Absolute `/home/attila/...` stack paths remain in the raw logs for fidelity; the public fork and the prior QA logs already expose that username.

Known trade-off: the per-email failure bucket follows the account across client IPs and blocks even a correct password for the 15-minute window after five failures. This mirrors the existing account lockout in `userServices`, but it is an account-lockout denial-of-service surface for anyone who knows an address. The tests assert the cross-IP bucket behaviour with wrong passwords, not a correct-password attempt; this was not changed by S-01.

Response choice: `429` bodies are the same generic `Invalid email or password` message with no `Retry-After`, `RateLimit-*`, or `X-RateLimit-*` headers (`standardHeaders` and `legacyHeaders` are false). This avoids leaking account or policy state but means clients cannot tell how long to wait. The `LimiterStoreOptions.storeFactory` seam is dependency injection for tests and alternate stores; the production default remains `RedisStore`.

Manifest integrity note: this README and the manifest were regenerated after wording-only edits in a later bookkeeping commit; raw logs `01` to `07` are unchanged from commit `81774f1`. The README hash moved; the log hashes did not.
