'use client'

import { useState, useTransition } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { ChevronRight, Globe, ListMusic, Music, Search } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { cn } from '@/lib/utils'

type SongRow = { token: string; title: string; artist: string; key: string; copyCount: number; ownerName: string | null; userId: string }
type CollectionRow = {
  token: string
  name: string
  description: string
  copyCount: number
  ownerName: string | null
  userId: string
  songCount: number
}

type Props = { query: string; userId: string; songs: SongRow[]; collections: CollectionRow[] }

function byline(owner: string | null, isMine: boolean, copies: number) {
  const parts = [isMine ? 'Shared by you' : `by ${owner ?? 'A Selah user'}`]
  if (copies > 0) parts.push(`${copies} ${copies === 1 ? 'copy' : 'copies'} saved`)
  return parts.join(' · ')
}

export function DiscoverList({ query, userId, songs, collections }: Props) {
  const router = useRouter()
  const pathname = usePathname()
  const [value, setValue] = useState(query)
  const [tab, setTab] = useState<'songs' | 'collections'>('songs')
  const [pending, startTransition] = useTransition()

  function submit(e: React.FormEvent) {
    e.preventDefault()
    const q = value.trim()
    startTransition(() => router.replace(q ? `${pathname}?q=${encodeURIComponent(q)}` : pathname))
  }

  const tabs = [
    { id: 'songs' as const, label: 'Songs', count: songs.length },
    { id: 'collections' as const, label: 'Collections', count: collections.length },
  ]

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">Discover</h1>
        <p className="text-sm leading-relaxed text-muted-foreground">
          Songs and setlists shared publicly by other worship teams. Save a copy to make it your own.
        </p>
      </div>

      <form onSubmit={submit} role="search" className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
        <label htmlFor="discover-search" className="sr-only">
          Search shared songs and collections
        </label>
        <Input
          id="discover-search"
          type="search"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder="Search by title, artist, or person"
          className="h-11 pl-9"
          enterKeyHint="search"
        />
      </form>

      <div role="tablist" aria-label="Shared content" className="grid grid-cols-2 gap-1 rounded-lg bg-muted p-1">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => setTab(t.id)}
            className={cn(
              'h-9 rounded-md text-sm text-muted-foreground transition-colors',
              tab === t.id && 'bg-card font-semibold text-foreground shadow-sm',
            )}
          >
            {t.label} <span className="tabular-nums">({t.count})</span>
          </button>
        ))}
      </div>

      <div role="tabpanel" aria-busy={pending} className={cn(pending && 'opacity-60')}>
        {tab === 'songs' ? (
          songs.length === 0 ? (
            <Empty query={query} kind="songs" />
          ) : (
            <ul className="flex flex-col divide-y overflow-hidden rounded-xl border bg-card">
              {songs.map((s) => (
                <li key={s.token}>
                  <Link href={`/shared/songs/${s.token}`} className="flex items-center gap-3 px-3 py-3 transition-colors hover:bg-muted/50">
                    <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-secondary text-secondary-foreground">
                      <Music className="size-5" aria-hidden />
                    </span>
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="truncate font-medium text-foreground">{s.title}</span>
                      <span className="truncate text-sm text-muted-foreground">
                        {[s.artist, byline(s.ownerName, s.userId === userId, s.copyCount)].filter(Boolean).join(' · ')}
                      </span>
                    </span>
                    <span className="shrink-0 rounded-md bg-muted px-2 py-0.5 text-sm font-semibold text-foreground">{s.key}</span>
                    <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                  </Link>
                </li>
              ))}
            </ul>
          )
        ) : collections.length === 0 ? (
          <Empty query={query} kind="collections" />
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2">
            {collections.map((c) => (
              <li key={c.token}>
                <Link
                  href={`/shared/collections/${c.token}`}
                  className="flex h-full flex-col gap-3 rounded-xl border bg-card p-4 transition-colors hover:border-ring/60 hover:bg-muted/40"
                >
                  <div className="flex items-start gap-3">
                    <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                      <ListMusic className="size-5" aria-hidden />
                    </span>
                    <div className="min-w-0">
                      <h2 className="truncate font-semibold text-foreground">{c.name}</h2>
                      <p className="text-sm text-muted-foreground">
                        {c.songCount} {c.songCount === 1 ? 'song' : 'songs'} · {byline(c.ownerName, c.userId === userId, c.copyCount)}
                      </p>
                    </div>
                  </div>
                  {c.description && <p className="line-clamp-2 text-sm leading-relaxed text-muted-foreground">{c.description}</p>}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}

function Empty({ query, kind }: { query: string; kind: 'songs' | 'collections' }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed bg-card px-6 py-12 text-center">
      <span className="flex size-12 items-center justify-center rounded-2xl bg-secondary text-secondary-foreground">
        <Globe className="size-5" aria-hidden />
      </span>
      <p className="max-w-sm text-sm leading-relaxed text-muted-foreground">
        {query
          ? `No public ${kind} match "${query}".`
          : `No public ${kind} yet. Open one of yours, choose Share, and set it to Public to be the first.`}
      </p>
    </div>
  )
}
