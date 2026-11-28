import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { requireUser } from '@/lib/session'
import { getCollection, listSongs } from '@/lib/queries'
import { CollectionDetail } from '@/components/collections/collection-detail'
import { toVisibility } from '@/lib/sharing'

type Props = { params: Promise<{ id: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params
  const user = await requireUser()
  const collection = await getCollection(user.id, id)
  return { title: collection?.name ?? 'Collection' }
}

export default async function CollectionPage({ params }: Props) {
  const { id } = await params
  const user = await requireUser()
  const [collection, songs] = await Promise.all([getCollection(user.id, id), listSongs(user.id)])
  if (!collection) notFound()

  return (
    <CollectionDetail
      collection={{
        id: collection.id,
        name: collection.name,
        description: collection.description,
        visibility: toVisibility(collection.visibility),
        shareToken: collection.shareToken,
        sourceAuthor: collection.sourceAuthor,
      }}
      items={collection.items.map((item) => ({
        ...item,
        accidental: item.accidental === 'flat' ? 'flat' : 'sharp',
      }))}
      allSongs={songs.map((s) => ({ id: s.id, title: s.title, artist: s.artist, key: s.key, timeSignature: s.timeSignature }))}
    />
  )
}
