'use server'

import { randomBytes } from 'node:crypto'
import { and, eq, inArray, sql } from 'drizzle-orm'
import { revalidatePath } from 'next/cache'
import { db } from '@/lib/db'
import { collections, collectionSongs, songs } from '@/lib/db/schema'
import { ensureSchema } from '@/lib/db/ensure-schema'
import { getSession } from '@/lib/session'
import { isUuid } from '@/lib/queries'
import { getSharedCollection, getSharedCollectionSong, getSharedSong, toVisibility, type Visibility } from '@/lib/sharing'

async function currentUser() {
  const session = await getSession()
  if (!session?.user) throw new Error('Unauthorized')
  return session.user
}

function newToken() {
  return randomBytes(16).toString('base64url')
}

export async function setSongVisibility(id: string, visibility: Visibility) {
  const { id: userId } = await currentUser()
  if (!isUuid(id)) throw new Error('Invalid song')
  await ensureSchema()
  const v = toVisibility(visibility)
  const [row] = await db
    .update(songs)
    .set({ visibility: v, shareToken: sql`coalesce(${songs.shareToken}, ${newToken()})` })
    .where(and(eq(songs.id, id), eq(songs.userId, userId)))
    .returning({ visibility: songs.visibility, shareToken: songs.shareToken })
  if (!row) throw new Error('Song not found')
  revalidatePath('/', 'layout')
  return { visibility: toVisibility(row.visibility), shareToken: row.shareToken }
}

export async function setCollectionVisibility(id: string, visibility: Visibility) {
  const { id: userId } = await currentUser()
  if (!isUuid(id)) throw new Error('Invalid collection')
  await ensureSchema()
  const v = toVisibility(visibility)
  const [row] = await db
    .update(collections)
    .set({ visibility: v, shareToken: sql`coalesce(${collections.shareToken}, ${newToken()})` })
    .where(and(eq(collections.id, id), eq(collections.userId, userId)))
    .returning({ visibility: collections.visibility, shareToken: collections.shareToken })
  if (!row) throw new Error('Collection not found')
  revalidatePath('/', 'layout')
  return { visibility: toVisibility(row.visibility), shareToken: row.shareToken }
}

type SourceSong = typeof songs.$inferSelect

/** Copies are independent rows owned by the new user; edits to either side never touch the other. */
function copyValues(userId: string, song: SourceSong, author: string) {
  return {
    userId,
    title: song.title,
    artist: song.artist,
    key: song.key,
    tempo: song.tempo,
    timeSignature: song.timeSignature,
    accidental: song.accidental,
    lyrics: song.lyrics,
    notes: song.notes,
    sourceSongId: song.sourceSongId ?? song.id,
    sourceAuthor: song.sourceAuthor || author,
  }
}

export async function copySharedSong(token: string): Promise<{ id: string }> {
  const me = await currentUser()
  const shared = await getSharedSong(token)
  if (!shared) throw new Error('This song is no longer shared')
  if (shared.userId === me.id) throw new Error('This song is already yours')

  const [row] = await db.insert(songs).values(copyValues(me.id, shared, shared.ownerName)).returning({ id: songs.id })
  await db
    .update(songs)
    .set({ copyCount: sql`${songs.copyCount} + 1` })
    .where(eq(songs.id, shared.id))
  revalidatePath('/', 'layout')
  return row
}

export async function copySongFromSharedCollection(token: string, songId: string): Promise<{ id: string }> {
  const me = await currentUser()
  const found = await getSharedCollectionSong(token, songId)
  if (!found) throw new Error('This song is no longer shared')
  if (found.song.userId === me.id) throw new Error('This song is already yours')

  const [row] = await db
    .insert(songs)
    .values(copyValues(me.id, found.song, found.collection.ownerName))
    .returning({ id: songs.id })
  revalidatePath('/', 'layout')
  return row
}

export async function copySharedCollection(token: string): Promise<{ id: string }> {
  const me = await currentUser()
  const shared = await getSharedCollection(token)
  if (!shared) throw new Error('This collection is no longer shared')
  if (shared.userId === me.id) throw new Error('This collection is already yours')

  const ids = shared.items.map((i) => i.songId)
  const sourceSongs = ids.length
    ? await db
        .select()
        .from(songs)
        .where(and(eq(songs.userId, shared.userId), inArray(songs.id, ids)))
    : []
  const byId = new Map(sourceSongs.map((s) => [s.id, s]))

  const id = await db.transaction(async (tx) => {
    const [collection] = await tx
      .insert(collections)
      .values({
        userId: me.id,
        name: shared.name,
        description: shared.description,
        sourceCollectionId: shared.sourceCollectionId ?? shared.id,
        sourceAuthor: shared.sourceAuthor || shared.ownerName,
      })
      .returning({ id: collections.id })

    let position = 0
    for (const item of shared.items) {
      const source = byId.get(item.songId)
      if (!source) continue
      const [copy] = await tx
        .insert(songs)
        .values(copyValues(me.id, source, shared.ownerName))
        .returning({ id: songs.id })
      await tx.insert(collectionSongs).values({
        userId: me.id,
        collectionId: collection.id,
        songId: copy.id,
        position: position++,
        transpose: item.transpose,
      })
    }

    await tx
      .update(collections)
      .set({ copyCount: sql`${collections.copyCount} + 1` })
      .where(eq(collections.id, shared.id))
    return collection.id
  })

  revalidatePath('/', 'layout')
  return { id }
}
