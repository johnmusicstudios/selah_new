import { notFound } from 'next/navigation'
import { requireUser } from '@/lib/session'
import { getSong } from '@/lib/queries'
import { SongEditor } from '@/components/songs/song-editor'

export const metadata = { title: 'Edit song' }

export default async function EditSongPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const user = await requireUser()
  const song = await getSong(user.id, id)
  if (!song) notFound()

  return (
    <SongEditor
      song={{
        id: song.id,
        title: song.title,
        artist: song.artist,
        key: song.key,
        tempo: song.tempo,
        accidental: song.accidental === 'flat' ? 'flat' : 'sharp',
        lyrics: song.lyrics,
        notes: song.notes,
      }}
    />
  )
}
