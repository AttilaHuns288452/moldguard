import assert from "node:assert/strict"
import { spawnSync } from "node:child_process"
import { randomUUID } from "node:crypto"
import { dirname, join } from "node:path"
import { test } from "node:test"
import { fileURLToPath } from "node:url"
import {
  AUTH_QUOTA_LIMITS,
  SENSOR_RATE_LIMIT,
  createAuthQuotaConsumer,
  sensorRateLimitKey,
  type AuthQuotaIdentity,
  type AuthQuotaRedisClient,
} from "./rateLimiter.js"
import {
  TRUST_PROXY_MAX_ENTRIES,
  parseEnv,
  parseTrustProxy,
  type TrustProxySetting,
} from "../config/envParser.js"
import { isSimulatorDeviceId } from "./simulatorDeviceId.js"

class FakeQuotaRedis implements AuthQuotaRedisClient {
  isOpen = true
  readonly counters = new Map<string, number>()
  failures = 0

  async eval(
    _script: string,
    options: { keys: string[]; arguments: string[] },
  ): Promise<unknown> {
    if (!this.isOpen) throw new Error("closed")
    const limit = Number(options.arguments[0])
    const windowMs = Number(options.arguments[1])
    assert.equal(windowMs, 15 * 60 * 1000)
    const key = options.keys[0]
    const next = (this.counters.get(key) ?? 0) + 1
    this.counters.set(key, next)
    return next <= limit ? 1 : 0
  }
}

const identity: AuthQuotaIdentity = { ip: "203.0.113.9", email: "person@example.com" }

test("signup quota allows the configured email budget then rejects", async () => {
  const redis = new FakeQuotaRedis()
  const consume = createAuthQuotaConsumer(redis)
  const limit = AUTH_QUOTA_LIMITS.signup.email

  for (let attempt = 0; attempt < limit; attempt += 1) {
    assert.equal(await consume("signup", identity), true)
  }
  assert.equal(await consume("signup", identity), false)
})

test("IP budget is enforced across distinct emails", async () => {
  const redis = new FakeQuotaRedis()
  const consume = createAuthQuotaConsumer(redis)
  const limit = AUTH_QUOTA_LIMITS.signup.ip

  for (let attempt = 0; attempt < limit; attempt += 1) {
    assert.equal(await consume("signup", { ip: identity.ip, email: `person${attempt}@example.com` }), true)
  }
  assert.equal(await consume("signup", { ip: identity.ip, email: "new@example.com" }), false)
})

test("quota keys hash the email and IP instead of storing them", async () => {
  const redis = new FakeQuotaRedis()
  const consume = createAuthQuotaConsumer(redis)

  await consume("password-reset", identity)

  const keys = [...redis.counters.keys()]
  assert.equal(keys.length, 2)
  for (const key of keys) {
    assert.equal(key.includes(identity.email), false)
    assert.equal(key.includes(identity.ip), false)
    assert.match(key, /^auth:quota:password-reset:(ip|email):[0-9a-f]{64}$/)
  }
})

test("quota fails open when the counter backend is unavailable", async () => {
  const closed = new FakeQuotaRedis()
  closed.isOpen = false
  assert.equal(await createAuthQuotaConsumer(closed)("signup", identity), true)

  const failing = new FakeQuotaRedis()
  failing.eval = async () => { throw new Error("redis down") }
  assert.equal(await createAuthQuotaConsumer(failing)("signup", identity), true)
})

test("sensor budget covers three pods polling every six seconds", () => {
  const pollIntervalMs = 6000
  const pollsPerPod = SENSOR_RATE_LIMIT.windowMs / pollIntervalMs
  assert.ok(
    SENSOR_RATE_LIMIT.limit > 3 * pollsPerPod,
    `limit ${SENSOR_RATE_LIMIT.limit} must exceed three pods (${3 * pollsPerPod}) per window`,
  )
  // Still a real cap: 2400 / 15 min is well below a free-for-all.
  assert.ok(SENSOR_RATE_LIMIT.limit / (SENSOR_RATE_LIMIT.windowMs / 1000) <= 3)
})

