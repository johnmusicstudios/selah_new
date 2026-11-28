'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ListMusic, Plus } from 'lucide-react'
import { toast } from 'sonner'
import { createCollection } from '@/app/actions/collections'
import { Button } from '@/components/ui/button'
import { CollectionFormDialog } from './collection-form-dialog'

type Row = { id: string; name: string; description: string; songCount: number; updatedAt: Date }

const dateFormat = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', year: 'numeric' })

export function CollectionList({ collections }: { collections: Row[] }) {
  const router = useRouter()
  const [open, setOpen] = useState(false)

  async function handleCreate(values: { name: string; description: string }) {
    const { id } = await createCollection(values)
    toast.success('Collection created')
    router.push(`/collections/${id}`)
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">Collections</h1>
          <p className="text-sm text-muted-foreground">Setlists and song groups for your services.</p>
        </div>
        <Button size="lg" onClick={() => setOpen(true)} className="px-3">
          <Plus aria-hidden /> New collection
        </Button>
      </div>

      {collections.length === 0 ? (
        <div className="flex flex-col items-center gap-4 rounded-xl border border-dashed bg-card px-6 py-14 text-center">
          <span className="flex size-14 items-center justify-center rounded-2xl bg-secondary text-secondary-foreground">
            <ListMusic className="size-6" aria-hidden />
          </span>
          <div className="flex flex-col gap-1">
            <h2 className="font-semibold text-foreground">No collections yet</h2>
            <p className="max-w-sm text-sm leading-relaxed text-muted-foreground">
              Create a collection for Sunday&apos;s setlist, a youth night, or your Christmas songs. Each song can have its
              own key inside a collection.
            </p>
          </div>
          <Button size="lg" onClick={() => setOpen(true)} className="px-4">
            <Plus aria-hidden /> Create a collection
          </Button>
        </div>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {collections.map((c) => (
            <li key={c.id}>
              <Link
                href={`/collections/${c.id}`}
                className="flex h-full flex-col gap-3 rounded-xl border bg-card p-4 transition-colors hover:border-ring/60 hover:bg-muted/40"
              >
                <div className="flex items-start gap-3">
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                    <ListMusic className="size-5" aria-hidden />
                  </span>
                  <div className="min-w-0">
                    <h2 className="truncate font-semibold text-foreground">{c.name}</h2>
                    <p className="text-sm text-muted-foreground">
                      {c.songCount} {c.songCount === 1 ? 'song' : 'songs'} · Updated {dateFormat.format(new Date(c.updatedAt))}
                    </p>
                  </div>
                </div>
                {c.description && <p className="line-clamp-2 text-sm leading-relaxed text-muted-foreground">{c.description}</p>}
              </Link>
            </li>
          ))}
        </ul>
      )}

      <CollectionFormDialog
        open={open}
        onOpenChange={setOpen}
        title="New collection"
        submitLabel="Create collection"
        onSubmit={handleCreate}
      />
    </div>
  )
}
