'use client'

import { useState, useTransition } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ArrowDown, ArrowLeft, ArrowUp, Minus, MoreHorizontal, Pencil, Play, Plus, Share2, Trash2, X } from 'lucide-react'
import { ShareDialog, type Visibility } from '@/components/sharing/share-dialog'
import { toast } from 'sonner'
import {
  deleteCollection,
  moveSong,
  removeSong,
  setSongTranspose,
  updateCollection,
} from '@/app/actions/collections'
import { Button, buttonVariants } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { normalizeSteps, transposeKey, type Accidental } from '@/lib/music'
import { cn } from '@/lib/utils'
import { CollectionFormDialog } from './collection-form-dialog'
import { AddSongsDialog } from './add-songs-dialog'

type Item = {
  songId: string
  title: string
  artist: string
  key: string
  accidental: Accidental
  transpose: number
}

type Props = {
  collection: {
    id: string
    name: string
    description: string
    visibility: Visibility
    shareToken: string | null
    sourceAuthor: string
  }
  items: Item[]
  allSongs: { id: string; title: string; artist: string; key: string }[]
}

export function CollectionDetail({ collection, items, allSongs }: Props) {
  const router = useRouter()
  const [editOpen, setEditOpen] = useState(false)
  const [addOpen, setAddOpen] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [shareOpen, setShareOpen] = useState(false)
  const [pending, startTransition] = useTransition()

  function run(action: () => Promise<unknown>, error: string) {
    startTransition(async () => {
      try {
        await action()
      } catch {
        toast.error(error)
      }
    })
  }

  const inCollection = new Set(items.map((i) => i.songId))

  return (
    <div className="flex flex-col gap-5">
      <ShareDialog
        open={shareOpen}
        onOpenChange={setShareOpen}
        kind="collection"
        id={collection.id}
        title={collection.name}
        visibility={collection.visibility}
        shareToken={collection.shareToken}
      />
      <div className="flex items-start gap-2">
        <Link
          href="/collections"
          className={cn(buttonVariants({ variant: 'ghost', size: 'icon' }), 'mt-0.5 shrink-0')}
          aria-label="Back to collections"
        >
          <ArrowLeft aria-hidden />
        </Link>
        <div className="min-w-0 flex-1">
          <h1 className="text-balance text-2xl font-semibold tracking-tight text-foreground">{collection.name}</h1>
          <p className="text-sm text-muted-foreground">
            {[
              `${items.length} ${items.length === 1 ? 'song' : 'songs'}`,
              collection.sourceAuthor ? `Copied from ${collection.sourceAuthor}` : null,
              collection.visibility === 'public' ? 'Public' : collection.visibility === 'link' ? 'Shared by link' : null,
            ]
              .filter(Boolean)
              .join(' · ')}
          </p>
        </div>
        <Button variant="outline" size="icon-lg" onClick={() => setShareOpen(true)} aria-label="Share collection" className="shrink-0">
          <Share2 aria-hidden />
        </Button>
        <DropdownMenu>
          <DropdownMenuTrigger
            render={<Button variant="outline" size="icon-lg" aria-label="Collection actions" className="shrink-0" />}
          >
            <MoreHorizontal aria-hidden />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-48">
            <DropdownMenuItem onClick={() => setEditOpen(true)}>
              <Pencil aria-hidden /> Rename
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem variant="destructive" onClick={() => setConfirmDelete(true)}>
              <Trash2 aria-hidden /> Delete collection
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {collection.description && (
        <p className="text-sm leading-relaxed whitespace-pre-wrap text-muted-foreground">{collection.description}</p>
      )}

      <div className="flex flex-wrap gap-2">
        {items.length > 0 && (
          <Link
            href={`/songs/${items[0].songId}?collection=${collection.id}`}
            className={cn(buttonVariants({ size: 'lg' }), 'px-4')}
          >
            <Play aria-hidden /> Start from first song
          </Link>
        )}
        <Button variant="outline" size="lg" onClick={() => setAddOpen(true)} className="px-3">
          <Plus aria-hidden /> Add songs
        </Button>
      </div>

      {items.length === 0 ? (
        <div className="rounded-xl border border-dashed bg-card px-6 py-12 text-center">
          <p className="text-sm text-muted-foreground">This collection is empty. Add songs from your songbook.</p>
        </div>
      ) : (
        <ol className="flex flex-col divide-y overflow-hidden rounded-xl border bg-card" aria-busy={pending}>
          {items.map((item, index) => {
            const shift = normalizeSteps(item.transpose)
            const displayKey = transposeKey(item.key, shift, item.accidental)
            return (
              <li key={item.songId} className="flex flex-wrap items-center gap-x-3 gap-y-2 px-3 py-3">
                <span className="w-5 shrink-0 text-center text-sm text-muted-foreground tabular-nums">{index + 1}</span>
                <Link
                  href={`/songs/${item.songId}?collection=${collection.id}`}
                  className="flex min-w-0 flex-1 basis-40 flex-col rounded-md hover:underline focus-visible:underline focus-visible:outline-none"
                >
                  <span className="truncate font-medium text-foreground">{item.title}</span>
                  <span className="truncate text-sm text-muted-foreground">{item.artist || `Original key ${item.key}`}</span>
                </Link>

                <div className="ml-auto flex items-center gap-1">
                  <div className="flex items-center rounded-lg border" role="group" aria-label={`Key for ${item.title}`}>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label="Lower key"
                      onClick={() =>
                        run(() => setSongTranspose(collection.id, item.songId, normalizeSteps(shift - 1)), 'Could not change key')
                      }
                    >
                      <Minus aria-hidden />
                    </Button>
                    <span className="min-w-9 text-center text-sm font-semibold text-foreground" aria-live="polite">
                      {displayKey}
                    </span>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label="Raise key"
                      onClick={() =>
                        run(() => setSongTranspose(collection.id, item.songId, normalizeSteps(shift + 1)), 'Could not change key')
                      }
                    >
                      <Plus aria-hidden />
                    </Button>
                  </div>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label="Move up"
                    disabled={index === 0}
                    onClick={() => run(() => moveSong(collection.id, item.songId, 'up'), 'Could not reorder')}
                  >
                    <ArrowUp aria-hidden />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label="Move down"
                    disabled={index === items.length - 1}
                    onClick={() => run(() => moveSong(collection.id, item.songId, 'down'), 'Could not reorder')}
                  >
                    <ArrowDown aria-hidden />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={`Remove ${item.title} from collection`}
                    onClick={() => run(() => removeSong(collection.id, item.songId), 'Could not remove song')}
                  >
                    <X aria-hidden />
                  </Button>
                </div>
              </li>
            )
          })}
        </ol>
      )}

      <AddSongsDialog
        open={addOpen}
        onOpenChange={setAddOpen}
        collectionId={collection.id}
        songs={allSongs.filter((s) => !inCollection.has(s.id))}
        hasAnySongs={allSongs.length > 0}
      />

      <CollectionFormDialog
        open={editOpen}
        onOpenChange={setEditOpen}
        title="Rename collection"
        submitLabel="Save"
        initial={{ name: collection.name, description: collection.description }}
        onSubmit={async (values) => {
          await updateCollection(collection.id, values)
          toast.success('Collection updated')
        }}
      />

      <ConfirmDialog
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        title={`Delete "${collection.name}"?`}
        description="The collection is removed. The songs stay in your songbook."
        confirmLabel="Delete collection"
        onConfirm={() =>
          startTransition(async () => {
            try {
              await deleteCollection(collection.id)
              toast.success('Collection deleted')
              router.push('/collections')
            } catch {
              toast.error('Could not delete the collection')
            }
          })
        }
      />
    </div>
  )
}
