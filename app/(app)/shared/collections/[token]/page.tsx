import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowLeft, ChevronRight } from 'lucide-react'
import { requireUser } from '@/lib/session'
import { findCollectionCopy, getSharedCollection } from '@/lib/sharing'
import { normalizeSteps, transposeKey } from '@/lib/music'
import { buttonVariants } from '@/components/ui/button'
import { SharedBanner } from '@/components/sharing/shared-banner'
import { SaveCopyButton } from '@/components/sharing/save-copy-button'
import { cn } from '@/lib/utils'

type Props = { params: Promise<{ token: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { token } = await params
  const collection = await getSharedCollection(token)
  return { title: collection ? `${collection.name} (shared)` : 'Shared collection', robots: { index: false } }
}

export default async function SharedCollectionPage({ params }: Props) {
  const { token } = await params
  const user = await requireUser()
  const collection = await getSharedCollection(token)
  if (!collection) notFound()

  const isOwner = collection.userId === user.id
  const existingCopyId = isOwner ? null : await findCollectionCopy(user.id, collection.sourceCollectionId ?? collection.id)

  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-start gap-2">
        <Link href="/discover" className={cn(buttonVariants({ variant: 'ghost', size: 'icon' }), 'mt-0.5 shrink-0')} aria-label="Back to Discover">
          <ArrowLeft aria-hidden />
        </Link>
        <div className="min-w-0 flex-1">
          <h1 className="text-balance text-2xl font-semibold tracking-tight text-foreground">{collection.name}</h1>
          <p className="text-sm text-muted-foreground">
            {collection.items.length} {collection.items.length === 1 ? 'song' : 'songs'}
          </p>
        </div>
      </div>

      {!isOwner && <SharedBanner ownerName={collection.ownerName} kind="collection" />}

      {collection.description && (
        <p className="text-sm leading-relaxed whitespace-pre-wrap text-muted-foreground">{collection.description}</p>
      )}

      <SaveCopyButton
        kind="collection"
        token={token}
        isOwner={isOwner}
        ownHref={`/collections/${collection.id}`}
        existingCopyId={existingCopyId}
      />

      {collection.items.length === 0 ? (
        <div className="rounded-xl border border-dashed bg-card px-6 py-12 text-center">
          <p className="text-sm text-muted-foreground">This collection has no songs yet.</p>
        </div>
      ) : (
        <ol className="flex flex-col divide-y overflow-hidden rounded-xl border bg-card">
          {collection.items.map((item, index) => (
            <li key={item.songId}>
              <Link
                href={`/shared/collections/${token}/${item.songId}`}
                className="flex items-center gap-3 px-3 py-3 transition-colors hover:bg-muted/50"
              >
                <span className="w-5 shrink-0 text-center text-sm text-muted-foreground tabular-nums">{index + 1}</span>
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate font-medium text-foreground">{item.title}</span>
                  <span className="truncate text-sm text-muted-foreground">{item.artist || `Original key ${item.key}`}</span>
                </span>
                <span className="shrink-0 rounded-md bg-muted px-2 py-0.5 text-sm font-semibold text-foreground">
                  {transposeKey(item.key, normalizeSteps(item.transpose), item.accidental === 'flat' ? 'flat' : 'sharp')}
                </span>
                <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
              </Link>
            </li>
          ))}
        </ol>
      )}
    </div>
  )
}
