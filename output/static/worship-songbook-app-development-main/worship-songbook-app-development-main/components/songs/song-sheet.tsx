import { Fragment } from 'react'
import { parseSong, type Accidental, type Segment } from '@/lib/music'
import { cn } from '@/lib/utils'

type Props = {
  lyrics: string
  steps?: number
  accidental: Accidental
  showChords?: boolean
  fontSize?: number
  className?: string
}

function Chunk({ chord, text, hasChords }: { chord: string; text: string; hasChords: boolean }) {
  return (
    <span className="inline-flex flex-col align-bottom">
      {hasChords && (
        <span className="h-[1.35em] pr-[0.35em] text-[0.85em] font-semibold leading-[1.35em] whitespace-pre text-chord">
          {chord}
        </span>
      )}
      <span className="whitespace-pre">{text || (chord ? ' ' : '')}</span>
    </span>
  )
}

/** Splits a segment so only the first word sticks to its chord and the rest can wrap on narrow screens. */
function SegmentChunks({ segment, hasChords }: { segment: Segment; hasChords: boolean }) {
  const parts = segment.lyric.split(/(?<=\s)/)
  const [first = '', ...rest] = parts
  return (
    <>
      <Chunk chord={hasChords ? segment.chord : ''} text={first} hasChords={hasChords} />
      {rest.map((word, i) => (
        <Chunk key={i} chord="" text={word} hasChords={hasChords} />
      ))}
    </>
  )
}

export function SongSheet({ lyrics, steps = 0, accidental, showChords = true, fontSize = 18, className }: Props) {
  const lines = parseSong(lyrics, steps, accidental)

  if (!lyrics.trim()) {
    return <p className="text-sm text-muted-foreground">Lyrics and chords will appear here.</p>
  }

  return (
    <div className={cn('text-foreground', className)} style={{ fontSize }}>
      {lines.map((line, i) => {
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

        if (line.chordsOnly && !showChords) return null
        const hasChords = showChords && line.segments.some((s) => s.chord)

        return (
          <div key={i} className="flex flex-wrap items-end leading-[1.5]">
            {line.segments.map((segment, j) => (
              <Fragment key={j}>
                {line.chordsOnly ? (
                  <Chunk chord={segment.chord} text="" hasChords />
                ) : (
                  <SegmentChunks segment={segment} hasChords={hasChords} />
                )}
              </Fragment>
            ))}
          </div>
        )
      })}
    </div>
  )
}
