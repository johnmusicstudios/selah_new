import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowLeft } from 'lucide-react'
import { requireUser } from '@/lib/session'
import { findSongCopy, getSharedSong } from '@/lib/sharing'
import { buttonVariants } from '@/components/ui/button'
import { SharedBanner } from '@/components/sharing/shared-banner'
import { SharedSongView } from '@/components/sharing/shared-song-view'
import { SaveCopyButton } from '@/components/sharing/save-copy-button'
import { cn } from '@/lib/utils'

type Props = { params: Promise<{ token: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { token } = await params
  const song = await getSharedSong(token)
  return { title: song ? `${song.title} (shared)` : 'Shared song', robots: { index: false } }
}

export default async function SharedSongPage({ params }: Props) {
  const { token } = await params
  const user = await requireUser()
  const song = await getSharedSong(token)
  if (!song) notFound()

  const isOwner = song.userId === user.id
  const existingCopyId = isOwner ? null : await findSongCopy(user.id, song.sourceSongId ?? song.id)

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-start gap-2">
        <Link href="/discover" className={cn(buttonVariants({ variant: 'ghost', size: 'icon' }), 'mt-0.5 shrink-0')} aria-label="Back to Discover">
          <ArrowLeft aria-hidden />
        </Link>
        <div className="min-w-0 flex-1">
          <h1 className="text-balance text-2xl font-semibold tracking-tight text-foreground">{song.title}</h1>
          <p className="text-sm text-muted-foreground">
            {[song.artist, `Original key ${song.key}`, song.timeSignature ? `${song.timeSignature} time` : null]
              .filter(Boolean)
              .join(' · ')}
          </p>
        </div>
      </div>

      {!isOwner && <SharedBanner ownerName={song.ownerName} kind="song" />}

      <SaveCopyButton kind="song" token={token} isOwner={isOwner} ownHref={`/songs/${song.id}`} existingCopyId={existingCopyId} />

      <SharedSongView lyrics={song.lyrics} songKey={song.key} accidental={song.accidental === 'flat' ? 'flat' : 'sharp'} />

      {song.notes && (
        <section aria-labelledby="song-notes" className="rounded-xl border bg-card p-4">
          <h2 id="song-notes" className="mb-1 text-sm font-semibold text-foreground">
            Notes
          </h2>
          <p className="text-sm leading-relaxed whitespace-pre-wrap text-muted-foreground">{song.notes}</p>
        </section>
      )}
    </div>
  )
}
