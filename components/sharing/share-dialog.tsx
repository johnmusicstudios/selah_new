'use client'

import { useState, useTransition } from 'react'
import { Check, Copy, Globe, Link2, Lock, Share2 } from 'lucide-react'
import { toast } from 'sonner'
import { setCollectionVisibility, setSongVisibility } from '@/app/actions/sharing'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { cn } from '@/lib/utils'

export type Visibility = 'private' | 'link' | 'public'

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  kind: 'song' | 'collection'
  id: string
  title: string
  visibility: Visibility
  shareToken: string | null
}

const OPTIONS: { value: Visibility; label: string; hint: string; icon: typeof Lock }[] = [
  { value: 'private', label: 'Private', hint: 'Only you can see it.', icon: Lock },
  { value: 'link', label: 'Shared by link', hint: 'Anyone you send the link to can view and save a copy.', icon: Link2 },
  { value: 'public', label: 'Public', hint: 'Listed in Discover so every Selah user can find it and save a copy.', icon: Globe },
]

export function ShareDialog({ open, onOpenChange, kind, id, title, visibility, shareToken }: Props) {
  const [current, setCurrent] = useState(visibility)
  const [token, setToken] = useState(shareToken)
  const [copied, setCopied] = useState(false)
  const [pending, startTransition] = useTransition()

  const link =
    token && current !== 'private' && typeof window !== 'undefined'
      ? `${window.location.origin}/shared/${kind}s/${token}`
      : ''

  function choose(next: Visibility) {
    if (next === current) return
    const previous = current
    setCurrent(next)
    startTransition(async () => {
      try {
        const result = kind === 'song' ? await setSongVisibility(id, next) : await setCollectionVisibility(id, next)
        setCurrent(result.visibility)
        setToken(result.shareToken)
      } catch {
        setCurrent(previous)
        toast.error('Could not update sharing')
      }
    })
  }

  async function copyLink() {
    if (!link) return
    try {
      await navigator.clipboard.writeText(link)
      setCopied(true)
      setTimeout(() => setCopied(false), 1800)
    } catch {
      toast.error('Could not copy the link')
    }
  }

  async function nativeShare() {
    if (!link) return
    try {
      await navigator.share({ title, url: link })
    } catch {}
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Share {kind === 'song' ? 'song' : 'collection'}</DialogTitle>
          <DialogDescription>
            Others get a read-only view and can save their own copy. Your original is never changed by them.
          </DialogDescription>
        </DialogHeader>

        <div role="radiogroup" aria-label="Who can see this" className="flex flex-col gap-2" aria-busy={pending}>
          {OPTIONS.map((option) => {
            const Icon = option.icon
            const selected = current === option.value
            return (
              <button
                key={option.value}
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() => choose(option.value)}
                disabled={pending}
                className={cn(
                  'flex items-start gap-3 rounded-xl border bg-card p-3 text-left transition-colors hover:bg-muted/50 disabled:opacity-70',
                  selected && 'border-primary ring-1 ring-primary dark:border-ring dark:ring-ring',
                )}
              >
                <span
                  className={cn(
                    'flex size-9 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground',
                    selected && 'bg-primary text-primary-foreground',
                  )}
                >
                  <Icon className="size-4" aria-hidden />
                </span>
                <span className="flex flex-col gap-0.5">
                  <span className="text-sm font-medium text-foreground">{option.label}</span>
                  <span className="text-sm leading-relaxed text-muted-foreground">{option.hint}</span>
                </span>
              </button>
            )
          })}
        </div>

        {kind === 'collection' && current !== 'private' && (
          <p className="text-xs leading-relaxed text-muted-foreground">
            Songs inside this collection become viewable through it, even if each song is private on its own.
          </p>
        )}

        {link && (
          <div className="flex flex-col gap-2">
            <label htmlFor="share-link" className="text-sm font-medium text-foreground">
              Share link
            </label>
            <div className="flex gap-2">
              <Input id="share-link" readOnly value={link} className="h-10 font-mono text-xs" onFocus={(e) => e.target.select()} />
              <Button type="button" variant="outline" size="lg" onClick={copyLink} className="shrink-0 px-3">
                {copied ? <Check aria-hidden /> : <Copy aria-hidden />}
                {copied ? 'Copied' : 'Copy'}
              </Button>
            </div>
            {typeof navigator !== 'undefined' && 'share' in navigator && (
              <Button type="button" size="lg" onClick={nativeShare} className="px-3">
                <Share2 aria-hidden /> Send link
              </Button>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}
