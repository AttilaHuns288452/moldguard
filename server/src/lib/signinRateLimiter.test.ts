import assert from "node:assert/strict"
import { createServer, type Server } from "node:http"
import express, { type Express } from "express"
import { test } from "node:test"
import type { Store } from "express-rate-limit"
import { errorHandler } from "../middleware/errorHandler.js"
import {
  SIGNIN_EMAIL_LIMIT,
  SIGNIN_IP_LIMIT,
  SIGNIN_RATE_LIMIT_MESSAGE,
  SIGNIN_WINDOW_MS,
  createGoogleLinkRateLimiter,
  createSigninRateLimiter,
  type LimiterStoreOptions,
} from "./rateLimiter.js"

const WINDOW_MS = SIGNIN_WINDOW_MS

class TestClock {
  now = Date.now()

  advance(ms: number): void {
    this.now += ms
  }
}

interface Bucket {
  totalHits: number
  resetTime: number
}

interface SharedStoreState {
  buckets: Map<string, Bucket>
  failIncrement: boolean
}

class FakeStore implements Store {
  constructor(private readonly clock: TestClock, private readonly shared: SharedStoreState) {}

  async increment(key: string): Promise<{ totalHits: number; resetTime: Date }> {
    if (this.shared.failIncrement) throw new Error("store unavailable")
    const now = this.clock.now
    let bucket = this.shared.buckets.get(key)
    if (bucket === undefined || bucket.resetTime <= now) {
      bucket = { totalHits: 0, resetTime: now + WINDOW_MS }
      this.shared.buckets.set(key, bucket)
    }
    bucket.totalHits += 1
    return { totalHits: bucket.totalHits, resetTime: new Date(bucket.resetTime) }
  }

  async decrement(key: string): Promise<void> {
    const bucket = this.shared.buckets.get(key)
    if (bucket !== undefined && bucket.totalHits > 0) bucket.totalHits -= 1
  }

  async resetKey(key: string): Promise<void> {
    this.shared.buckets.delete(key)
  }
}

interface StoreSet {
  states: Map<string, SharedStoreState>
  factory: (prefix: string) => Store
}

function createStoreSet(clock: TestClock): StoreSet {
  const states = new Map<string, SharedStoreState>()
  return {
    states,
    factory: prefix => {
      let state = states.get(prefix)
      if (state === undefined) {
        state = { buckets: new Map<string, Bucket>(), failIncrement: false }
        states.set(prefix, state)
      }
      return new FakeStore(clock, state)
    },
  }
}

interface SignInCall {
  email: string
  password: string
  ip: string | undefined
}

interface SignInApp {
  baseUrl: string
  calls: SignInCall[]
  close: () => Promise<void>
}

function listen(server: Server): Promise<void> {
  return new Promise((resolve, reject) => {
    server.once("listening", resolve)
    server.once("error", reject)
    server.listen(0, "127.0.0.1")
  })
}

function makeApp(storeFactory: NonNullable<LimiterStoreOptions["storeFactory"]>, calls: SignInCall[]): Express {
  const app = express()
  app.set("trust proxy", 1)
  app.use(express.json())
  app.post("/api/auth/signin", createSigninRateLimiter({ storeFactory }), (request, response) => {
    calls.push({
      email: String(request.body.email),
      password: String(request.body.password),
      ip: request.ip,
    })
    if (request.body.password === "correct-password") {
      response.json({ accessToken: "access", refreshToken: "refresh" })
      return
    }
    response.status(401).json({ error: SIGNIN_RATE_LIMIT_MESSAGE })
  })
  app.use(errorHandler)
  return app
}

async function startSignInApp(storeFactory: NonNullable<LimiterStoreOptions["storeFactory"]>): Promise<SignInApp> {
  const calls: SignInCall[] = []
  const server = createServer(makeApp(storeFactory, calls))
  await listen(server)
  const address = server.address()
  if (address === null || typeof address === "string") throw new Error("test server did not bind a TCP port")
  return {
    baseUrl: `http://127.0.0.1:${address.port}`,
    calls,
    close: async () => {
      server.closeAllConnections()
      await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve()))
    },
  }
}

async function postSignin(
  fixture: SignInApp,
  input: { email: string; password?: string; ip?: string },
): Promise<{ status: number; body: Record<string, unknown> }> {
  const response = await fetch(`${fixture.baseUrl}/api/auth/signin`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-forwarded-for": input.ip ?? "203.0.113.10",
    },
    body: JSON.stringify({ email: input.email, password: input.password ?? "wrong-password" }),
  })
  const body = await response.json() as Record<string, unknown>
  return { status: response.status, body }
}

async function waitFor(predicate: () => boolean, message: string, timeoutMs = 1000): Promise<void> {
  const deadline = Date.now() + timeoutMs
  while (Date.now() < deadline) {
    if (predicate()) return
    await new Promise(resolve => setTimeout(resolve, 5))
  }
  assert.fail(message)
}

