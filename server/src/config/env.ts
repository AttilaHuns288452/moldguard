import "dotenv/config"
import { parseEnv } from "./envParser.js"

export * from "./envParser.js"
export const env = parseEnv()
