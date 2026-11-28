'use client'

import { useState } from 'react'
import { Minus, Plus, RotateCcw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { normalizeSteps, transposeKey, type Accidental } from '@/lib/music'
import { SongSheet } from '@/components/songs/song-sheet'

type Props = {
  lyrics: string
  songKey: string
  accidental: Accidental
  initialSteps?: number
}

/** Read-only sheet for someone else's song. Transposing here is local and never saved to the original. */
export function SharedSongView({ lyrics, songKey, accidental, initialSteps = 0 }: Props) {
  const [steps, setSteps] = useState(normalizeSteps(initialSteps))
  const currentKey = transposeKey(songKey, steps, accidental)

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-1 self-start rounded-xl border bg-card p-1.5" role="group" aria-label="Transpose for viewing">
        <Button variant="ghost" size="icon-lg" onClick={() => setSteps((s) => normalizeSteps(s - 1))} aria-label="Transpose down a half step">
          <Minus aria-hidden />
        </Button>
        <span className="min-w-12 text-center font-semibold text-foreground" aria-live="polite">
          {currentKey}
        </span>
        <Button variant="ghost" size="icon-lg" onClick={() => setSteps((s) => normalizeSteps(s + 1))} aria-label="Transpose up a half step">
          <Plus aria-hidden />
        </Button>
        <Button
          variant="ghost"
          size="icon-lg"
          onClick={() => setSteps(normalizeSteps(initialSteps))}
          disabled={steps === normalizeSteps(initialSteps)}
          aria-label="Reset key"
        >
          <RotateCcw aria-hidden />
        </Button>
      </div>
      <div className="rounded-xl border bg-card p-4 md:p-6">
        <SongSheet lyrics={lyrics} steps={steps} accidental={accidental} />
      </div>
    </div>
  )
}
