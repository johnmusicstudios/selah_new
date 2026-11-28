-- Better Auth tables
CREATE TABLE IF NOT EXISTS "user" (
  "id" text PRIMARY KEY,
  "name" text NOT NULL,
  "email" text NOT NULL UNIQUE,
  "emailVerified" boolean NOT NULL DEFAULT false,
  "image" text,
  "createdAt" timestamp NOT NULL DEFAULT now(),
  "updatedAt" timestamp NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS "session" (
  "id" text PRIMARY KEY,
  "expiresAt" timestamp NOT NULL,
  "token" text NOT NULL UNIQUE,
  "createdAt" timestamp NOT NULL DEFAULT now(),
  "updatedAt" timestamp NOT NULL DEFAULT now(),
  "ipAddress" text,
  "userAgent" text,
  "userId" text NOT NULL REFERENCES "user"("id") ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS "account" (
  "id" text PRIMARY KEY,
  "accountId" text NOT NULL,
  "providerId" text NOT NULL,
  "userId" text NOT NULL REFERENCES "user"("id") ON DELETE CASCADE,
  "accessToken" text,
  "refreshToken" text,
  "idToken" text,
  "accessTokenExpiresAt" timestamp,
  "refreshTokenExpiresAt" timestamp,
  "scope" text,
  "password" text,
  "createdAt" timestamp NOT NULL DEFAULT now(),
  "updatedAt" timestamp NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS "verification" (
  "id" text PRIMARY KEY,
  "identifier" text NOT NULL,
  "value" text NOT NULL,
  "expiresAt" timestamp NOT NULL,
  "createdAt" timestamp DEFAULT now(),
  "updatedAt" timestamp DEFAULT now()
);

-- App tables
CREATE TABLE IF NOT EXISTS songs (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "userId" text NOT NULL,
  "title" text NOT NULL,
  "artist" text NOT NULL DEFAULT '',
  "key" text NOT NULL DEFAULT 'C',
  "tempo" integer,
  "timeSignature" text NOT NULL DEFAULT '',
  "accidental" text NOT NULL DEFAULT 'sharp',
  "lyrics" text NOT NULL DEFAULT '',
  "notes" text NOT NULL DEFAULT '',
  "createdAt" timestamp NOT NULL DEFAULT now(),
  "updatedAt" timestamp NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS collections (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "userId" text NOT NULL,
  "name" text NOT NULL,
  "description" text NOT NULL DEFAULT '',
  "createdAt" timestamp NOT NULL DEFAULT now(),
  "updatedAt" timestamp NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS collection_songs (
  "id" serial PRIMARY KEY,
  "userId" text NOT NULL,
  "collectionId" uuid NOT NULL,
  "songId" uuid NOT NULL,
  "position" integer NOT NULL DEFAULT 0,
  "transpose" integer NOT NULL DEFAULT 0,
  UNIQUE ("collectionId", "songId")
);

CREATE INDEX IF NOT EXISTS songs_user_idx ON songs ("userId");
CREATE INDEX IF NOT EXISTS collections_user_idx ON collections ("userId");
CREATE INDEX IF NOT EXISTS collection_songs_collection_idx ON collection_songs ("collectionId");

-- Sharing: visibility is 'private' (owner only), 'link' (anyone signed in with the link), or 'public' (also listed in Discover)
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

CREATE INDEX IF NOT EXISTS songs_visibility_idx ON songs ("visibility");
CREATE INDEX IF NOT EXISTS collections_visibility_idx ON collections ("visibility");
CREATE INDEX IF NOT EXISTS songs_source_idx ON songs ("userId", "sourceSongId");
CREATE INDEX IF NOT EXISTS collections_source_idx ON collections ("userId", "sourceCollectionId");
