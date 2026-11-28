import { noteColor, octaveOf, type MelodyNote } from '@/lib/music'
import { cn } from '@/lib/utils'

const OCTAVE_WORD = { low: 'low', mid: 'middle', high: 'high' } as const

/** A melody note: blue (low), green (mid) or orange (high), with a dot below (low) or above (high) like jianpu notation. */
export function NoteMark({ note, className }: { note: MelodyNote; className?: string }) {
  const octave = octaveOf(note.octave)
  return (
    <span
      className={cn('relative inline-flex flex-col items-center font-bold leading-none', className)}
      style={{ color: noteColor(note) }}
      title={`${note.name} ${OCTAVE_WORD[octave]}`}
    >
      <span className="sr-only">{`${note.name} ${OCTAVE_WORD[octave]}`}</span>
      <span aria-hidden className="flex h-[0.35em] items-center">
        {octave === 'high' && <span className="size-[0.26em] rounded-full bg-current" />}
      </span>
      <span aria-hidden>{note.name.replace('#', '♯').replace('b', '♭')}</span>
      <span aria-hidden className="flex h-[0.35em] items-center">
        {octave === 'low' && <span className="size-[0.26em] rounded-full bg-current" />}
      </span>
    </span>
  )
}
