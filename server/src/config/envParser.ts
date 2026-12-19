import { isIP } from "node:net"
import { z } from "zod"
import { JWT_AUDIENCE, JWT_ISSUER } from "./auth.js"

const corsOrigin = z.string().trim().min(1).refine(value => {
  try {
    const url = new URL(value)
    return (
      ["http:", "https:", "capacitor:"].includes(url.protocol) &&
      url.username === "" &&
      url.password === "" &&
      (url.pathname === "" || url.pathname === "/") &&
      url.search === "" &&
      url.hash === ""
    )
  } catch {
    return false
  }
}, { error: "must be an HTTP(S) or Capacitor origin without a path" })

const serverSecret = z.string().trim().min(32, { error: "must be at least 32 characters" })

export const TRUST_PROXY_MAX_HOPS = 10
export const TRUST_PROXY_MAX_ENTRIES = 16

export type TrustProxySetting = false | number | string[]

const TRUST_PROXY_PRESETS = new Set(["loopback", "linklocal", "uniquelocal"])

function isValidTrustProxyEntry(entry: string): boolean {
  if (TRUST_PROXY_PRESETS.has(entry)) return true

  const parts = entry.split("/")
  if (parts.length > 2) return false

  const [address, prefix] = parts
  const family = isIP(address)
  if (family === 0) return false
  if (prefix === undefined) return true

  if (!/^(0|[1-9][0-9]*)$/.test(prefix)) return false

  const bits = Number(prefix)
  const maxBits = family === 4 ? 32 : 128
  // A /0 range would trust every address, which is equivalent to the unsafe
  // `trust proxy: true` setting.
  return bits >= 1 && bits <= maxBits
}

export function parseTrustProxy(rawValue: string | undefined): TrustProxySetting | undefined {
  if (rawValue === undefined) return undefined

  const value = rawValue.trim()
  if (value.length === 0) {
    throw new Error("TRUST_PROXY must not be empty; leave it unset or set false to disable")
  }
  if (value === "false") return false
  if (value === "true") {
    throw new Error(
      "TRUST_PROXY=true is not allowed; use an integer hop count or a bounded proxy list",
    )
  }

  if (/^[0-9]+$/.test(value)) {
    const hops = Number(value)
    if (
      value.startsWith("0")
      || !Number.isSafeInteger(hops)
      || hops < 1
      || hops > TRUST_PROXY_MAX_HOPS
    ) {
      throw new Error(
        `TRUST_PROXY hop count must be an integer from 1 to ${TRUST_PROXY_MAX_HOPS}`,
      )
    }
    return hops
  }

  const entries = value.split(",").map(entry => entry.trim())
  if (entries.length > TRUST_PROXY_MAX_ENTRIES) {
    throw new Error(`TRUST_PROXY supports at most ${TRUST_PROXY_MAX_ENTRIES} proxy entries`)
  }

  const proxies: string[] = []
  for (const entry of entries) {
    if (entry.length === 0 || !isValidTrustProxyEntry(entry)) {
      throw new Error(
        "TRUST_PROXY entries must be IP addresses, CIDR ranges, or loopback/linklocal/uniquelocal",
      )
    }
    proxies.push(entry)
  }
  return proxies
}

const trustProxySchema = z.string().transform((value, context) => {
  try {
    return parseTrustProxy(value) as TrustProxySetting
  } catch (error) {
    context.addIssue({
      code: "custom",
      message: error instanceof Error ? error.message : "is invalid",
    })
    return z.NEVER
  }
}).optional()

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  CORS_ORIGIN: z.preprocess(
    value => typeof value === "string" ? value.split(",").map(origin => origin.trim()) : value,
    z.array(corsOrigin).min(1).optional(),
  ),
  REDIS_URL: z.url(),
  TRUST_PROXY: trustProxySchema,
  GOOGLE_CLIENT_ID: z.string().trim().min(1),
  GOOGLE_CLIENT_SECRET: z.string().trim().min(1),
  GOOGLE_EMAIL: z.email(),
  GOOGLE_REDIRECT_URI: z.url(),
  GOOGLE_GMAIL_REFRESH_TOKEN: z.string().trim().min(1).optional(),
  AUTH_OTP_SECRET: serverSecret,
  JWT_SECRET: serverSecret,
  JWT_ISSUER: z.literal(JWT_ISSUER).default(JWT_ISSUER),
  JWT_AUDIENCE: z.literal(JWT_AUDIENCE).default(JWT_AUDIENCE),
}).superRefine((value, context) => {
  if (value.NODE_ENV === "production" && !value.CORS_ORIGIN) {
    context.addIssue({
      code: "custom",
      path: ["CORS_ORIGIN"],
      message: "is required in production",
    })
  }

  if (!value.REDIS_URL.startsWith("redis://") && !value.REDIS_URL.startsWith("rediss://")) {
    context.addIssue({
      code: "custom",
      path: ["REDIS_URL"],
      message: "must use redis:// or rediss://",
    })
  }
})

export function parseEnv(source: NodeJS.ProcessEnv = process.env) {
  return envSchema.parse({
    NODE_ENV: source.NODE_ENV,
    PORT: source.PORT,
    CORS_ORIGIN: source.CORS_ORIGIN,
    REDIS_URL: source.REDIS_URL,
    TRUST_PROXY: source.TRUST_PROXY,
    GOOGLE_CLIENT_ID: source.GOOGLE_CLIENT_ID,
    GOOGLE_CLIENT_SECRET: source.GOOGLE_CLIENT_SECRET,
    GOOGLE_EMAIL: source.GOOGLE_EMAIL,
    GOOGLE_REDIRECT_URI: source.GOOGLE_REDIRECT_URI,
    GOOGLE_GMAIL_REFRESH_TOKEN: source.GOOGLE_GMAIL_REFRESH_TOKEN,
    AUTH_OTP_SECRET: source.AUTH_OTP_SECRET,
    JWT_SECRET: source.JWT_SECRET,
    JWT_ISSUER: source.JWT_ISSUER,
    JWT_AUDIENCE: source.JWT_AUDIENCE,
  })
}