test("sensor limiter keys by authenticated user and falls back to IP", () => {
  assert.equal(sensorRateLimitKey({ auth: { userId: "user-1" }, ip: "203.0.113.9" }), "user:user-1")
  assert.equal(sensorRateLimitKey({ auth: { userId: "  user-2  " }, ip: "203.0.113.9" }), "user:user-2")
  assert.equal(sensorRateLimitKey({ ip: "203.0.113.9" }), "ip:203.0.113.9")
  assert.equal(sensorRateLimitKey({}), "ip:unknown")
})

test("sensor route only accepts ids created by the demo or pairing flow", () => {
  for (const deviceId of ["demo-pod", "demo-pod-living", "demo-pod-bedroom", "demo-pod-1764620000000", "pod-1"]) {
    assert.equal(isSimulatorDeviceId(deviceId), true, `${deviceId} is a simulator id`)
  }

  for (const deviceId of [
    "",
    "user-1",
    "device-abc",
    "jessica",
    "pod-",
    "POD-1",
    "demo-pod-living/../admin",
    "x".repeat(65),
  ]) {
    assert.equal(isSimulatorDeviceId(deviceId), false, `${deviceId} must not be simulated`)
  }
})

test("TRUST_PROXY is opt-in and accepts only documented values", () => {
  assert.equal(parseTrustProxy(undefined), undefined)
  assert.equal(parseTrustProxy("false"), false)
  assert.equal(parseTrustProxy("  false  "), false)
  assert.equal(parseTrustProxy("1"), 1)
  assert.equal(parseTrustProxy("10"), 10)

  const list = "loopback, 10.0.0.0/8, 127.0.0.1, ::1, fc00::/7, linklocal, uniquelocal"
  assert.deepEqual(parseTrustProxy(list), [
    "loopback",
    "10.0.0.0/8",
    "127.0.0.1",
    "::1",
    "fc00::/7",
    "linklocal",
    "uniquelocal",
  ])

  const maxEntries = Array.from(
    { length: TRUST_PROXY_MAX_ENTRIES },
    (_, index) => `10.0.0.${index + 1}`,
  ).join(",")
  const parsedMaxEntries = parseTrustProxy(maxEntries)
  assert.ok(Array.isArray(parsedMaxEntries))
  assert.equal(parsedMaxEntries.length, TRUST_PROXY_MAX_ENTRIES)
})

test("TRUST_PROXY rejects permissive, malformed, or unbounded values", () => {
  const tooManyEntries = Array.from(
    { length: TRUST_PROXY_MAX_ENTRIES + 1 },
    (_, index) => `10.0.0.${index + 1}`,
  ).join(",")
  const invalidValues = [
    "",
    " ",
    "true",
    "TRUE",
    "0",
    "01",
    "11",
    "1.5",
    "-1",
    "1e2",
    "false,1",
    "loopback,",
    "loopback,,10.0.0.1",
    "example.com",
    "127.0.0.1:8080",
    "10.0.0.0/33",
    "fc00::/129",
    "0.0.0.0/0",
    "::/0",
    "loopback/8",
    tooManyEntries,
  ]

  for (const value of invalidValues) {
    assert.throws(
      () => parseTrustProxy(value),
      /TRUST_PROXY/,
      `must reject ${JSON.stringify(value)}`,
    )
  }
})

const VALID_ENV = {
  NODE_ENV: "test",
  PORT: "3000",
  CORS_ORIGIN: "http://localhost:8081",
  REDIS_URL: "redis://localhost:6379",
  GOOGLE_CLIENT_ID: "client-id",
  GOOGLE_CLIENT_SECRET: "client-secret",
  GOOGLE_EMAIL: "user@example.com",
  GOOGLE_REDIRECT_URI: "http://localhost/callback",
  AUTH_OTP_SECRET: "auth-secret-".repeat(4),
  JWT_SECRET: "jwt-secret-".repeat(4),
}

test("env parsing leaves TRUST_PROXY unset by default", () => {
  const parsed = parseEnv(VALID_ENV)
  assert.equal(parsed.TRUST_PROXY, undefined)
  assert.equal(parsed.PORT, 3000)
  assert.deepEqual(parsed.CORS_ORIGIN, ["http://localhost:8081"])
})

