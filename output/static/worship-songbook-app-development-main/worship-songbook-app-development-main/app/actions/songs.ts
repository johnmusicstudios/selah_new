'use server'

import { and, eq } from 'drizzle-orm'
import { revalidatePath } from 'next/cache'
import { db } from '@/lib/db'
import { collectionSongs, songs } from '@/lib/db/schema'
import { getUserId } from '@/lib/session'
import { isUuid } from '@/lib/queries'
import { FLAT_NOTES, SHARP_NOTES } from '@/lib/music'

export type SongInput = {
  id?: string
  title: string
  artist: string
  key: string
  tempo: number | null
  accidental: 'sharp' | 'flat'
  lyrics: string
  notes: string
}

const VALID_KEYS = new Set([...SHARP_NOTES, ...FLAT_NOTES].flatMap((n) => [n, n + 'm']))

function clean(input: SongInput) {
  const title = String(input.title ?? '').trim().slice(0, 200)
  if (!title) throw new Error('Song title is required')
  const key = VALID_KEYS.has(input.key) ? input.key : 'C'
  const tempo =
    typeof input.tempo === 'number' && Number.isFinite(input.tempo) && input.tempo >= 20 && input.tempo <= 300
      ? Math.round(input.tempo)
      : null
  return {
    title,
    artist: String(input.artist ?? '').trim().slice(0, 200),
    key,
    tempo,
    accidental: input.accidental === 'flat' ? 'flat' : 'sharp',
    lyrics: String(input.lyrics ?? '').slice(0, 50000),
    notes: String(input.notes ?? '').slice(0, 10000),
  }
}

export async function saveSong(input: SongInput): Promise<{ id: string }> {
  const userId = await getUserId()
  const data = clean(input)

  if (input.id) {
    if (!isUuid(input.id)) throw new Error('Invalid song')
    const [row] = await db
      .update(songs)
      .set({ ...data, updatedAt: new Date() })
      .where(and(eq(songs.id, input.id), eq(songs.userId, userId)))
      .returning({ id: songs.id })
    if (!row) throw new Error('Song not found')
    revalidatePath('/', 'layout')
    return row
  }

  const [row] = await db
    .insert(songs)
    .values({ ...data, userId })
    .returning({ id: songs.id })
  revalidatePath('/', 'layout')
  return row
}

export async function deleteSong(id: string) {
  const userId = await getUserId()
  if (!isUuid(id)) throw new Error('Invalid song')
  await db.delete(collectionSongs).where(and(eq(collectionSongs.songId, id), eq(collectionSongs.userId, userId)))
  await db.delete(songs).where(and(eq(songs.id, id), eq(songs.userId, userId)))
  revalidatePath('/', 'layout')
}

export async function duplicateSong(id: string): Promise<{ id: string }> {
  const userId = await getUserId()
  if (!isUuid(id)) throw new Error('Invalid song')
  const [song] = await db
    .select()
    .from(songs)
    .where(and(eq(songs.id, id), eq(songs.userId, userId)))
    .limit(1)
  if (!song) throw new Error('Song not found')
  const [row] = await db
    .insert(songs)
    .values({
      userId,
      title: `${song.title} (copy)`.slice(0, 200),
      artist: song.artist,
      key: song.key,
      tempo: song.tempo,
      accidental: song.accidental,
      lyrics: song.lyrics,
      notes: song.notes,
    })
    .returning({ id: songs.id })
  revalidatePath('/', 'layout')
  return row
}
