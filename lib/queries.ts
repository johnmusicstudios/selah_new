import 'server-only'
import { and, asc, desc, eq, sql } from 'drizzle-orm'
import { db } from '@/lib/db'
import { collections, collectionSongs, songs } from '@/lib/db/schema'
import { ensureSchema } from '@/lib/db/ensure-schema'

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export function isUuid(value: string) {
  return UUID_RE.test(value)
}

export async function listSongs(userId: string) {
  await ensureSchema()
  return db
    .select({
      id: songs.id,
      title: songs.title,
      artist: songs.artist,
      key: songs.key,
      timeSignature: songs.timeSignature,
      updatedAt: songs.updatedAt,
    })
    .from(songs)
    .where(eq(songs.userId, userId))
    .orderBy(asc(sql`lower(${songs.title})`))
}

export async function getSong(userId: string, id: string) {
  if (!isUuid(id)) return null
  await ensureSchema()
  const [song] = await db
    .select()
    .from(songs)
    .where(and(eq(songs.id, id), eq(songs.userId, userId)))
    .limit(1)
  return song ?? null
}

export async function listCollections(userId: string) {
  return db
    .select({
      id: collections.id,
      name: collections.name,
      description: collections.description,
      updatedAt: collections.updatedAt,
      songCount: sql<number>`count(${collectionSongs.id})::int`,
    })
    .from(collections)
    .leftJoin(
      collectionSongs,
      and(eq(collectionSongs.collectionId, collections.id), eq(collectionSongs.userId, userId)),
    )
    .where(eq(collections.userId, userId))
    .groupBy(collections.id)
    .orderBy(desc(collections.updatedAt))
}

export async function getCollection(userId: string, id: string) {
  if (!isUuid(id)) return null
  await ensureSchema()
  const [collection] = await db
    .select()
    .from(collections)
    .where(and(eq(collections.id, id), eq(collections.userId, userId)))
    .limit(1)
  if (!collection) return null

  const items = await db
    .select({
      songId: songs.id,
      title: songs.title,
      artist: songs.artist,
      key: songs.key,
      timeSignature: songs.timeSignature,
      accidental: songs.accidental,
      position: collectionSongs.position,
      transpose: collectionSongs.transpose,
    })
    .from(collectionSongs)
    .innerJoin(songs, and(eq(songs.id, collectionSongs.songId), eq(songs.userId, userId)))
    .where(and(eq(collectionSongs.collectionId, id), eq(collectionSongs.userId, userId)))
    .orderBy(asc(collectionSongs.position), asc(collectionSongs.id))

  return { ...collection, items }
}

export async function getSongCollectionIds(userId: string, songId: string) {
  if (!isUuid(songId)) return []
  const rows = await db
    .select({ collectionId: collectionSongs.collectionId })
    .from(collectionSongs)
    .where(and(eq(collectionSongs.songId, songId), eq(collectionSongs.userId, userId)))
  return rows.map((r) => r.collectionId)
}