function describeLogValue(value: unknown): string {
  if (value instanceof Error) {
    const code = "code" in value ? String((value as { code: unknown }).code) : ""
    return `${value.name}: ${value.message} ${code}`
  }
  return typeof value === "string" ? value : JSON.stringify(value)
}

test("sign-in limiters are constructed at setup and emit no request-handler validation warning", async () => {
  const clock = new TestClock()
  const storeSet = createStoreSet(clock)
  const factoryCalls: string[] = []
  const storeFactory = (prefix: string): Store => {
    factoryCalls.push(prefix)
    return storeSet.factory(prefix)
  }
  const originalError = console.error
  const captured: string[] = []
  console.error = (...args: unknown[]) => {
    captured.push(args.map(describeLogValue).join(" "))
  }
  let fixture: SignInApp | undefined
  try {
    fixture = await startSignInApp(storeFactory)
    const callsBeforeRequest = [...factoryCalls].sort()
    const response = await postSignin(fixture, { email: "warning@example.com", password: "wrong-password" })
    assert.equal(response.status, 401)
    const validationMessages = captured.filter(line => line.includes("ValidationError") || line.includes("ERR_ERL_"))
    assert.deepEqual(validationMessages, [], validationMessages.join("\n"))
    assert.deepEqual(callsBeforeRequest, ["auth:signin:email:", "auth:signin:ip:"])
  } finally {
    console.error = originalError
    if (fixture !== undefined) await fixture.close()
  }
})

test("the Google-link limiter also creates its store at setup", () => {
  const clock = new TestClock()
  const storeSet = createStoreSet(clock)
  const factoryCalls: string[] = []

  createGoogleLinkRateLimiter({
    storeFactory: prefix => {
      factoryCalls.push(prefix)
      return storeSet.factory(prefix)
    },
  })

  assert.deepEqual(factoryCalls, ["auth:google-link:"])
})

test("five failed attempts are allowed and the sixth is blocked with the generic message", async () => {
  const clock = new TestClock()
  const fixture = await startSignInApp(createStoreSet(clock).factory)
  try {
    for (let attempt = 1; attempt <= SIGNIN_EMAIL_LIMIT; attempt += 1) {
      const response = await postSignin(fixture, { email: "person@example.com" })
      assert.equal(response.status, 401, `attempt ${attempt} should reach authentication`)
      assert.deepEqual(response.body, { error: SIGNIN_RATE_LIMIT_MESSAGE })
    }
    assert.equal(fixture.calls.length, SIGNIN_EMAIL_LIMIT)

    const blocked = await postSignin(fixture, { email: "person@example.com" })
    assert.equal(blocked.status, 429)
    assert.deepEqual(blocked.body, { error: SIGNIN_RATE_LIMIT_MESSAGE })
    assert.equal(fixture.calls.length, SIGNIN_EMAIL_LIMIT, "blocked request must not reach the controller")
  } finally {
    await fixture.close()
  }
})

test("successful sign-ins do not spend the failed-attempt budget", async () => {
  const clock = new TestClock()
  const storeSet = createStoreSet(clock)
  const fixture = await startSignInApp(storeSet.factory)
  try {
    for (let attempt = 1; attempt <= 4; attempt += 1) {
      const response = await postSignin(fixture, { email: "person@example.com", password: "correct-password" })
      assert.equal(response.status, 200)
    }
    await waitFor(
      () => storeSet.states.size === 2
        && [...storeSet.states.values()].every(state => state.buckets.size > 0
          && [...state.buckets.values()].every(bucket => bucket.totalHits === 0)),
      "successful sign-ins never released their limiter counts",
    )

    for (let attempt = 1; attempt <= SIGNIN_EMAIL_LIMIT; attempt += 1) {
      const response = await postSignin(fixture, { email: "person@example.com" })
      assert.equal(response.status, 401, `failure ${attempt} should still be allowed after successes`)
    }
    const blocked = await postSignin(fixture, { email: "person@example.com" })
    assert.equal(blocked.status, 429)
    assert.equal(fixture.calls.length, 4 + SIGNIN_EMAIL_LIMIT)
  } finally {
    await fixture.close()
  }
})

test("different email identities have separate failure budgets on the same IP", async () => {
  const clock = new TestClock()
  const fixture = await startSignInApp(createStoreSet(clock).factory)
  try {
    for (let attempt = 1; attempt <= SIGNIN_EMAIL_LIMIT; attempt += 1) {
      const response = await postSignin(fixture, { email: "first@example.com" })
      assert.equal(response.status, 401)
    }
    const otherEmail = await postSignin(fixture, { email: "second@example.com" })
    assert.equal(otherEmail.status, 401)
    const firstBlocked = await postSignin(fixture, { email: "first@example.com" })
    assert.equal(firstBlocked.status, 429)
  } finally {
    await fixture.close()
  }
})

