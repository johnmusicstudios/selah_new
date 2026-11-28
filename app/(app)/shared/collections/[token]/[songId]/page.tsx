import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowLeft, ChevronLeft, ChevronRight } from 'lucide-react'
import { requireUser } from '@/lib/session'
import { findSongCopy, getSharedCollectionSong } from '@/lib/sharing'
import { buttonVariants } from '@/components/ui/button'
import { SharedBanner } from '@/components/sharing/shared-banner'
import { SharedSongView } from '@/components/sharing/shared-song-view'
import { SaveCopyButton } from '@/components/sharing/save-copy-button'
import { cn } from '@/lib/utils'

type Props = { params: Promise<{ token: string; songId: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { token, songId } = await params
  const found = await getSharedCollectionSong(token, songId)
  return { title: found ? `${found.song.title} (shared)` : 'Shared song', robots: { index: false } }
}

export default async function SharedCollectionSongPage({ params }: Props) {
  const { token, songId } = await params
  const user = await requireUser()
  const found = await getSharedCollectionSong(token, songId)
  if (!found) notFound()
  const { collection, song, index } = found

  const isOwner = song.userId === user.id
  const existingCopyId = isOwner ? null : await findSongCopy(user.id, song.sourceSongId ?? song.id)
  const prev = collection.items[index - 1]
  const next = collection.items[index + 1]
  const base = `/shared/collections/${token}`

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-2 rounded-xl bg-secondary px-3 py-2 text-sm text-secondary-foreground">
        <Link href={base} className="min-w-0 truncate font-medium hover:underline">
          {collection.name}
        </Link>
        <span className="shrink-0 tabular-nums">
          {index + 1} / {collection.items.length}
        </span>
      </div>

      <div className="flex items-start gap-2">
        <Link href={base} className={cn(buttonVariants({ variant: 'ghost', size: 'icon' }), 'mt-0.5 shrink-0')} aria-label="Back to collection">
          <ArrowLeft aria-hidden />
        </Link>
        <div className="min-w-0 flex-1">
          <h1 className="text-balance text-2xl font-semibold tracking-tight text-foreground">{song.title}</h1>
          <p className="text-sm text-muted-foreground">
            {[song.artist, `Original key ${song.key}`].filter(Boolean).join(' · ')}
          </p>
        </div>
      </div>

      {!isOwner && <SharedBanner ownerName={collection.ownerName} kind="song" />}

      <SaveCopyButton
        kind="collection-song"
        token={token}
        songId={song.id}
        isOwner={isOwner}
        ownHref={`/songs/${song.id}`}
        existingCopyId={existingCopyId}
      />

      <SharedSongView
        key={song.id}
        lyrics={song.lyrics}
        songKey={song.key}
        accidental={song.accidental === 'flat' ? 'flat' : 'sharp'}
        initialSteps={collection.items[index].transpose}
      />

      <nav aria-label="Collection navigation" className="flex items-center justify-between gap-2">
        {prev ? (
          <Link href={`${base}/${prev.songId}`} className={cn(buttonVariants({ variant: 'outline', size: 'lg' }), 'max-w-[48%] px-3')}>
            <ChevronLeft aria-hidden /> <span className="truncate">{prev.title}</span>
          </Link>
        ) : (
          <span />
        )}
        {next && (
          <Link href={`${base}/${next.songId}`} className={cn(buttonVariants({ variant: 'outline', size: 'lg' }), 'max-w-[48%] px-3')}>
            <span className="truncate">{next.title}</span> <ChevronRight aria-hidden />
          </Link>
        )}
      </nav>
    </div>
  )
}
