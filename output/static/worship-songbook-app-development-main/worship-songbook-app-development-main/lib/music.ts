export type Accidental = 'sharp' | 'flat'

export const SHARP_NOTES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']
export const FLAT_NOTES = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B']

export const CHORD_EXTENSIONS: { label: string; suffix: string }[] = [
  { label: 'Major', suffix: '' },
  { label: 'Minor', suffix: 'm' },
  { label: '7', suffix: '7' },
  { label: 'maj7', suffix: 'maj7' },
  { label: 'm7', suffix: 'm7' },
  { label: 'sus2', suffix: 'sus2' },
  { label: 'sus4', suffix: 'sus4' },
  { label: 'dim', suffix: 'dim' },
  { label: 'aug', suffix: 'aug' },
  { label: 'add9', suffix: 'add9' },
  { label: '6', suffix: '6' },
  { label: 'm6', suffix: 'm6' },
  { label: '9', suffix: '9' },
  { label: 'm9', suffix: 'm9' },
  { label: '7sus4', suffix: '7sus4' },
  { label: 'm7b5', suffix: 'm7b5' },
]

const FLAT_TO_SHARP: Record<string, string> = { Db: 'C#', Eb: 'D#', Gb: 'F#', Ab: 'G#', Bb: 'A#', Cb: 'B', Fb: 'E' }
const SHARP_EXTRAS: Record<string, string> = { 'E#': 'F', 'B#': 'C' }

export function noteNames(accidental: Accidental) {
  return accidental === 'flat' ? FLAT_NOTES : SHARP_NOTES
}

export function noteIndex(note: string) {
  const normalized = FLAT_TO_SHARP[note] ?? SHARP_EXTRAS[note] ?? note
  return SHARP_NOTES.indexOf(normalized)
}

export function transposeNote(note: string, steps: number, accidental: Accidental) {
  const idx = noteIndex(note)
  if (idx < 0) return note
  return noteNames(accidental)[(((idx + steps) % 12) + 12) % 12]
}

const CHORD_RE = /^([A-G](?:#|b)?)([^/\s]*)(?:\/([A-G](?:#|b)?))?$/

const STRICT_CHORD_RE =
  /^[A-G](?:#|b)?(?:maj|min|m|M|dim|aug|sus|add|no|alt|\+|-|°|ø|#|b|\d|\(|\)|,)*(?:\/[A-G](?:#|b)?)?$/

export function isChord(token: string) {
  return STRICT_CHORD_RE.test(token)
}

export function transposeChord(chord: string, steps: number, accidental: Accidental) {
  const m = chord.match(CHORD_RE)
  if (!m) return chord
  const [, root, quality, bass] = m
  return transposeNote(root, steps, accidental) + quality + (bass ? '/' + transposeNote(bass, steps, accidental) : '')
}

export function transposeKey(key: string, steps: number, accidental: Accidental) {
  const m = key.match(/^([A-G](?:#|b)?)(m?)$/)
  if (!m) return key
  return transposeNote(m[1], steps, accidental) + m[2]
}

export function normalizeSteps(steps: number) {
  const s = ((steps % 12) + 12) % 12
  return s > 6 ? s - 12 : s
}

export type Segment = { chord: string; lyric: string }
export type ParsedLine =
  | { type: 'section'; label: string }
  | { type: 'empty' }
  | { type: 'comment'; text: string }
  | { type: 'line'; segments: Segment[]; chordsOnly: boolean }

const SECTION_RE =
  /^\s*(?:\{(?:c|comment|soc|sov|soh)?:?\s*)?((?:intro|verse|pre-?chorus|chorus|bridge|tag|outro|interlude|instrumental|ending|refrain|vamp|turnaround)(?:\s*\d+)?(?:\s*[x×]\s*\d+)?)\s*:?\s*\}?\s*$/i

export function parseSong(text: string, steps: number, accidental: Accidental): ParsedLine[] {
  return text.split('\n').map((raw): ParsedLine => {
    const line = raw.replace(/\r$/, '')
    if (!line.trim()) return { type: 'empty' }

    const section = line.match(SECTION_RE)
    if (section) return { type: 'section', label: section[1] }

    if (line.trim().startsWith('#')) return { type: 'comment', text: line.trim().replace(/^#\s*/, '') }

    const re = /\[([^\]]+)\]/g
    const matches = [...line.matchAll(re)]
    if (!matches.length) return { type: 'line', segments: [{ chord: '', lyric: line }], chordsOnly: false }

    const segments: Segment[] = []
    const first = matches[0].index ?? 0
    if (first > 0) segments.push({ chord: '', lyric: line.slice(0, first) })

    matches.forEach((m, i) => {
      const start = (m.index ?? 0) + m[0].length
      const end = matches[i + 1]?.index ?? line.length
      segments.push({
        chord: transposeChord(m[1].trim(), steps, accidental),
        lyric: line.slice(start, end),
      })
    })

    const chordsOnly = segments.every((s) => !s.lyric.trim())
    return { type: 'line', segments, chordsOnly }
  })
}

function isChordLine(line: string) {
  const tokens = line.trim().split(/\s+/).filter(Boolean)
  if (!tokens.length) return false
  return tokens.every((t) => isChord(t) || /^[|/\-x\d().]+$/i.test(t)) && tokens.some(isChord)
}

/** Converts pasted "chords above lyrics" text into inline [Chord] format. */
export function convertChordsOverLyrics(text: string) {
  const lines = text.split('\n')
  const out: string[] = []
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]
    if (!isChordLine(line)) {
      out.push(line)
      continue
    }
    const chords: { pos: number; chord: string }[] = []
    for (const m of line.matchAll(/\S+/g)) {
      if (isChord(m[0])) chords.push({ pos: m.index ?? 0, chord: m[0] })
    }
    const next = lines[i + 1]
    if (next !== undefined && next.trim() && !isChordLine(next)) {
      let lyric = next
      const maxPos = Math.max(...chords.map((c) => c.pos))
      if (lyric.length < maxPos) lyric = lyric.padEnd(maxPos, ' ')
      for (const c of [...chords].reverse()) {
        lyric = lyric.slice(0, c.pos) + `[${c.chord}]` + lyric.slice(c.pos)
      }
      out.push(lyric.replace(/\s+$/, ''))
      i++
    } else {
      out.push(chords.map((c) => `[${c.chord}]`).join(' '))
    }
  }
  return out.join('\n')
}

export function countChords(text: string) {
  return (text.match(/\[[^\]]+\]/g) ?? []).length
}
