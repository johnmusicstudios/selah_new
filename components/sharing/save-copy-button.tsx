'use client'

import { useTransition } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { BookmarkPlus, Check } from 'lucide-react'
import { toast } from 'sonner'
import { copySharedCollection, copySharedSong, copySongFromSharedCollection } from '@/app/actions/sharing'
import { Button, buttonVariants } from '@/components/ui/button'
import { cn } from '@/lib/utils'

type Props =
  | { kind: 'song'; token: string; existingCopyId: string | null; isOwner: boolean; ownHref: string }
  | { kind: 'collection'; token: string; existingCopyId: string | null; isOwner: boolean; ownHref: string }
  | { kind: 'collection-song'; token: string; songId: string; existingCopyId: string | null; isOwner: boolean; ownHref: string }

export function SaveCopyButton(props: Props) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const isCollection = props.kind === 'collection'
  const copyHref = props.existingCopyId
    ? isCollection
      ? `/collections/${props.existingCopyId}`
      : `/songs/${props.existingCopyId}`
    : null

  if (props.isOwner) {
    return (
      <Link href={props.ownHref} className={cn(buttonVariants({ variant: 'outline', size: 'lg' }), 'px-3')}>
        Open your original
      </Link>
    )
  }

  function save() {
    startTransition(async () => {
      try {
        const { id } =
          props.kind === 'song'
            ? await copySharedSong(props.token)
            : props.kind === 'collection'
              ? await copySharedCollection(props.token)
              : await copySongFromSharedCollection(props.token, props.songId)
        toast.success(isCollection ? 'Collection saved to your library' : 'Song saved to your songbook')
        router.push(isCollection ? `/collections/${id}` : `/songs/${id}`)
      } catch (err) {
        toast.error(err instanceof Error ? err.message : 'Could not save a copy')
      }
    })
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button size="lg" onClick={save} disabled={pending} className="px-4">
        <BookmarkPlus aria-hidden />
        {pending ? 'Saving…' : copyHref ? 'Save another copy' : isCollection ? 'Save collection to my library' : 'Save to my songbook'}
      </Button>
      {copyHref && (
        <Link href={copyHref} className={cn(buttonVariants({ variant: 'outline', size: 'lg' }), 'px-3')}>
          <Check aria-hidden /> Open my copy
        </Link>
      )}
    </div>
  )
}
