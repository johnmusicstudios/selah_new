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

/** One fixed color per octave: low = blue, mid = green, high = orange. */
export const OCTAVE_COLOR: Record<OctaveId, string> = {
  low: 'var(--note-low)',
  mid: 'var(--note-mid)',
  high: 'var(--note-high)',
}

export function noteColor(note: MelodyNote) {
  return OCTAVE_COLOR[octaveOf(note.octave)]
}

/** Distinct melody notes already used in the text, most used first. */
export function usedNotes(text: string, limit = 12): MelodyNote[] {
  const counts = new Map<string, { note: MelodyNote; count: number; first: number }>()
  let order = 0
  for (const m of text.matchAll(NOTE_TOKEN_RE)) {
    for (const note of parseNoteList(m[1])) {
      const key = `${note.name}${note.octave}`
      const entry = counts.get(key)
      if (entry) entry.count++
      else counts.set(key, { note, count: 1, first: order++ })
    }
  }
  return [...counts.values()]
    .sort((a, b) => b.count - a.count || a.first - b.first)
    .slice(0, limit)
    .map((e) => e.note)
}

/* ---------- Editing text while hiding inline tokens ---------- */

type HiddenMark = { at: number; token: string }

export const NOTES_ONLY_RE = NOTE_TOKEN_RE
export const CHORDS_AND_NOTES_RE = new RegExp(`\\[[^\\]]*\\]|${NOTE_TOKEN_RE.source}`, 'g')

function splitMarks(text: string, pattern: RegExp) {
  const marks: HiddenMark[] = []
  let plain = ''
  let last = 0
  for (const m of text.matchAll(new RegExp(pattern.source, 'g'))) {
    const at = m.index ?? 0
    plain += text.slice(last, at)
    marks.push({ at: plain.length, token: m[0] })
    last = at + m[0].length
  }
  plain += text.slice(last)
  return { plain, marks }
}

function joinMarks(plain: string, marks: HiddenMark[]) {
  let out = ''
  let last = 0
  for (const mark of marks) {
    const at = Math.min(Math.max(mark.at, last), plain.length)
    out += plain.slice(last, at) + mark.token
    last = at
  }
  return out + plain.slice(last)
}

/** The text with the given tokens (e.g. melody notes) removed, for editing in a plain textarea. */
export function hideMarks(text: string, pattern: RegExp) {
  return splitMarks(text, pattern).plain
}

/**
 * Applies an edit made to the hidden-token view back onto the full text.
 * Tokens outside the edited range stay attached to their words; tokens inside a deleted range are dropped.
 */
export function applyHiddenEdit(text: string, pattern: RegExp, nextPlain: string) {
  const { plain, marks } = splitMarks(text, pattern)
  if (plain === nextPlain) return text

  let prefix = 0
  const maxPrefix = Math.min(plain.length, nextPlain.length)
  while (prefix < maxPrefix && plain[prefix] === nextPlain[prefix]) prefix++
  let suffix = 0
  while (
    suffix < plain.length - prefix &&
    suffix < nextPlain.length - prefix &&
    plain[plain.length - 1 - suffix] === nextPlain[nextPlain.length - 1 - suffix]
  )
    suffix++

  const oldEnd = plain.length - suffix
  const removed = plain.slice(prefix, oldEnd)
  const inserted = nextPlain.slice(prefix, nextPlain.length - suffix)
  const delta = nextPlain.length - plain.length
  const wordDeleted = !inserted && /\S/.test(removed)
  const newWordTyped = !removed && /\s$/.test(inserted)

  const kept: HiddenMark[] = []
  for (const mark of marks) {
    if (mark.at < prefix) kept.push(mark)
    else if (mark.at === prefix && prefix < oldEnd) {
      if (!wordDeleted) kept.push(mark)
    } else if (mark.at === prefix && newWordTyped) kept.push({ ...mark, at: mark.at + delta })
    else if (mark.at === prefix) kept.push(mark)
    else if (mark.at >= oldEnd) kept.push({ ...mark, at: mark.at + delta })
  }
  return joinMarks(nextPlain, kept)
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
