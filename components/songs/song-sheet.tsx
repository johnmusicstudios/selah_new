import { Fragment } from 'react'
import { parseSong, type Accidental, type MelodyNote, type Segment, type SheetMode } from '@/lib/music'
import { cn } from '@/lib/utils'
import { NoteMark } from './note-mark'

export type SheetView = SheetMode | 'lyrics'

type Props = {
  lyrics: string
  steps?: number
  accidental: Accidental
  view?: SheetView
  fontSize?: number
  className?: string
}

function Marks({ chord, notes }: { chord: string; notes: MelodyNote[] }) {
  if (notes.length) {
    return (
      <span className="flex h-[1.9em] items-end gap-[0.2em] pr-[0.35em] text-[0.8em] leading-none whitespace-nowrap">
        {notes.map((n, i) => (
          <NoteMark key={i} note={n} />
        ))}
      </span>
    )
  }
  return (
    <span className="h-[1.35em] pr-[0.35em] text-[0.85em] font-semibold leading-[1.35em] whitespace-pre text-chord">
      {chord}
    </span>
  )
}

function Chunk({
  chord,
  notes = [],
  text,
  hasMarks,
  tall,
}: {
  chord: string
  notes?: MelodyNote[]
  text: string
  hasMarks: boolean
  tall: boolean
}) {
  const hasMark = !!chord || notes.length > 0
  return (
    <span className="inline-flex flex-col align-bottom">
      {hasMarks &&
        (hasMark ? (
          <Marks chord={chord} notes={notes} />
        ) : (
          <span className={tall ? 'h-[1.52em]' : 'h-[1.35em]'} aria-hidden />
        ))}
      <span className="whitespace-pre">{text || (hasMark ? ' ' : '')}</span>
    </span>
  )
}

/** Splits a segment so only the first word sticks to its marks and the rest can wrap on narrow screens. */
function SegmentChunks({ segment, hasMarks, tall }: { segment: Segment; hasMarks: boolean; tall: boolean }) {
  const parts = segment.lyric.split(/(?<=\s)/)
  const [first = '', ...rest] = parts
  return (
    <>
      <Chunk
        chord={hasMarks ? segment.chord : ''}
        notes={hasMarks ? segment.notes : []}
        text={first}
        hasMarks={hasMarks}
        tall={tall}
      />
      {rest.map((word, i) => (
        <Chunk key={i} chord="" text={word} hasMarks={hasMarks} tall={tall} />
      ))}
    </>
  )
}

export function SongSheet({ lyrics, steps = 0, accidental, view = 'chords', fontSize = 18, className }: Props) {
  const mode = view === 'notes' ? 'notes' : 'chords'
  const showMarks = view !== 'lyrics'
  const lines = parseSong(lyrics, steps, accidental, mode)
  const tall = mode === 'notes'

  if (!lyrics.trim()) {
    return <p className="text-sm text-muted-foreground">Lyrics and chords will appear here.</p>
  }

  return (
    <div className={cn('text-foreground', className)} style={{ fontSize }}>
      {lines.map((line, i) => {
        if (line.type === 'skip') return null
        if (line.type === 'empty') return <div key={i} className="h-[0.9em]" aria-hidden />
        if (line.type === 'section')
          return (
            <p
              key={i}
              className="mt-[0.8em] mb-[0.3em] text-[0.7em] font-semibold tracking-wider text-highlight uppercase first:mt-0"
            >
              {line.label}
            </p>
          )
        if (line.type === 'comment')
          return (
            <p key={i} className="my-[0.2em] text-[0.8em] text-muted-foreground italic">
              {line.text}
            </p>
          )

        if (line.marksOnly && !showMarks) return null
        const hasMarks = showMarks && line.segments.some((s) => s.chord || s.notes.length)

        return (
          <div key={i} className={cn('flex flex-wrap items-end', tall ? 'leading-[1.6]' : 'leading-[1.5]')}>
            {line.segments.map((segment, j) => (
              <Fragment key={j}>
                {line.marksOnly ? (
                  <Chunk chord={segment.chord} notes={segment.notes} text="" hasMarks tall={tall} />
                ) : (
                  <SegmentChunks segment={segment} hasMarks={hasMarks} tall={tall} />
                )}
              </Fragment>
            ))}
          </div>
        )
      })}
    </div>
  )
}
