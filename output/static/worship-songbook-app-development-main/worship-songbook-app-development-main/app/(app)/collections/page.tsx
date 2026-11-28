import { requireUser } from '@/lib/session'
import { listCollections } from '@/lib/queries'
import { CollectionList } from '@/components/collections/collection-list'

export const metadata = { title: 'Collections' }

export default async function CollectionsPage() {
  const user = await requireUser()
  const collections = await listCollections(user.id)
  return <CollectionList collections={collections} />
}
