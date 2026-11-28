'use client'

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useTransition } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ArrowLeft, Check, CloudOff, Loader2, Trash2, Wand2 } from 'lucide-react'
import { toast } from 'sonner'
import { deleteSong, saveSong, type SongInput } from '@/app/actions/songs'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { Button, buttonVariants } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import {
  NOTES_ONLY_RE,
  applyHiddenEdit,
  convertChordsOverLyrics,
  countNotes,
  hideMarks,
  type Accidental,
  type SheetMode,
} from '@/lib/music'
import { cn } from '@/lib/utils'
import { ChordDock } from './chord-dock'
import { KeySelect, spellKey } from './key-select'
import { NotesComposer } from './notes-composer'
import { SongSheet } from './song-sheet'

type Props = { song?: SongInput & { id: string }; initialMode?: SheetMode }

type SaveStatus = 'idle' | 'saving' | 'saved' | 'error'

const EMPTY: SongInput = { title: '', artist: '', key: 'C', timeSignature: '4/4', accidental: 'sharp', lyrics: '', notes: '' }
const TIME_SIGNATURES = ['4/4', '3/4', '6/8', '2/4', '12/8', '2/2', '5/4', '7/8']
const AUTOSAVE_DELAY = 700

function hasContent(form: SongInput) {
  return !!(form.title.trim() || form.artist.trim() || form.lyrics.trim() || form.notes.trim())
}

