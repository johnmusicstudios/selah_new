'use client'

import { useState, useTransition } from 'react'
import Link from 'next/link'
import { Check, ListMusic } from 'lucide-react'
import { toast } from 'sonner'
import { toggleSongInCollection } from '@/app/actions/collections'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { buttonVariants } from '@/components/ui/button'
import { cn } from '@/lib/utils'

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  songId: string
  collections: { id: string; name: string }[]
  memberOf: string[]
}

export function AddToCollections({ open, onOpenChange, songId, collections, memberOf }: Props) {
  const [selected, setSelected] = useState(() => new Set(memberOf))
  const [pending, startTransition] = useTransition()

  function toggle(id: string, name: string) {
    const include = !selected.has(id)
    setSelected((prev) => {
      const next = new Set(prev)
      if (include) next.add(id)
      else next.delete(id)
      return next
    })
    startTransition(async () => {
      try {
        await toggleSongInCollection(id, songId, include)
        toast.success(include ? `Added to ${name}` : `Removed from ${name}`)
      } catch {
        toast.error('Could not update the collection')
        setSelected((prev) => {
          const next = new Set(prev)
          if (include) next.delete(id)
          else next.add(id)
          return next
        })
      }
    })
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>Add to collection</DialogTitle>
          <DialogDescription>Choose the setlists this song belongs to.</DialogDescription>
        </DialogHeader>
        {collections.length === 0 ? (
          <div className="flex flex-col items-center gap-3 py-4 text-center">
            <ListMusic className="size-6 text-muted-foreground" aria-hidden />
            <p className="text-sm text-muted-foreground">You don&apos;t have any collections yet.</p>
            <Link href="/collections" className={buttonVariants({ variant: 'secondary' })}>
              Create a collection
            </Link>
          </div>
        ) : (
          <ul className="flex max-h-72 flex-col gap-1 overflow-y-auto" aria-busy={pending}>
            {collections.map((c) => {
              const checked = selected.has(c.id)
              return (
                <li key={c.id}>
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={checked}
                    onClick={() => toggle(c.id, c.name)}
                    className="flex w-full items-center gap-3 rounded-lg px-2 py-2.5 text-left text-sm transition-colors hover:bg-muted"
                  >
                    <span
                      className={cn(
                        'flex size-5 shrink-0 items-center justify-center rounded border',
                        checked && 'border-primary bg-primary text-primary-foreground',
                      )}
                    >
                      {checked && <Check className="size-3.5" aria-hidden />}
                    </span>
                    <span className="truncate text-foreground">{c.name}</span>
                  </button>
                </li>
              )
            })}
          </ul>
        )}
      </DialogContent>
    </Dialog>
  )
}
