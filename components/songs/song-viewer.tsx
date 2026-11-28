'use client'

import { useEffect, useState, useTransition } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Copy,
  Maximize,
  Minus,
  MoreHorizontal,
  Pencil,
  Plus,
  RotateCcw,
  Share2,
  Sun,
  Trash2,
} from 'lucide-react'
import { toast } from 'sonner'
import { deleteSong, duplicateSong } from '@/app/actions/songs'
import { setSongTranspose } from '@/app/actions/collections'
import { Button, buttonVariants } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { countNotes, normalizeSteps, noteIndex, transposeKey, type Accidental } from '@/lib/music'
import { cn } from '@/lib/utils'
import { KeySelect } from './key-select'
import { SongSheet, type SheetView } from './song-sheet'
import { AddToCollections } from './add-to-collections'
import { ShareDialog, type Visibility } from '@/components/sharing/share-dialog'

type Props = {
  song: {
    id: string
    title: string
    artist: string
    key: string
    timeSignature: string
    accidental: Accidental
    lyrics: string
    notes: string
    visibility: Visibility
    shareToken: string | null
    sourceAuthor: string
  }
  collections: { id: string; name: string }[]
  memberOf: string[]
  context: {
    id: string
    name: string
    index: number
    total: number
    transpose: number
    prev: { id: string; title: string } | null
    next: { id: string; title: string } | null
  } | null
}

