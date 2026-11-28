import { requireUser } from '@/lib/session'
import { listPublic } from '@/lib/sharing'
import { DiscoverList } from '@/components/sharing/discover-list'

export const metadata = { title: 'Discover' }

type Props = { searchParams: Promise<{ q?: string }> }

export default async function DiscoverPage({ searchParams }: Props) {
  const [{ q = '' }, user] = await Promise.all([searchParams, requireUser()])
  const results = await listPublic(q)
  return <DiscoverList query={q} userId={user.id} songs={results.songs} collections={results.collections} />
}
