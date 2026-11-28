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

/* ---------- Melody notes ---------- */

export type OctaveId = 'low' | 'mid' | 'high'
export const OCTAVES: { id: OctaveId; number: number; label: string }[] = [
  { id: 'low', number: 3, label: 'Low' },
  { id: 'mid', number: 4, label: 'Mid' },
  { id: 'high', number: 5, label: 'High' },
]

export type MelodyNote = { name: string; octave: number }

const NOTE_PART = '[A-G](?:#|b)?[0-8]'
/** Matches a melody token such as {C4 E4 G5}. */
export const NOTE_TOKEN_RE = new RegExp(`\\{(${NOTE_PART}(?:\\s+${NOTE_PART})*)\\}`, 'g')
const CHORD_TOKEN_RE = /\[[^\]]*\]/g

export function parseNoteList(body: string): MelodyNote[] {
  return body
    .trim()
    .split(/\s+/)
    .map((t) => t.match(/^([A-G](?:#|b)?)([0-8])$/))
    .filter((m): m is RegExpMatchArray => !!m)
    .map((m) => ({ name: m[1], octave: Number(m[2]) }))
}

export function formatNoteList(notes: MelodyNote[]) {
  return notes.map((n) => `${n.name}${n.octave}`).join(' ')
}

export function transposeMelodyNote(note: MelodyNote, steps: number, accidental: Accidental): MelodyNote {
  const idx = noteIndex(note.name)
  if (idx < 0) return note
  const absolute = note.octave * 12 + idx + steps
  return { name: noteNames(accidental)[((absolute % 12) + 12) % 12], octave: Math.floor(absolute / 12) }
}

export function octaveOf(octave: number): OctaveId {
  return octave <= 3 ? 'low' : octave >= 5 ? 'high' : 'mid'
}

/**
 * Position of a note on the low→high spectrum (0 = C3, 1 = B5).
 * Hue runs from deep violet (bassy) through teal and green to warm amber (bright).
 */
export function noteSpectrum(note: MelodyNote) {
  const idx = Math.max(0, noteIndex(note.name))
  const t = Math.min(1, Math.max(0, (note.octave * 12 + idx - 36) / 35))
  return { t, hue: Math.round(290 - t * 230) }
}

export function noteColor(note: MelodyNote) {
  const { t, hue } = noteSpectrum(note)
  return `oklch(calc(var(--note-l) + ${t.toFixed(3)} * var(--note-l-range)) var(--note-c) ${hue})`
}

export function noteFrequency(note: MelodyNote) {
  const midi = (note.octave + 1) * 12 + Math.max(0, noteIndex(note.name))
  return 440 * Math.pow(2, (midi - 69) / 12)
}

export function countNotes(text: string) {
  let n = 0
  for (const m of text.matchAll(NOTE_TOKEN_RE)) n += parseNoteList(m[1]).length
  return n
}

/* ---------- Song parsing ---------- */

export type SheetMode = 'chords' | 'notes'

export type Segment = { chord: string; notes: MelodyNote[]; lyric: string }
export type ParsedLine =
  | { type: 'section'; label: string }
  | { type: 'empty' }
  | { type: 'skip' }
  | { type: 'comment'; text: string }
  | { type: 'line'; segments: Segment[]; marksOnly: boolean }

const SECTION_RE =
  /^\s*(?:\{(?:c|comment|soc|sov|soh)?:?\s*)?((?:intro|verse|pre-?chorus|chorus|bridge|tag|outro|interlude|instrumental|ending|refrain|vamp|turnaround)(?:\s*\d+)?(?:\s*[x×]\s*\d+)?)\s*:?\s*\}?\s*$/i

export function parseSong(text: string, steps: number, accidental: Accidental, mode: SheetMode = 'chords'): ParsedLine[] {
  return text.split('\n').map((raw): ParsedLine => {
    const original = raw.replace(/\r$/, '')
    if (!original.trim()) return { type: 'empty' }

    const line = mode === 'chords' ? original.replace(NOTE_TOKEN_RE, '') : original.replace(CHORD_TOKEN_RE, '')
    if (!line.trim()) return { type: 'skip' }

    const section = line.match(SECTION_RE)
    if (section) return { type: 'section', label: section[1] }

    if (line.trim().startsWith('#')) return { type: 'comment', text: line.trim().replace(/^#\s*/, '') }

    const re = mode === 'chords' ? /\[([^\]]+)\]/g : new RegExp(NOTE_TOKEN_RE.source, 'g')
    const matches = [...line.matchAll(re)]
    if (!matches.length) return { type: 'line', segments: [{ chord: '', notes: [], lyric: line }], marksOnly: false }

    const segments: Segment[] = []
    const first = matches[0].index ?? 0
    if (first > 0) segments.push({ chord: '', notes: [], lyric: line.slice(0, first) })

    matches.forEach((m, i) => {
      const start = (m.index ?? 0) + m[0].length
      const end = matches[i + 1]?.index ?? line.length
      segments.push({
        chord: mode === 'chords' ? transposeChord(m[1].trim(), steps, accidental) : '',
        notes: mode === 'notes' ? parseNoteList(m[1]).map((n) => transposeMelodyNote(n, steps, accidental)) : [],
        lyric: line.slice(start, end),
      })
    })

    const marksOnly = segments.every((s) => !s.lyric.trim())
    return { type: 'line', segments, marksOnly }
  })
}

/* ---------- Word map for the notes composer ---------- */

export type WordRef = {
  index: number
  start: number
  end: number
  text: string
  gapBefore: string
  noteToken: { start: number; end: number } | null
  notes: MelodyNote[]
}

export type ComposerLine =
  | { type: 'section'; label: string }
  | { type: 'comment'; text: string }
  | { type: 'empty' }
  | { type: 'words'; words: WordRef[] }

/** Splits raw song text into clickable words, tracking the melody token attached to each one. */
export function buildWordMap(text: string): { lines: ComposerLine[]; words: WordRef[] } {
  const words: WordRef[] = []
  const lines: ComposerLine[] = []
  let offset = 0
  for (const raw of text.split('\n')) {
    const lineStart = offset
    offset += raw.length + 1
    const visible = raw.replace(CHORD_TOKEN_RE, '').replace(NOTE_TOKEN_RE, '')
    if (!visible.trim()) {
      if (!raw.trim()) lines.push({ type: 'empty' })
      continue
    }
    const section = visible.match(SECTION_RE)
    if (section) {
      lines.push({ type: 'section', label: section[1] })
      continue
    }
    if (visible.trim().startsWith('#')) {
      lines.push({ type: 'comment', text: visible.trim().replace(/^#\s*/, '') })
      continue
    }

    const lineWords: WordRef[] = []
    let pendingNote: { start: number; end: number; notes: MelodyNote[] } | null = null
    let gap = ''
    const tokenRe = /\[[^\]]*\]|\{[^}]*\}|[^\s[{]+|\s+|[[{]/g
    for (const m of raw.matchAll(tokenRe)) {
      const tok = m[0]
      const at = m.index ?? 0
      if (/^\s+$/.test(tok)) {
        gap += tok
        pendingNote = null
        continue
      }
      if (tok.startsWith('[') && tok.endsWith(']')) continue
      if (tok.startsWith('{') && tok.endsWith('}')) {
        const nm = tok.match(new RegExp(`^${NOTE_TOKEN_RE.source}$`))
        if (nm) {
          pendingNote = { start: lineStart + at, end: lineStart + at + tok.length, notes: parseNoteList(nm[1]) }
          continue
        }
      }
      const word: WordRef = {
        index: words.length,
        start: lineStart + at,
        end: lineStart + at + tok.length,
        text: tok,
        gapBefore: gap,
        noteToken: pendingNote ? { start: pendingNote.start, end: pendingNote.end } : null,
        notes: pendingNote?.notes ?? [],
      }
      words.push(word)
      lineWords.push(word)
      pendingNote = null
      gap = ''
    }
    if (lineWords.length) lines.push({ type: 'words', words: lineWords })
  }
  return { lines, words }
}

/** Replaces (or inserts/removes) the melody token attached to a word. */
export function setWordNotes(text: string, word: WordRef, notes: MelodyNote[]) {
  const token = notes.length ? `{${formatNoteList(notes)}}` : ''
  if (word.noteToken) return text.slice(0, word.noteToken.start) + token + text.slice(word.noteToken.end)
  return text.slice(0, word.start) + token + text.slice(word.start)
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