export function SongEditor({ song, initialMode = 'chords' }: Props) {
  const router = useRouter()
  const initial = song ?? EMPTY
  const [form, setForm] = useState<SongInput>(initial)
  const [songId, setSongId] = useState<string | undefined>(song?.id)
  const [mode, setMode] = useState<SheetMode>(initialMode)
  const [mobileTab, setMobileTab] = useState<'write' | 'preview'>('write')
  const [status, setStatus] = useState<SaveStatus>(song ? 'saved' : 'idle')
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [deleting, startDelete] = useTransition()
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const selection = useRef({ start: initial.lyrics.length, end: initial.lyrics.length })
  const pendingCaret = useRef<number | null>(null)

  const latest = useRef(form)
  const idRef = useRef(song?.id)
  const savedSnapshot = useRef(JSON.stringify(initial))
  const inFlight = useRef<Promise<void> | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const deleted = useRef(false)
  latest.current = form

  const dirty = JSON.stringify(form) !== savedSnapshot.current
  const noteCount = useMemo(() => countNotes(form.lyrics), [form.lyrics])
  // Melody notes are hidden in the Chords textarea so they never get in the way of typing chords.
  const chordText = useMemo(() => hideMarks(form.lyrics, NOTES_ONLY_RE), [form.lyrics])

  function setChordText(next: string) {
    setForm((f) => ({ ...f, lyrics: applyHiddenEdit(f.lyrics, NOTES_ONLY_RE, next) }))
  }

  const flush = useCallback(async (): Promise<void> => {
    if (timer.current) {
      clearTimeout(timer.current)
      timer.current = null
    }
    if (inFlight.current) await inFlight.current
    const snapshot = latest.current
    const serialized = JSON.stringify(snapshot)
    if (deleted.current || serialized === savedSnapshot.current || (!idRef.current && !hasContent(snapshot))) return

    setStatus('saving')
    const run = (async () => {
      try {
        const { id } = await saveSong({ ...snapshot, id: idRef.current })
        savedSnapshot.current = serialized
        if (!idRef.current) {
          idRef.current = id
          setSongId(id)
          window.history.replaceState(null, '', `/songs/${id}/edit`)
        }
        setStatus(JSON.stringify(latest.current) === serialized ? 'saved' : 'saving')
      } catch (err) {
        console.error('Autosave failed:', err)
        setStatus('error')
      }
    })()
    inFlight.current = run
    await run
    inFlight.current = null
    if (!deleted.current && JSON.stringify(latest.current) !== savedSnapshot.current) {
      timer.current = setTimeout(() => void flush(), AUTOSAVE_DELAY)
    }
  }, [])

  useEffect(() => {
    if (!dirty) return
    if (timer.current) clearTimeout(timer.current)
    timer.current = setTimeout(() => void flush(), AUTOSAVE_DELAY)
  }, [form, dirty, flush])

  useEffect(() => () => void flush(), [flush])

  useEffect(() => {
    if (status !== 'error') return
    const retry = setTimeout(() => void flush(), 4000)
    return () => clearTimeout(retry)
  }, [status, flush])

  function update<K extends keyof SongInput>(key: K, value: SongInput[K]) {
    setForm((f) => ({ ...f, [key]: value }))
  }

  const recentChords = useMemo(() => {
    const seen = new Set<string>()
    for (const m of form.lyrics.matchAll(/\[([^\]]+)\]/g)) seen.add(m[1].trim())
    return [...seen].slice(0, 16)
  }, [form.lyrics])

  useLayoutEffect(() => {
    if (pendingCaret.current === null || !textareaRef.current) return
    const pos = pendingCaret.current
    textareaRef.current.setSelectionRange(pos, pos)
    selection.current = { start: pos, end: pos }
    pendingCaret.current = null
  }, [form.lyrics])

  useEffect(() => {
    if (!dirty) return
    const handler = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener('beforeunload', handler)
    return () => window.removeEventListener('beforeunload', handler)
  }, [dirty])

  function trackSelection() {
    const el = textareaRef.current
    if (el) selection.current = { start: el.selectionStart, end: el.selectionEnd }
  }

  function insertChord(chord: string) {
    const { start, end } = selection.current
    const token = `[${chord}]`
    const text = chordText
    pendingCaret.current = start + token.length
    setChordText(text.slice(0, start) + token + text.slice(end))
    toast.success(`Inserted ${chord}`, { duration: 900, id: 'chord-insert' })
  }

  function deleteChordBeforeCursor() {
    const { start } = selection.current
    const before = chordText.slice(0, start)
    const m = before.match(/\[[^\]]*\]\s*$/)
    if (!m) {
      toast('No chord right before the cursor', { id: 'chord-insert' })
      return
    }
    const from = start - m[0].length
    pendingCaret.current = from
    setChordText(chordText.slice(0, from) + chordText.slice(start))
  }

  function convertPasted() {
    const converted = convertChordsOverLyrics(form.lyrics)
    if (converted === form.lyrics) {
      toast('No chord lines found to convert')
      return
    }
    update('lyrics', converted)
    toast.success('Converted chords above lyrics into inline chords')
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
        e.preventDefault()
        void flush()
      }
    }
    const onHide = () => document.visibilityState === 'hidden' && void flush()
    window.addEventListener('keydown', onKey)
    document.addEventListener('visibilitychange', onHide)
    return () => {
      window.removeEventListener('keydown', onKey)
      document.removeEventListener('visibilitychange', onHide)
    }
  }, [flush])

  async function leave(href: string) {
    await flush()
    router.push(href)
    router.refresh()
  }

  function handleDelete() {
    const id = idRef.current
    if (!id) return
    deleted.current = true
    if (timer.current) clearTimeout(timer.current)
    startDelete(async () => {
      try {
        await inFlight.current
        await deleteSong(id)
        toast.success('Song deleted')
        router.push('/')
        router.refresh()
      } catch {
        deleted.current = false
        toast.error('Could not delete the song')
      }
    })
  }

  function setAccidental(accidental: Accidental) {
    setForm((f) => ({ ...f, accidental, key: spellKey(f.key, accidental) }))
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2">
          <Link
            href={songId ? `/songs/${songId}` : '/'}
            onClick={(e) => {
              e.preventDefault()
              void leave(songId ? `/songs/${songId}` : '/')
            }}
            className={buttonVariants({ variant: 'ghost', size: 'icon' })}
            aria-label="Back"
          >
            <ArrowLeft aria-hidden />
          </Link>
          <h1 className="truncate text-xl font-semibold tracking-tight text-foreground">
            {songId ? 'Edit song' : 'New song'}
          </h1>
          <SaveIndicator status={status} dirty={dirty} />
        </div>
        {songId && (
          <Button
            variant="outline"
            size="lg"
            onClick={() => setConfirmDelete(true)}
            disabled={deleting}
            className="px-3 text-destructive hover:text-destructive"
          >
            <Trash2 aria-hidden /> <span className="hidden sm:inline">Delete</span>
            <span className="sr-only sm:hidden">Delete song</span>
          </Button>
        )}
      </div>

      <div className="grid grid-cols-2 gap-1 rounded-xl border bg-card p-1" role="radiogroup" aria-label="Editing mode">
        {(
          [
            ['chords', 'Chords', 'Lyrics & chord symbols'],
            ['notes', 'Notes', noteCount ? `${noteCount} melody notes` : 'Melody notes per word'],
          ] as const
        ).map(([value, label, hint]) => (
          <button
            key={value}
            type="button"
            role="radio"
            aria-checked={mode === value}
            onClick={() => setMode(value)}
            className={cn(
              'flex flex-col items-center rounded-lg py-2 text-muted-foreground transition-colors',
              mode === value && 'bg-primary text-primary-foreground shadow-sm',
            )}
          >
            <span className="text-sm font-semibold">{label}</span>
            <span className={cn('text-[11px]', mode === value ? 'text-primary-foreground/80' : 'text-muted-foreground')}>
              {hint}
            </span>
          </button>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-1 rounded-lg bg-muted p-1 md:hidden" role="tablist" aria-label="Editor view">
        {(['write', 'preview'] as const).map((tab) => (
          <button
            key={tab}
            type="button"
            role="tab"
            aria-selected={mobileTab === tab}
            onClick={() => setMobileTab(tab)}
            className={cn(
              'rounded-md py-1.5 text-sm font-medium text-muted-foreground capitalize',
              mobileTab === tab && 'bg-card text-foreground shadow-sm',
            )}
          >
            {tab}
          </button>
        ))}
      </div>

      <div className="grid gap-5 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] md:items-start">
        <div className={cn('flex flex-col gap-4', mobileTab !== 'write' && 'hidden md:flex')}>
          <section className="grid grid-cols-2 gap-3 rounded-xl border bg-card p-4" aria-label="Song details">
            <div className="col-span-2 flex flex-col gap-1.5">
              <Label htmlFor="song-title">Title</Label>
              <Input
                id="song-title"
                value={form.title}
                onChange={(e) => update('title', e.target.value)}
                placeholder="e.g. Amazing Grace"
                className="h-11"
                maxLength={200}
              />
            </div>
            <div className="col-span-2 flex flex-col gap-1.5">
              <Label htmlFor="song-artist">Artist / author</Label>
              <Input
                id="song-artist"
                value={form.artist}
                onChange={(e) => update('artist', e.target.value)}
                placeholder="Optional"
                className="h-11"
                maxLength={200}
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="song-key">Original key</Label>
              <KeySelect id="song-key" value={form.key} accidental={form.accidental} onChange={(k) => update('key', k)} />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="song-time">Time signature</Label>
              <Input
                id="song-time"
                list="time-signatures"
                value={form.timeSignature}
                onChange={(e) => update('timeSignature', e.target.value.replace(/[^\d/]/g, '').slice(0, 5))}
                placeholder="4/4"
                inputMode="numeric"
                aria-invalid={!!form.timeSignature && !/^\d{1,2}\/(1|2|4|8|16|32)$/.test(form.timeSignature)}
                className="h-11"
              />
              <datalist id="time-signatures">
                {TIME_SIGNATURES.map((t) => (
                  <option key={t} value={t} />
                ))}
              </datalist>
            </div>
            <div className="col-span-2 flex flex-col gap-1.5">
              <span className="text-sm font-medium text-foreground" id="accidental-label">
                Accidentals
              </span>
              <div className="grid grid-cols-2 gap-1 rounded-lg bg-muted p-1" role="radiogroup" aria-labelledby="accidental-label">
                {(
                  [
                    ['sharp', '♯ Sharps'],
                    ['flat', '♭ Flats'],
                  ] as const
                ).map(([value, label]) => (
                  <button
                    key={value}
                    type="button"
                    role="radio"
                    aria-checked={form.accidental === value}
                    onClick={() => setAccidental(value)}
                    className={cn(
                      'rounded-md py-1.5 text-sm text-muted-foreground',
                      form.accidental === value && 'bg-card font-medium text-foreground shadow-sm',
                    )}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          </section>

          {mode === 'notes' ? (
            <NotesComposer lyrics={form.lyrics} accidental={form.accidental} onChange={(l) => update('lyrics', l)} />
          ) : (
          <>
          <div className="sticky top-[calc(env(safe-area-inset-top)+3.75rem)] z-20">
            <ChordDock
              accidental={form.accidental}
              recentChords={recentChords}
              onInsert={insertChord}
              onDeleteChord={deleteChordBeforeCursor}
            />
          </div>

          <section className="flex flex-col gap-2 rounded-xl border bg-card p-4" aria-label="Lyrics">
            <div className="flex items-center justify-between gap-2">
              <Label htmlFor="song-lyrics">Lyrics & chords</Label>
              <Button type="button" variant="ghost" size="sm" onClick={convertPasted}>
                <Wand2 aria-hidden /> Convert pasted chords
              </Button>
            </div>
            <Textarea
              id="song-lyrics"
              ref={textareaRef}
              value={chordText}
              onChange={(e) => {
                setChordText(e.target.value)
                selection.current = { start: e.target.selectionStart, end: e.target.selectionEnd }
              }}
              onSelect={trackSelection}
              onKeyUp={trackSelection}
              onClick={trackSelection}
              spellCheck={false}
              placeholder={'Verse 1\n[G]Amazing [G7]grace, how [C]sweet the [G]sound\n\nChorus\n…'}
              className="min-h-80 font-mono text-[15px] leading-7 md:min-h-[28rem]"
            />
            <p className="text-xs leading-relaxed text-muted-foreground">
              Tap in the lyrics to place the cursor, then tap a chord above. Lines like{' '}
              <code className="rounded bg-muted px-1">Verse 1</code> or <code className="rounded bg-muted px-1">Chorus</code>{' '}
              become section headings. Start a line with <code className="rounded bg-muted px-1">#</code> for a performance
              note. Melody notes are hidden here so they don&apos;t get in the way; they stay on their words and are edited in
              Notes mode.
            </p>
          </section>
          </>
          )}

          <section className="flex flex-col gap-2 rounded-xl border bg-card p-4" aria-label="Notes">
            <Label htmlFor="song-notes">Notes for the band</Label>
            <Textarea
              id="song-notes"
              value={form.notes}
              onChange={(e) => update('notes', e.target.value)}
              placeholder="Arrangement, capo, flow, who leads…"
              className="min-h-24"
            />
          </section>
        </div>

        <section
          aria-label="Preview"
          className={cn(
            'rounded-xl border bg-card p-5 md:sticky md:top-20',
            mobileTab !== 'preview' && 'hidden md:block',
          )}
        >
          <div className="mb-4 flex items-baseline justify-between gap-2 border-b pb-3">
            <div className="min-w-0">
              <h2 className="truncate text-lg font-semibold text-foreground">{form.title || 'Untitled song'}</h2>
              {form.artist && <p className="truncate text-sm text-muted-foreground">{form.artist}</p>}
            </div>
            <span className="shrink-0 rounded-md bg-secondary px-2 py-0.5 text-sm font-semibold text-secondary-foreground">
              {form.key}
              {form.timeSignature && <span className="ml-1.5 font-medium opacity-75">{form.timeSignature}</span>}
            </span>
          </div>
          <div className="md:max-h-[calc(100svh-12rem)] md:overflow-y-auto">
            <SongSheet lyrics={form.lyrics} accidental={form.accidental} view={mode} fontSize={17} />
          </div>
        </section>
      </div>

      <ConfirmDialog
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        title={`Delete "${form.title || 'Untitled song'}"?`}
        description="This removes the song from your songbook and every collection. This can't be undone."
        confirmLabel="Delete song"
        onConfirm={handleDelete}
      />
    </div>
  )
}

function SaveIndicator({ status, dirty }: { status: SaveStatus; dirty: boolean }) {
  if (status === 'idle' && !dirty) return null
  const view =
    status === 'error'
      ? { icon: <CloudOff aria-hidden className="size-3.5" />, text: 'Offline, retrying', cls: 'text-destructive' }
      : status === 'saving' || dirty
        ? { icon: <Loader2 aria-hidden className="size-3.5 animate-spin" />, text: 'Saving', cls: 'text-muted-foreground' }
        : { icon: <Check aria-hidden className="size-3.5" />, text: 'Saved', cls: 'text-muted-foreground' }
  return (
    <span className={cn('flex shrink-0 items-center gap-1 text-xs', view.cls)} role="status" aria-live="polite">
      {view.icon}
      {view.text}
    </span>
  )
}
