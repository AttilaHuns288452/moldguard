# S-01 evidence: sign-in rate-limiter construction scope

Run date: 2026-12-19. Scope: `server/src/lib/rateLimiter.ts` and `server/src/lib/signinRateLimiter.test.ts`.

Root cause: the sign-in IP and email limiters (and the Google-link limiter) were built lazily inside the returned middleware closure. express-rate-limit's `creationStack` validation flags construction inside `Layer.handleRequest` (`ERR_ERL_CREATED_IN_REQUEST_HANDLER`), and `RedisStore.init` / `SCRIPT LOAD` was deferred until the first sign-in. All eight throttling-behaviour tests passed on the unmodified code; the two pre-fix failures were the construction warning and the store-created-at-setup assertion. This was a construction-scope defect, not a throttling bypass.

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

Raw log note: `01-red-test.txt` was captured from an earlier 10-test revision of the suite, before the Google-link case and the `FakeStore` refactor. To regenerate the red state, restore `server/src/lib/rateLimiter.ts` from `e1935bc` and run the final suite. Absolute `/home/attila/...` stack paths remain in the raw logs for fidelity; the public fork and the prior QA logs already expose that username.

Known trade-off: the per-email failure bucket follows the account across client IPs and blocks even a correct password for the 15-minute window after five failures. This matches the existing account lockout in `userServices`, and the test suite asserts it, but it is an account-lockout denial-of-service surface for anyone who knows an address. This was not changed by S-01.

Response choice: `429` bodies are the same generic `Invalid email or password` message with no `Retry-After`, `RateLimit-*`, or `X-RateLimit-*` headers (`standardHeaders` and `legacyHeaders` are false). This avoids leaking account or policy state but means clients cannot tell how long to wait. The `LimiterStoreOptions.storeFactory` seam is dependency injection for tests and alternate stores; the production default remains `RedisStore`.
