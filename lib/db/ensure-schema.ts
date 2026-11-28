import 'server-only'
import { pool } from '@/lib/db'

const MIGRATIONS = `
ALTER TABLE songs ADD COLUMN IF NOT EXISTS "timeSignature" text NOT NULL DEFAULT '';
ALTER TABLE songs ADD COLUMN IF NOT EXISTS "visibility" text NOT NULL DEFAULT 'private';
ALTER TABLE songs ADD COLUMN IF NOT EXISTS "shareToken" text UNIQUE;
ALTER TABLE songs ADD COLUMN IF NOT EXISTS "sourceSongId" uuid;
ALTER TABLE songs ADD COLUMN IF NOT EXISTS "sourceAuthor" text NOT NULL DEFAULT '';
ALTER TABLE songs ADD COLUMN IF NOT EXISTS "copyCount" integer NOT NULL DEFAULT 0;
ALTER TABLE collections ADD COLUMN IF NOT EXISTS "visibility" text NOT NULL DEFAULT 'private';
ALTER TABLE collections ADD COLUMN IF NOT EXISTS "shareToken" text UNIQUE;
ALTER TABLE collections ADD COLUMN IF NOT EXISTS "sourceCollectionId" uuid;
ALTER TABLE collections ADD COLUMN IF NOT EXISTS "sourceAuthor" text NOT NULL DEFAULT '';
ALTER TABLE collections ADD COLUMN IF NOT EXISTS "copyCount" integer NOT NULL DEFAULT 0;
`

let ready: Promise<void> | null = null

/** Adds columns introduced after the initial schema. Runs once per server process and is idempotent. */
export function ensureSchema() {
  ready ??= pool
    .query(MIGRATIONS)
    .then(() => undefined)
    .catch((err) => {
      ready = null
      throw err
    })
  return ready
}