export function SongViewer({ song, collections, memberOf, context }: Props) {
  const router = useRouter()
  const [steps, setSteps] = useState(context?.transpose ?? 0)
  const [accidental, setAccidental] = useState<Accidental>(song.accidental)
  const [fontSize, setFontSize] = useState(19)
  const hasNotes = countNotes(song.lyrics) > 0
  const [view, setView] = useState<SheetView>('chords')
  const [wakeLock, setWakeLock] = useState(false)
  const [canWakeLock, setCanWakeLock] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [collectionsOpen, setCollectionsOpen] = useState(false)
  const [shareOpen, setShareOpen] = useState(false)
  const [pending, startTransition] = useTransition()

  const shift = normalizeSteps(steps)
  const currentKey = transposeKey(song.key, shift, accidental)
  const isMinor = song.key.endsWith('m')
  const keyChanged = context && normalizeSteps(context.transpose) !== shift

  useEffect(() => {
    setCanWakeLock('wakeLock' in navigator)
  }, [])

  useEffect(() => {
    if (!wakeLock || !('wakeLock' in navigator)) return
    let sentinel: WakeLockSentinel | null = null
    let cancelled = false
    const acquire = async () => {
      try {
        sentinel = await navigator.wakeLock.request('screen')
        if (cancelled) sentinel.release()
      } catch {
        setWakeLock(false)
      }
    }
    acquire()
    const onVisible = () => document.visibilityState === 'visible' && acquire()
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      cancelled = true
      document.removeEventListener('visibilitychange', onVisible)
      sentinel?.release()
    }
  }, [wakeLock])

  function chooseKey(target: string) {
    const from = noteIndex(song.key.replace(/m$/, ''))
    const to = noteIndex(target.replace(/m$/, ''))
    if (from < 0 || to < 0) return
    setSteps(normalizeSteps(to - from))
  }

  function saveCollectionKey() {
    if (!context) return
    startTransition(async () => {
      try {
        await setSongTranspose(context.id, song.id, shift)
        toast.success(`Saved ${currentKey} for ${context.name}`)
      } catch {
        toast.error('Could not save the key')
      }
    })
  }

  function handleDuplicate() {
    startTransition(async () => {
      try {
        const { id } = await duplicateSong(song.id)
        toast.success('Song duplicated')
        router.push(`/songs/${id}/edit`)
      } catch {
        toast.error('Could not duplicate the song')
      }
    })
  }

  function handleDelete() {
    startTransition(async () => {
      try {
        await deleteSong(song.id)
        toast.success('Song deleted')
        router.push('/')
      } catch {
        toast.error('Could not delete the song')
      }
    })
  }

  const backHref = context ? `/collections/${context.id}` : '/'
  const collectionQuery = context ? `?collection=${context.id}` : ''

  return (
    <div className="flex flex-col gap-4">
      {context && (
        <div className="flex items-center justify-between gap-2 rounded-xl bg-secondary px-3 py-2 text-sm text-secondary-foreground">
          <Link href={backHref} className="min-w-0 truncate font-medium hover:underline">
            {context.name}
          </Link>
          <span className="shrink-0 tabular-nums">
            {context.index + 1} / {context.total}
          </span>
        </div>
      )}

      <div className="flex items-start gap-2">
        <Link href={backHref} className={cn(buttonVariants({ variant: 'ghost', size: 'icon' }), 'mt-0.5 shrink-0')} aria-label="Back">
          <ArrowLeft aria-hidden />
        </Link>
        <div className="min-w-0 flex-1">
          <h1 className="text-balance text-2xl font-semibold tracking-tight text-foreground">{song.title}</h1>
          <p className="text-sm text-muted-foreground">
            {[song.artist, `Original key ${song.key}`, song.timeSignature ? `${song.timeSignature} time` : null].filter(Boolean).join(' · ')}
          </p>
          {(song.sourceAuthor || song.visibility !== 'private') && (
            <p className="mt-1 text-xs text-muted-foreground">
              {[
                song.sourceAuthor ? `Copied from ${song.sourceAuthor}` : null,
                song.visibility === 'public' ? 'Public' : song.visibility === 'link' ? 'Shared by link' : null,
              ]
                .filter(Boolean)
                .join(' · ')}
            </p>
          )}
        </div>
        <Button variant="outline" size="icon-lg" onClick={() => setShareOpen(true)} aria-label="Share song" className="shrink-0">
          <Share2 aria-hidden />
        </Button>
        <Link href={`/songs/${song.id}/edit`} className={cn(buttonVariants({ variant: 'outline', size: 'lg' }), 'shrink-0 px-3')}>
          <Pencil aria-hidden /> <span className="hidden sm:inline">Edit</span>
          <span className="sr-only sm:hidden">Edit song</span>
        </Link>
        <DropdownMenu>
          <DropdownMenuTrigger
            render={<Button variant="outline" size="icon-lg" aria-label="More actions" className="shrink-0" />}
          >
            <MoreHorizontal aria-hidden />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-52">
            <DropdownMenuItem onClick={() => setCollectionsOpen(true)}>
              <Plus aria-hidden /> Add to collection
            </DropdownMenuItem>
            <DropdownMenuItem onClick={handleDuplicate} disabled={pending}>
              <Copy aria-hidden /> Duplicate
            </DropdownMenuItem>
            <DropdownMenuItem
              onClick={() => document.getElementById('song-stage')?.requestFullscreen?.().catch(() => {})}
            >
              <Maximize aria-hidden /> Full screen
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem variant="destructive" onClick={() => setConfirmDelete(true)}>
              <Trash2 aria-hidden /> Delete song
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <section
        aria-label="Song controls"
        className="sticky top-[calc(env(safe-area-inset-top)+3.75rem)] z-20 flex flex-wrap items-center gap-2 rounded-xl border bg-card/95 p-2 backdrop-blur"
      >
        <div className="flex items-center gap-1" role="group" aria-label="Transpose">
          <Button variant="outline" size="icon-lg" onClick={() => setSteps((s) => normalizeSteps(s - 1))} aria-label="Transpose down a half step">
            <Minus aria-hidden />
          </Button>
          <KeySelect
            value={currentKey}
            accidental={accidental}
            onChange={chooseKey}
            includeMinor={isMinor}
            aria-label="Display key"
            className="w-20 [&_select]:h-9 [&_select]:font-semibold"
          />
          <Button variant="outline" size="icon-lg" onClick={() => setSteps((s) => normalizeSteps(s + 1))} aria-label="Transpose up a half step">
            <Plus aria-hidden />
          </Button>
          <Button
            variant="ghost"
            size="icon-lg"
            onClick={() => setSteps(context?.transpose ?? 0)}
            aria-label="Reset key"
            disabled={shift === normalizeSteps(context?.transpose ?? 0)}
          >
            <RotateCcw aria-hidden />
          </Button>
          <span className="w-10 text-xs text-muted-foreground tabular-nums" aria-live="polite">
            {shift > 0 ? `+${shift}` : shift}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-0.5 rounded-lg bg-muted p-0.5" role="radiogroup" aria-label="Accidentals">
          {(['sharp', 'flat'] as const).map((a) => (
            <button
              key={a}
              type="button"
              role="radio"
              aria-checked={accidental === a}
              onClick={() => setAccidental(a)}
              className={cn(
                'h-8 rounded-md px-2.5 text-sm text-muted-foreground',
                accidental === a && 'bg-card font-semibold text-foreground shadow-sm',
              )}
            >
              <span className="font-symbols" aria-hidden>
                {a === 'sharp' ? '♯' : '♭'}
              </span>{' '}
              {a === 'sharp' ? 'Sharp' : 'Flat'}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-0.5" role="group" aria-label="Text size">
          <Button variant="ghost" size="icon-lg" onClick={() => setFontSize((f) => Math.max(13, f - 2))} aria-label="Smaller text">
            <span className="text-xs font-semibold">A</span>
          </Button>
          <Button variant="ghost" size="icon-lg" onClick={() => setFontSize((f) => Math.min(40, f + 2))} aria-label="Larger text">
            <span className="text-lg font-semibold">A</span>
          </Button>
        </div>

        <div className="grid grid-cols-3 gap-0.5 rounded-lg bg-muted p-0.5" role="radiogroup" aria-label="Sheet view">
          {(
            [
              ['chords', 'Chords'],
              ['notes', 'Notes'],
              ['lyrics', 'Lyrics only'],
            ] as const
          ).map(([value, label]) => (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={view === value}
              onClick={() => setView(value)}
              className={cn(
                'h-8 rounded-md px-2.5 text-sm whitespace-nowrap text-muted-foreground',
                view === value && 'bg-card font-semibold text-foreground shadow-sm',
              )}
            >
              {label}
            </button>
          ))}
        </div>

        {canWakeLock && (
          <Button
            variant={wakeLock ? 'secondary' : 'ghost'}
            size="lg"
            onClick={() => setWakeLock((v) => !v)}
            aria-pressed={wakeLock}
            className="px-2.5"
          >
            <Sun aria-hidden /> {wakeLock ? 'Screen stays on' : 'Keep screen on'}
          </Button>
        )}

        {keyChanged && (
          <Button size="lg" onClick={saveCollectionKey} disabled={pending} className="ml-auto px-3">
            Save {currentKey} for this collection
          </Button>
        )}
      </section>

      {song.notes.trim() && (
        <aside className="rounded-xl border-l-4 border-highlight bg-card px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap text-muted-foreground">
          {song.notes}
        </aside>
      )}

      <article id="song-stage" className="overflow-auto rounded-xl border bg-card px-5 py-6 md:px-8">
        {view === 'notes' && !hasNotes && (
          <p className="mb-4 rounded-lg bg-muted px-3 py-2 text-sm text-muted-foreground">
            No melody notes yet.{' '}
            <Link href={`/songs/${song.id}/edit?mode=notes`} className="font-medium text-foreground underline">
              Add notes
            </Link>
          </p>
        )}
        <SongSheet lyrics={song.lyrics} steps={shift} accidental={accidental} view={view} fontSize={fontSize} />
      </article>

      {context && (context.prev || context.next) && (
        <nav aria-label="Collection navigation" className="grid grid-cols-2 gap-3">
          {context.prev ? (
            <Link
              href={`/songs/${context.prev.id}${collectionQuery}`}
              className="flex min-w-0 items-center gap-2 rounded-xl border bg-card px-3 py-3 transition-colors hover:bg-muted"
            >
              <ChevronLeft className="size-4 shrink-0 text-muted-foreground" aria-hidden />
              <span className="min-w-0">
                <span className="block text-xs text-muted-foreground">Previous</span>
                <span className="block truncate text-sm font-medium text-foreground">{context.prev.title}</span>
              </span>
            </Link>
          ) : (
            <span />
          )}
          {context.next && (
            <Link
              href={`/songs/${context.next.id}${collectionQuery}`}
              className="flex min-w-0 items-center justify-end gap-2 rounded-xl border bg-card px-3 py-3 text-right transition-colors hover:bg-muted"
            >
              <span className="min-w-0">
                <span className="block text-xs text-muted-foreground">Next</span>
                <span className="block truncate text-sm font-medium text-foreground">{context.next.title}</span>
              </span>
              <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
            </Link>
          )}
        </nav>
      )}

      <ShareDialog
        open={shareOpen}
        onOpenChange={setShareOpen}
        kind="song"
        id={song.id}
        title={song.title}
        visibility={song.visibility}
        shareToken={song.shareToken}
      />

      <AddToCollections
        open={collectionsOpen}
        onOpenChange={setCollectionsOpen}
        songId={song.id}
        collections={collections}
        memberOf={memberOf}
      />

      <ConfirmDialog
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        title={`Delete "${song.title}"?`}
        description="This removes the song from your songbook and every collection. This can't be undone."
        confirmLabel="Delete song"
        onConfirm={handleDelete}
      />
    </div>
  )
}