test("the IP budget blocks the 21st failed attempt from one client and leaves another client usable", async () => {
  const clock = new TestClock()
  const fixture = await startSignInApp(createStoreSet(clock).factory)
  try {
    for (let index = 0; index < SIGNIN_IP_LIMIT; index += 1) {
      const response = await postSignin(fixture, { email: `person${index}@example.com` })
      assert.equal(response.status, 401, `attempt ${index + 1} should be below the IP budget`)
    }
    const blocked = await postSignin(fixture, { email: "over-limit@example.com" })
    assert.equal(blocked.status, 429)
    assert.equal(fixture.calls.length, SIGNIN_IP_LIMIT)

    const otherClient = await postSignin(fixture, { email: "other-client@example.com", ip: "198.51.100.25" })
    assert.equal(otherClient.status, 401)
  } finally {
    await fixture.close()
  }
})

test("the email failure budget follows the account across client IPs", async () => {
  const clock = new TestClock()
  const fixture = await startSignInApp(createStoreSet(clock).factory)
  try {
    for (let attempt = 1; attempt <= SIGNIN_EMAIL_LIMIT; attempt += 1) {
      const response = await postSignin(fixture, { email: "victim@example.com", ip: "203.0.113.10" })
      assert.equal(response.status, 401)
    }
    const blockedFromNewIp = await postSignin(fixture, { email: "victim@example.com", ip: "198.51.100.25" })
    assert.equal(blockedFromNewIp.status, 429)
    assert.equal(fixture.calls.length, SIGNIN_EMAIL_LIMIT)
  } finally {
    await fixture.close()
  }
})

test("concurrent failed sign-ins do not overspend the email budget", async () => {
  const clock = new TestClock()
  const fixture = await startSignInApp(createStoreSet(clock).factory)
  try {
    const total = 8
    const responses = await Promise.all(
      Array.from({ length: total }, () => postSignin(fixture, { email: "race@example.com" })),
    )
    const statuses = responses.map(response => response.status)
    assert.equal(statuses.filter(status => status === 401).length, SIGNIN_EMAIL_LIMIT)
    assert.equal(statuses.filter(status => status === 429).length, total - SIGNIN_EMAIL_LIMIT)
    assert.equal(fixture.calls.length, SIGNIN_EMAIL_LIMIT)
  } finally {
    await fixture.close()
  }
})

test("two server instances sharing a store share the email failure budget", async () => {
  const clock = new TestClock()
  const storeSet = createStoreSet(clock)
  const first = await startSignInApp(storeSet.factory)
  const second = await startSignInApp(storeSet.factory)
  try {
    for (let attempt = 1; attempt <= SIGNIN_EMAIL_LIMIT; attempt += 1) {
      const response = await postSignin(first, { email: "shared@example.com" })
      assert.equal(response.status, 401)
    }
    const blockedOnSecond = await postSignin(second, { email: "shared@example.com" })
    assert.equal(blockedOnSecond.status, 429)
    assert.equal(first.calls.length, SIGNIN_EMAIL_LIMIT)
    assert.equal(second.calls.length, 0)
  } finally {
    await first.close()
    await second.close()
  }
})

test("the failed-attempt budget expires with the limiter window", async () => {
  const clock = new TestClock()
  const fixture = await startSignInApp(createStoreSet(clock).factory)
  try {
    for (let attempt = 1; attempt <= SIGNIN_EMAIL_LIMIT; attempt += 1) {
      const response = await postSignin(fixture, { email: "expiry@example.com" })
      assert.equal(response.status, 401)
    }
    const blocked = await postSignin(fixture, { email: "expiry@example.com" })
    assert.equal(blocked.status, 429)

    clock.advance(WINDOW_MS + 1)
    const afterWindow = await postSignin(fixture, { email: "expiry@example.com" })
    assert.equal(afterWindow.status, 401)
  } finally {
    await fixture.close()
  }
})

test("a store failure returns a 500 instead of silently bypassing throttling", async () => {
  const clock = new TestClock()
  const storeSet = createStoreSet(clock)
  const fixture = await startSignInApp(storeSet.factory)
  const originalError = console.error
  console.error = () => {}
  try {
    const ipState = storeSet.states.get("auth:signin:ip:")
    assert.ok(ipState !== undefined, "sign-in IP limiter did not create its store")
    ipState.failIncrement = true

    const response = await postSignin(fixture, { email: "store-down@example.com" })
    assert.equal(response.status, 500)
    assert.deepEqual(response.body, { error: "Internal server error" })
    assert.equal(fixture.calls.length, 0)
  } finally {
    console.error = originalError
    await fixture.close()
  }
})
