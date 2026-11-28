'use client'

import { useRef, useState } from 'react'
import { Delete, Slash, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { CHORD_EXTENSIONS, noteNames, type Accidental } from '@/lib/music'
import { cn } from '@/lib/utils'

type Props = {
  accidental: Accidental
  recentChords: string[]
  onInsert: (chord: string) => void
  onDeleteChord: () => void
}

type SlashStage = null | 'root' | { root: string }

export function ChordDock({ accidental, recentChords, onInsert, onDeleteChord }: Props) {
  const names = noteNames(accidental)
  const [slash, setSlash] = useState<SlashStage>(null)
  const [extensionRoot, setExtensionRoot] = useState<string | null>(null)
  const pressTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const longPressed = useRef(false)

  function chooseRoot(chord: string) {
    if (slash === 'root') {
      setSlash({ root: chord })
      return
    }
    onInsert(chord)
  }

  function handleNote(note: string) {
    if (longPressed.current) {
      longPressed.current = false
      return
    }
    if (slash && typeof slash === 'object') {
      onInsert(`${slash.root}/${note}`)
      setSlash(null)
      return
    }
    chooseRoot(note)
  }

  function startPress(note: string) {
    if (slash && typeof slash === 'object') return
    longPressed.current = false
    pressTimer.current = setTimeout(() => {
      longPressed.current = true
      setExtensionRoot(note)
    }, 480)
  }

  function cancelPress() {
    if (pressTimer.current) clearTimeout(pressTimer.current)
  }

  const choosingBass = slash !== null && typeof slash === 'object'
  const hint = choosingBass
    ? `Choose the bass note for ${slash.root}/…`
    : slash === 'root'
      ? 'Choose the chord for the slash chord (long-press for extensions)'
      : 'Tap = major · Long-press or right-click = extensions'

  return (
    <div className="flex flex-col gap-3 rounded-xl border bg-card p-3">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs text-muted-foreground" aria-live="polite">
          {hint}
        </p>
        <div className="flex shrink-0 gap-1">
          {slash ? (
            <Button type="button" variant="ghost" size="sm" onClick={() => setSlash(null)}>
              <X aria-hidden /> Cancel
            </Button>
          ) : (
            <Button type="button" variant="secondary" size="sm" onClick={() => setSlash('root')}>
              <Slash aria-hidden /> Slash chord
            </Button>
          )}
          <Button type="button" variant="ghost" size="icon-sm" onClick={onDeleteChord} aria-label="Delete chord before cursor">
            <Delete aria-hidden />
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-6 gap-1.5" role="group" aria-label="Chord root notes">
        {names.map((note) => (
          <button
            key={note}
            type="button"
            onClick={() => handleNote(note)}
            onPointerDown={() => startPress(note)}
            onPointerUp={cancelPress}
            onPointerLeave={cancelPress}
            onContextMenu={(e) => {
              e.preventDefault()
              if (!choosingBass) setExtensionRoot(note)
            }}
            className={cn(
              'h-11 touch-manipulation rounded-lg border bg-background text-sm font-semibold text-foreground transition-colors select-none hover:border-ring hover:bg-accent active:bg-accent',
              choosingBass && 'border-highlight/40 bg-accent text-accent-foreground',
            )}
          >
            {note}
          </button>
        ))}
      </div>

      {recentChords.length > 0 && !choosingBass && (
        <div className="flex flex-col gap-1.5">
          <p className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">In this song</p>
          <div className="flex flex-wrap gap-1.5">
            {recentChords.map((chord) => (
              <button
                key={chord}
                type="button"
                onClick={() => chooseRoot(chord)}
                className="h-8 rounded-md bg-muted px-2.5 text-sm font-semibold text-chord transition-colors hover:bg-accent"
              >
                {chord}
              </button>
            ))}
          </div>
        </div>
      )}

      <Dialog open={extensionRoot !== null} onOpenChange={(open) => !open && setExtensionRoot(null)}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>{extensionRoot} chord</DialogTitle>
            <DialogDescription>Choose an extension to insert.</DialogDescription>
          </DialogHeader>
          <div className="grid grid-cols-4 gap-1.5">
            {CHORD_EXTENSIONS.map((ext) => (
              <button
                key={ext.label}
                type="button"
                onClick={() => {
                  const chord = `${extensionRoot}${ext.suffix}`
                  setExtensionRoot(null)
                  chooseRoot(chord)
                }}
                className="flex h-12 flex-col items-center justify-center rounded-lg border bg-background text-sm transition-colors hover:border-ring hover:bg-accent"
              >
                <span className="font-semibold text-chord">
                  {extensionRoot}
                  {ext.suffix}
                </span>
                <span className="text-[10px] text-muted-foreground">{ext.label}</span>
              </button>
            ))}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
