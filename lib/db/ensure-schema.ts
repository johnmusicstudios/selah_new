import 'server-only'
import { pool } from '@/lib/db'

let ready: Promise<void> | null = null

/** Adds columns introduced after the initial schema. Runs once per server process and is idempotent. */
export function ensureSchema() {
  ready ??= pool
    .query(`ALTER TABLE songs ADD COLUMN IF NOT EXISTS "timeSignature" text NOT NULL DEFAULT ''`)
    .then(() => undefined)
    .catch((err) => {
      ready = null
      throw err
    })
  return ready
}
