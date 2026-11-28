'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { ChevronRight, Music, Plus, Search } from 'lucide-react'
import { buttonVariants } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { cn } from '@/lib/utils'

type SongRow = {
  id: string
  title: string
  artist: string
  key: string
  timeSignature: string
  updatedAt: Date
}

export function SongLibrary({ songs, firstName }: { songs: SongRow[]; firstName: string }) {
  const [query, setQuery] = useState('')
  const [keyFilter, setKeyFilter] = useState<string | null>(null)

  const keys = useMemo(() => [...new Set(songs.map((s) => s.key))].sort(), [songs])
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return songs.filter(
      (s) =>
        (!keyFilter || s.key === keyFilter) &&
        (!q || s.title.toLowerCase().includes(q) || s.artist.toLowerCase().includes(q)),
    )
  }, [songs, query, keyFilter])

  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-end justify-between gap-4">
        <div>
          <p className="text-sm text-muted-foreground">Welcome, {firstName}</p>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">My songbook</h1>
        </div>
        <Link href="/songs/new" className={cn(buttonVariants({ size: 'lg' }), 'hidden px-3 md:inline-flex')}>
          <Plus aria-hidden /> New song
        </Link>
      </div>

      {songs.length === 0 ? (
        <EmptyState />
      ) : (
        <>
          <div className="flex flex-col gap-3">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
              <Input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search by title or artist"
                aria-label="Search songs"
                className="h-11 bg-card pl-9"
              />
            </div>
            {keys.length > 1 && (
              <div className="flex gap-1.5 overflow-x-auto pb-1" role="group" aria-label="Filter by key">
                <FilterChip active={!keyFilter} onClick={() => setKeyFilter(null)}>
                  All keys
                </FilterChip>
                {keys.map((k) => (
                  <FilterChip key={k} active={keyFilter === k} onClick={() => setKeyFilter(keyFilter === k ? null : k)}>
                    {k}
                  </FilterChip>
                ))}
              </div>
            )}
          </div>

          <p className="text-xs text-muted-foreground" aria-live="polite">
            {filtered.length} of {songs.length} {songs.length === 1 ? 'song' : 'songs'}
          </p>

          <ul className="flex flex-col divide-y overflow-hidden rounded-xl border bg-card">
            {filtered.map((song) => (
              <li key={song.id}>
                <Link
                  href={`/songs/${song.id}`}
                  className="flex items-center gap-3 px-3 py-3 transition-colors hover:bg-muted/60 focus-visible:bg-muted/60 focus-visible:outline-none"
                >
                  <span className="flex size-12 shrink-0 flex-col items-center justify-center rounded-lg bg-secondary leading-tight text-secondary-foreground">
                    <span className="text-sm font-bold">
                      <span className="sr-only">Key </span>
                      {song.key}
                    </span>
                    {song.timeSignature && (
                      <span className="text-[11px] font-medium tabular-nums opacity-75">
                        <span className="sr-only">, time signature </span>
                        {song.timeSignature}
                      </span>
                    )}
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="truncate font-medium text-foreground">{song.title}</span>
                    <span className="truncate text-sm text-muted-foreground">{song.artist || 'No artist'}</span>
                  </span>
                  <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                </Link>
              </li>
            ))}
            {filtered.length === 0 && (
              <li className="px-4 py-10 text-center text-sm text-muted-foreground">No songs match your search.</li>
            )}
          </ul>
        </>
      )}
    </div>
  )
}

function FilterChip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        'shrink-0 rounded-full border bg-card px-3 py-1 text-sm text-muted-foreground transition-colors hover:text-foreground',
        active && 'border-primary bg-primary text-primary-foreground hover:text-primary-foreground',
      )}
    >
      {children}
    </button>
  )
}

function EmptyState() {
  return (
    <div className="flex flex-col items-center gap-4 rounded-xl border border-dashed bg-card px-6 py-14 text-center">
      <span className="flex size-14 items-center justify-center rounded-2xl bg-secondary text-secondary-foreground">
        <Music className="size-6" aria-hidden />
      </span>
      <div className="flex flex-col gap-1">
        <h2 className="font-semibold text-foreground">Your songbook is empty</h2>
        <p className="max-w-sm text-sm leading-relaxed text-muted-foreground">
          Add your first song with lyrics and chords. You can paste chords-over-lyrics from anywhere and convert them in
          one tap.
        </p>
      </div>
      <Link href="/songs/new" className={cn(buttonVariants({ size: 'lg' }), 'px-4')}>
        <Plus aria-hidden /> Create your first song
      </Link>
    </div>
  )
}
