'use client'

import { useMemo, useState, useTransition } from 'react'
import Link from 'next/link'
import { Check, Search } from 'lucide-react'
import { toast } from 'sonner'
import { addSongs } from '@/app/actions/collections'
import { Button, buttonVariants } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { cn } from '@/lib/utils'

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  collectionId: string
  songs: { id: string; title: string; artist: string; key: string }[]
  hasAnySongs: boolean
}

export function AddSongsDialog({ open, onOpenChange, collectionId, songs, hasAnySongs }: Props) {
  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState<string[]>([])
  const [pending, startTransition] = useTransition()

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return q ? songs.filter((s) => s.title.toLowerCase().includes(q) || s.artist.toLowerCase().includes(q)) : songs
  }, [songs, query])

  function toggle(id: string) {
    setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]))
  }

  function handleAdd() {
    startTransition(async () => {
      try {
        await addSongs(collectionId, selected)
        toast.success(`Added ${selected.length} ${selected.length === 1 ? 'song' : 'songs'}`)
        setSelected([])
        setQuery('')
        onOpenChange(false)
      } catch {
        toast.error('Could not add songs')
      }
    })
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Add songs</DialogTitle>
          <DialogDescription>Songs are added in the order you select them.</DialogDescription>
        </DialogHeader>

        {!hasAnySongs ? (
          <div className="flex flex-col items-center gap-3 py-4 text-center">
            <p className="text-sm text-muted-foreground">Your songbook is empty.</p>
            <Link href="/songs/new" className={buttonVariants({ variant: 'secondary' })}>
              Create a song
            </Link>
          </div>
        ) : songs.length === 0 ? (
          <p className="py-4 text-center text-sm text-muted-foreground">Every song is already in this collection.</p>
        ) : (
          <>
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
              <Input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search songs"
                aria-label="Search songs"
                className="h-10 pl-9"
              />
            </div>
            <ul className="-mx-1 flex max-h-72 flex-col gap-0.5 overflow-y-auto px-1">
              {filtered.map((song) => {
                const order = selected.indexOf(song.id)
                const checked = order >= 0
                return (
                  <li key={song.id}>
                    <button
                      type="button"
                      role="checkbox"
                      aria-checked={checked}
                      onClick={() => toggle(song.id)}
                      className="flex w-full items-center gap-3 rounded-lg px-2 py-2 text-left transition-colors hover:bg-muted"
                    >
                      <span
                        className={cn(
                          'flex size-5 shrink-0 items-center justify-center rounded border text-[11px] font-semibold',
                          checked && 'border-primary bg-primary text-primary-foreground',
                        )}
                      >
                        {checked ? order + 1 : null}
                        {checked && <Check className="sr-only" aria-hidden />}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium text-foreground">{song.title}</span>
                        {song.artist && <span className="block truncate text-xs text-muted-foreground">{song.artist}</span>}
                      </span>
                      <span className="shrink-0 rounded bg-secondary px-1.5 text-xs font-semibold text-secondary-foreground">
                        {song.key}
                      </span>
                    </button>
                  </li>
                )
              })}
              {filtered.length === 0 && <li className="py-6 text-center text-sm text-muted-foreground">No matches.</li>}
            </ul>
          </>
        )}

        {songs.length > 0 && (
          <DialogFooter>
            <Button size="lg" className="px-4" disabled={!selected.length || pending} onClick={handleAdd}>
              {pending ? 'Adding…' : selected.length ? `Add ${selected.length} ${selected.length === 1 ? 'song' : 'songs'}` : 'Add songs'}
            </Button>
          </DialogFooter>
        )}
      </DialogContent>
    </Dialog>
  )
}
