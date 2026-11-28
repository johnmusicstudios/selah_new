import 'server-only'
import { and, asc, desc, eq, ilike, ne, or, sql } from 'drizzle-orm'
import { db } from '@/lib/db'
import { collections, collectionSongs, songs, user } from '@/lib/db/schema'
import { ensureSchema } from '@/lib/db/ensure-schema'
import { isUuid } from '@/lib/queries'

export type Visibility = 'private' | 'link' | 'public'

export const VISIBILITIES: Visibility[] = ['private', 'link', 'public']

export function toVisibility(value: unknown): Visibility {
  return VISIBILITIES.includes(value as Visibility) ? (value as Visibility) : 'private'
}

const TOKEN_RE = /^[A-Za-z0-9_-]{16,64}$/

export function isToken(value: string) {
  return TOKEN_RE.test(value)
}

/** A shared song is readable by anyone signed in who has its token, as long as the owner hasn't made it private again. */
export async function getSharedSong(token: string) {
  if (!isToken(token)) return null
  await ensureSchema()
  const [row] = await db
    .select({ song: songs, ownerName: user.name })
    .from(songs)
    .leftJoin(user, eq(user.id, songs.userId))
    .where(and(eq(songs.shareToken, token), ne(songs.visibility, 'private')))
    .limit(1)
  return row ? { ...row.song, ownerName: row.ownerName ?? 'A Selah user' } : null
}

export async function getSharedCollection(token: string) {
  if (!isToken(token)) return null
  await ensureSchema()
  const [row] = await db
    .select({ collection: collections, ownerName: user.name })
    .from(collections)
    .leftJoin(user, eq(user.id, collections.userId))
    .where(and(eq(collections.shareToken, token), ne(collections.visibility, 'private')))
    .limit(1)
  if (!row) return null
  const collection = row.collection

  const items = await db
    .select({
      songId: songs.id,
      title: songs.title,
      artist: songs.artist,
      key: songs.key,
      accidental: songs.accidental,
      transpose: collectionSongs.transpose,
    })
    .from(collectionSongs)
    .innerJoin(songs, and(eq(songs.id, collectionSongs.songId), eq(songs.userId, collection.userId)))
    .where(and(eq(collectionSongs.collectionId, collection.id), eq(collectionSongs.userId, collection.userId)))
    .orderBy(asc(collectionSongs.position), asc(collectionSongs.id))

  return { ...collection, ownerName: row.ownerName ?? 'A Selah user', items }
}

/** Full song data for a song that belongs to a shared collection. */
export async function getSharedCollectionSong(token: string, songId: string) {
  if (!isUuid(songId)) return null
  const collection = await getSharedCollection(token)
  if (!collection) return null
  const index = collection.items.findIndex((i) => i.songId === songId)
  if (index < 0) return null
  const [song] = await db
    .select()
    .from(songs)
    .where(and(eq(songs.id, songId), eq(songs.userId, collection.userId)))
    .limit(1)
  if (!song) return null
  return { collection, song, index }
}

export async function listPublic(query: string) {
  await ensureSchema()
  const q = query.trim().slice(0, 100)
  const like = `%${q.replace(/[%_\\]/g, (c) => `\\${c}`)}%`

  const [songRows, collectionRows] = await Promise.all([
    db
      .select({
        token: songs.shareToken,
        title: songs.title,
        artist: songs.artist,
        key: songs.key,
        copyCount: songs.copyCount,
        ownerName: user.name,
        userId: songs.userId,
      })
      .from(songs)
      .leftJoin(user, eq(user.id, songs.userId))
      .where(
        and(
          eq(songs.visibility, 'public'),
          q ? or(ilike(songs.title, like), ilike(songs.artist, like), ilike(user.name, like)) : undefined,
        ),
      )
      .orderBy(desc(songs.copyCount), desc(songs.updatedAt))
      .limit(60),
    db
      .select({
        token: collections.shareToken,
        name: collections.name,
        description: collections.description,
        copyCount: collections.copyCount,
        ownerName: user.name,
        userId: collections.userId,
        songCount: sql<number>`(select count(*) from collection_songs cs where cs."collectionId" = ${collections.id} and cs."userId" = ${collections.userId})::int`,
      })
      .from(collections)
      .leftJoin(user, eq(user.id, collections.userId))
      .where(
        and(
          eq(collections.visibility, 'public'),
          q ? or(ilike(collections.name, like), ilike(collections.description, like), ilike(user.name, like)) : undefined,
        ),
      )
      .orderBy(desc(collections.copyCount), desc(collections.updatedAt))
      .limit(60),
  ])

  return {
    songs: songRows.filter((s): s is typeof s & { token: string } => !!s.token),
    collections: collectionRows.filter((c): c is typeof c & { token: string } => !!c.token),
  }
}

export async function findSongCopy(userId: string, sourceSongId: string) {
  const [row] = await db
    .select({ id: songs.id })
    .from(songs)
    .where(and(eq(songs.userId, userId), eq(songs.sourceSongId, sourceSongId)))
    .orderBy(desc(songs.createdAt))
    .limit(1)
  return row?.id ?? null
}

export async function findCollectionCopy(userId: string, sourceCollectionId: string) {
  const [row] = await db
    .select({ id: collections.id })
    .from(collections)
    .where(and(eq(collections.userId, userId), eq(collections.sourceCollectionId, sourceCollectionId)))
    .orderBy(desc(collections.createdAt))
    .limit(1)
  return row?.id ?? null
}
