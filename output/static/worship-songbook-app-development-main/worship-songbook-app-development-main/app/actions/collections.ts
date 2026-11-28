'use server'

import { and, asc, eq, inArray, sql } from 'drizzle-orm'
import { revalidatePath } from 'next/cache'
import { db } from '@/lib/db'
import { collections, collectionSongs, songs } from '@/lib/db/schema'
import { getUserId } from '@/lib/session'
import { isUuid } from '@/lib/queries'

async function assertCollection(userId: string, collectionId: string) {
  if (!isUuid(collectionId)) throw new Error('Invalid collection')
  const [row] = await db
    .select({ id: collections.id })
    .from(collections)
    .where(and(eq(collections.id, collectionId), eq(collections.userId, userId)))
    .limit(1)
  if (!row) throw new Error('Collection not found')
}

async function touch(userId: string, collectionId: string) {
  await db
    .update(collections)
    .set({ updatedAt: new Date() })
    .where(and(eq(collections.id, collectionId), eq(collections.userId, userId)))
  revalidatePath('/', 'layout')
}

export async function createCollection(input: { name: string; description: string; songIds?: string[] }) {
  const userId = await getUserId()
  const name = String(input.name ?? '').trim().slice(0, 120)
  if (!name) throw new Error('Collection name is required')
  const [row] = await db
    .insert(collections)
    .values({ userId, name, description: String(input.description ?? '').trim().slice(0, 500) })
    .returning({ id: collections.id })
  if (input.songIds?.length) await addSongs(row.id, input.songIds)
  revalidatePath('/', 'layout')
  return row
}

export async function updateCollection(id: string, input: { name: string; description: string }) {
  const userId = await getUserId()
  await assertCollection(userId, id)
  const name = String(input.name ?? '').trim().slice(0, 120)
  if (!name) throw new Error('Collection name is required')
  await db
    .update(collections)
    .set({ name, description: String(input.description ?? '').trim().slice(0, 500), updatedAt: new Date() })
    .where(and(eq(collections.id, id), eq(collections.userId, userId)))
  revalidatePath('/', 'layout')
}

export async function deleteCollection(id: string) {
  const userId = await getUserId()
  await assertCollection(userId, id)
  await db.delete(collectionSongs).where(and(eq(collectionSongs.collectionId, id), eq(collectionSongs.userId, userId)))
  await db.delete(collections).where(and(eq(collections.id, id), eq(collections.userId, userId)))
  revalidatePath('/', 'layout')
}

export async function addSongs(collectionId: string, songIds: string[]) {
  const userId = await getUserId()
  await assertCollection(userId, collectionId)
  const ids = [...new Set(songIds)].filter(isUuid).slice(0, 500)
  if (!ids.length) return

  const owned = await db
    .select({ id: songs.id })
    .from(songs)
    .where(and(eq(songs.userId, userId), inArray(songs.id, ids)))
  if (!owned.length) return

  const [{ max }] = await db
    .select({ max: sql<number>`coalesce(max(${collectionSongs.position}), -1)::int` })
    .from(collectionSongs)
    .where(and(eq(collectionSongs.collectionId, collectionId), eq(collectionSongs.userId, userId)))

  const ownedIds = new Set(owned.map((o) => o.id))
  const ordered = ids.filter((id) => ownedIds.has(id))
  await db
    .insert(collectionSongs)
    .values(ordered.map((songId, i) => ({ userId, collectionId, songId, position: max + 1 + i })))
    .onConflictDoNothing()
  await touch(userId, collectionId)
}

export async function removeSong(collectionId: string, songId: string) {
  const userId = await getUserId()
  await assertCollection(userId, collectionId)
  if (!isUuid(songId)) throw new Error('Invalid song')
  await db
    .delete(collectionSongs)
    .where(
      and(
        eq(collectionSongs.collectionId, collectionId),
        eq(collectionSongs.songId, songId),
        eq(collectionSongs.userId, userId),
      ),
    )
  await touch(userId, collectionId)
}

export async function toggleSongInCollection(collectionId: string, songId: string, include: boolean) {
  if (include) await addSongs(collectionId, [songId])
  else await removeSong(collectionId, songId)
}

export async function moveSong(collectionId: string, songId: string, direction: 'up' | 'down') {
  const userId = await getUserId()
  await assertCollection(userId, collectionId)
  const rows = await db
    .select({ id: collectionSongs.id, songId: collectionSongs.songId })
    .from(collectionSongs)
    .where(and(eq(collectionSongs.collectionId, collectionId), eq(collectionSongs.userId, userId)))
    .orderBy(asc(collectionSongs.position), asc(collectionSongs.id))

  const index = rows.findIndex((r) => r.songId === songId)
  const target = direction === 'up' ? index - 1 : index + 1
  if (index < 0 || target < 0 || target >= rows.length) return
  ;[rows[index], rows[target]] = [rows[target], rows[index]]

  await db.transaction(async (tx) => {
    for (let i = 0; i < rows.length; i++) {
      await tx
        .update(collectionSongs)
        .set({ position: i })
        .where(and(eq(collectionSongs.id, rows[i].id), eq(collectionSongs.userId, userId)))
    }
  })
  await touch(userId, collectionId)
}

export async function setSongTranspose(collectionId: string, songId: string, transpose: number) {
  const userId = await getUserId()
  await assertCollection(userId, collectionId)
  if (!isUuid(songId)) throw new Error('Invalid song')
  const steps = Math.max(-11, Math.min(11, Math.round(Number(transpose) || 0)))
  await db
    .update(collectionSongs)
    .set({ transpose: steps })
    .where(
      and(
        eq(collectionSongs.collectionId, collectionId),
        eq(collectionSongs.songId, songId),
        eq(collectionSongs.userId, userId),
      ),
    )
  await touch(userId, collectionId)
}
