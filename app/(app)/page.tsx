import { requireUser } from '@/lib/session'
import { listSongs } from '@/lib/queries'
import { SongLibrary } from '@/components/songs/song-library'

export const metadata = { title: 'Songs' }

export default async function SongsPage() {
  const user = await requireUser()
  const songs = await listSongs(user.id)
  return <SongLibrary songs={songs} firstName={user.name.split(' ')[0]} />
}
