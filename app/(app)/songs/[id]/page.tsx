import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { requireUser } from '@/lib/session'
import { getCollection, getSong, getSongCollectionIds, listCollections } from '@/lib/queries'
import { SongViewer } from '@/components/songs/song-viewer'
import { toVisibility } from '@/lib/sharing'

type Props = {
  params: Promise<{ id: string }>
  searchParams: Promise<{ collection?: string }>
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params
  const user = await requireUser()
  const song = await getSong(user.id, id)
  return { title: song?.title ?? 'Song' }
}

export default async function SongPage({ params, searchParams }: Props) {
  const [{ id }, { collection: collectionId }] = await Promise.all([params, searchParams])
  const user = await requireUser()
  const song = await getSong(user.id, id)
  if (!song) notFound()

  const [collections, memberOf, collection] = await Promise.all([
    listCollections(user.id),
    getSongCollectionIds(user.id, id),
    collectionId ? getCollection(user.id, collectionId) : Promise.resolve(null),
  ])

  let context = null
  if (collection) {
    const index = collection.items.findIndex((item) => item.songId === song.id)
    if (index >= 0) {
      context = {
        id: collection.id,
        name: collection.name,
        index,
        total: collection.items.length,
        transpose: collection.items[index].transpose,
        prev: collection.items[index - 1] ? { id: collection.items[index - 1].songId, title: collection.items[index - 1].title } : null,
        next: collection.items[index + 1] ? { id: collection.items[index + 1].songId, title: collection.items[index + 1].title } : null,
      }
    }
  }

  return (
    <SongViewer
      key={`${song.id}-${context?.id ?? ''}`}
      song={{
        id: song.id,
        title: song.title,
        artist: song.artist,
        key: song.key,
        timeSignature: song.timeSignature,
        accidental: song.accidental === 'flat' ? 'flat' : 'sharp',
        lyrics: song.lyrics,
        notes: song.notes,
        visibility: toVisibility(song.visibility),
        shareToken: song.shareToken,
        sourceAuthor: song.sourceAuthor,
      }}
      collections={collections.map((c) => ({ id: c.id, name: c.name }))}
      memberOf={memberOf}
      context={context}
    />
  )
}
