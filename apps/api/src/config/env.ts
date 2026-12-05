import { z } from 'zod'

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  DATABASE_URL: z.string().url(),
  AGENT_INGEST_TOKEN: z.string().min(32),
  HOST: z.string().default('localhost'),
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  HERMES_BACKEND_BASE_URL: z.string().url(),
})

export const env = envSchema.parse(process.env)