test("env parsing accepts configured TRUST_PROXY values", () => {
  assert.equal(parseEnv({ ...VALID_ENV, TRUST_PROXY: "2" }).TRUST_PROXY, 2)
  assert.equal(parseEnv({ ...VALID_ENV, TRUST_PROXY: "false" }).TRUST_PROXY, false)
  assert.deepEqual(
    parseEnv({ ...VALID_ENV, TRUST_PROXY: "127.0.0.1, loopback" }).TRUST_PROXY,
    ["127.0.0.1", "loopback"],
  )
})

test("env parsing rejects invalid TRUST_PROXY values and identifies the field", () => {
  for (const value of ["true", "0", "11", "not-an-ip"]) {
    assert.throws(
      () => parseEnv({ ...VALID_ENV, TRUST_PROXY: value }),
      error => {
        assert.ok(error instanceof Error)
        assert.match(error.message, /TRUST_PROXY/)
        return true
      },
    )
  }
})

const SERVER_DIRECTORY = join(dirname(fileURLToPath(import.meta.url)), "../..")

function probeTrustProxy(trustProxy: string | undefined) {
  const childEnv = {
    ...process.env,
    NODE_ENV: "test",
    PORT: "3000",
    CORS_ORIGIN: undefined,
    REDIS_URL: "redis://localhost:6379",
    DATABASE_URL: "postgresql://probe:probe@127.0.0.1:5432/probe?schema=public",
    GOOGLE_CLIENT_ID: "probe-client",
    GOOGLE_CLIENT_SECRET: "probe-client-secret",
    GOOGLE_EMAIL: "probe@example.com",
    GOOGLE_REDIRECT_URI: "http://localhost/callback",
    GOOGLE_GMAIL_REFRESH_TOKEN: undefined,
    AUTH_OTP_SECRET: "probe-auth-secret-".repeat(3),
    JWT_SECRET: "probe-jwt-secret-".repeat(3),
    JWT_ISSUER: undefined,
    JWT_AUDIENCE: undefined,
    TRUST_PROXY: trustProxy,
    DOTENV_CONFIG_PATH: join(SERVER_DIRECTORY, `.env.test-${randomUUID()}`),
  }
  const script = `
    import express from "express"
    import { createApp } from "./src/app.ts"

    const app = createApp((request, response) => {
      response.json({ ip: request.ip })
    }, express.Router())

    const server = app.listen(0, "127.0.0.1", async () => {
      try {
        const address = server.address()
        const response = await fetch("http://127.0.0.1:" + address.port + "/api/auth/probe", {
          headers: { "x-forwarded-for": "203.0.113.7" },
        })
        const body = await response.json()
        console.log(JSON.stringify({ trustProxy: app.get("trust proxy"), ip: body.ip }))
      } finally {
        server.close()
      }
    })
  `
  const result = spawnSync(
    process.execPath,
    ["--import", "tsx", "--input-type=module", "--eval", script],
    { cwd: SERVER_DIRECTORY, env: childEnv, encoding: "utf8", windowsHide: true },
  )

  assert.equal(result.status, 0, `trust proxy probe failed: ${result.stderr}`)
  const output = result.stdout.trim().split("\n").at(-1) ?? ""
  return JSON.parse(output) as { trustProxy: TrustProxySetting; ip: string }
}

test("app leaves trust proxy disabled by default", () => {
  const result = probeTrustProxy(undefined)
  assert.equal(result.trustProxy, false)
  assert.equal(result.ip, "127.0.0.1")
})

test("app applies a configured TRUST_PROXY hop count to request.ip", () => {
  const result = probeTrustProxy("1")
  assert.equal(result.trustProxy, 1)
  assert.equal(result.ip, "203.0.113.7")
})

test("app applies a configured TRUST_PROXY list to request.ip", () => {
  const result = probeTrustProxy("127.0.0.1")
  assert.deepEqual(result.trustProxy, ["127.0.0.1"])
  assert.equal(result.ip, "203.0.113.7")
})
