import { ChevronDown } from 'lucide-react'
import { noteIndex, noteNames, type Accidental } from '@/lib/music'
import { cn } from '@/lib/utils'

type Props = {
  id?: string
  value: string
  accidental: Accidental
  onChange: (key: string) => void
  includeMinor?: boolean
  className?: string
  'aria-label'?: string
}

/** Normalizes a key like "Bb" or "A#m" into the spelling used by the chosen accidental. */
export function spellKey(key: string, accidental: Accidental) {
  const m = key.match(/^([A-G](?:#|b)?)(m?)$/)
  if (!m) return key
  const idx = noteIndex(m[1])
  return idx < 0 ? key : noteNames(accidental)[idx] + m[2]
}

export function KeySelect({ id, value, accidental, onChange, includeMinor = true, className, ...rest }: Props) {
  const names = noteNames(accidental)
  const spelled = spellKey(value, accidental)
  return (
    <div className={cn('relative', className)}>
      <select
        id={id}
        value={spelled}
        onChange={(e) => onChange(e.target.value)}
        aria-label={rest['aria-label']}
        className="h-11 w-full appearance-none rounded-lg border border-input bg-background pr-8 pl-3 text-sm text-foreground outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        <optgroup label="Major">
          {names.map((n) => (
            <option key={n} value={n}>
              {n}
            </option>
          ))}
        </optgroup>
        {includeMinor && (
          <optgroup label="Minor">
            {names.map((n) => (
              <option key={n + 'm'} value={n + 'm'}>
                {n}m
              </option>
            ))}
          </optgroup>
        )}
      </select>
      <ChevronDown className="pointer-events-none absolute top-1/2 right-2.5 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
    </div>
  )
}
