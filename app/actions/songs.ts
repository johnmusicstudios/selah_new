'use server'

import { and, eq } from 'drizzle-orm'
import { revalidatePath } from 'next/cache'
import { db } from '@/lib/db'
import { collectionSongs, songs } from '@/lib/db/schema'
import { getUserId } from '@/lib/session'
import { isUuid } from '@/lib/queries'
import { ensureSchema } from '@/lib/db/ensure-schema'
import { FLAT_NOTES, SHARP_NOTES } from '@/lib/music'

export type SongInput = {
  id?: string
  title: string
  artist: string
  key: string
  timeSignature: string
  accidental: 'sharp' | 'flat'
  lyrics: string
  notes: string
}

const TIME_SIGNATURE_RE = /^\d{1,2}\/(1|2|4|8|16|32)$/

const VALID_KEYS = new Set([...SHARP_NOTES, ...FLAT_NOTES].flatMap((n) => [n, n + 'm']))

function clean(input: SongInput) {
  const title = String(input.title ?? '').trim().slice(0, 200) || 'Untitled song'
  const key = VALID_KEYS.has(input.key) ? input.key : 'C'
  const ts = String(input.timeSignature ?? '').replace(/\s+/g, '')
  const timeSignature = TIME_SIGNATURE_RE.test(ts) ? ts : ''
  return {
    title,
    artist: String(input.artist ?? '').trim().slice(0, 200),
    key,
    timeSignature,
    accidental: input.accidental === 'flat' ? 'flat' : 'sharp',
    lyrics: String(input.lyrics ?? '').slice(0, 50000),
    notes: String(input.notes ?? '').slice(0, 10000),
  }
}

/** Called on every autosave; skips revalidation so the editor isn't re-rendered mid-typing. */
export async function saveSong(input: SongInput): Promise<{ id: string }> {
  const userId = await getUserId()
  await ensureSchema()
  const data = clean(input)

  if (input.id) {
    if (!isUuid(input.id)) throw new Error('Invalid song')
    const [row] = await db
      .update(songs)
      .set({ ...data, updatedAt: new Date() })
      .where(and(eq(songs.id, input.id), eq(songs.userId, userId)))
      .returning({ id: songs.id })
    if (!row) throw new Error('Song not found')
    return row
  }

  const [row] = await db
    .insert(songs)
    .values({ ...data, userId })
    .returning({ id: songs.id })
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
  await ensureSchema()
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
      timeSignature: song.timeSignature,
      accidental: song.accidental,
      lyrics: song.lyrics,
      notes: song.notes,
    })
    .returning({ id: songs.id })
  revalidatePath('/', 'layout')
  return row
}
