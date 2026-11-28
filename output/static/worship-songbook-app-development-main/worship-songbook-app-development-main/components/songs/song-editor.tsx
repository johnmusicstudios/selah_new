'use client'

import { useEffect, useLayoutEffect, useMemo, useRef, useState, useTransition } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ArrowLeft, Save, Wand2 } from 'lucide-react'
import { toast } from 'sonner'
import { saveSong, type SongInput } from '@/app/actions/songs'
import { Button, buttonVariants } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { convertChordsOverLyrics, type Accidental } from '@/lib/music'
import { cn } from '@/lib/utils'
import { ChordDock } from './chord-dock'
import { KeySelect, spellKey } from './key-select'
import { SongSheet } from './song-sheet'

type Props = { song?: SongInput & { id: string } }

const EMPTY: SongInput = { title: '', artist: '', key: 'C', tempo: null, accidental: 'sharp', lyrics: '', notes: '' }

export function SongEditor({ song }: Props) {
  const router = useRouter()
  const initial = song ?? EMPTY
  const [form, setForm] = useState<SongInput>(initial)
  const [mobileTab, setMobileTab] = useState<'write' | 'preview'>('write')
  const [pending, startTransition] = useTransition()
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const selection = useRef({ start: initial.lyrics.length, end: initial.lyrics.length })
  const pendingCaret = useRef<number | null>(null)
  const savedSnapshot = useRef(JSON.stringify(initial))

  const dirty = JSON.stringify(form) !== savedSnapshot.current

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
    const text = form.lyrics
    pendingCaret.current = start + token.length
    update('lyrics', text.slice(0, start) + token + text.slice(end))
    toast.success(`Inserted ${chord}`, { duration: 900, id: 'chord-insert' })
  }

  function deleteChordBeforeCursor() {
    const { start } = selection.current
    const before = form.lyrics.slice(0, start)
    const m = before.match(/\[[^\]]*\]\s*$/)
    if (!m) {
      toast('No chord right before the cursor', { id: 'chord-insert' })
      return
    }
    const from = start - m[0].length
    pendingCaret.current = from
    update('lyrics', form.lyrics.slice(0, from) + form.lyrics.slice(start))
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

  function handleSave() {
    if (!form.title.trim()) {
      toast.error('Enter a song title first')
      document.getElementById('song-title')?.focus()
      return
    }
    startTransition(async () => {
      try {
        const { id } = await saveSong({ ...form, id: song?.id })
        savedSnapshot.current = JSON.stringify(form)
        toast.success('Song saved')
        router.push(`/songs/${id}`)
      } catch (err) {
        console.error('Save failed:', err)
        toast.error('Could not save the song. Check your connection and try again.')
      }
    })
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
        e.preventDefault()
        handleSave()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  function setAccidental(accidental: Accidental) {
    setForm((f) => ({ ...f, accidental, key: spellKey(f.key, accidental) }))
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2">
          <Link
            href={song ? `/songs/${song.id}` : '/'}
            className={buttonVariants({ variant: 'ghost', size: 'icon' })}
            aria-label="Back"
          >
            <ArrowLeft aria-hidden />
          </Link>
          <h1 className="truncate text-xl font-semibold tracking-tight text-foreground">
            {song ? 'Edit song' : 'New song'}
          </h1>
          {dirty && <span className="shrink-0 text-xs text-muted-foreground">Unsaved</span>}
        </div>
        <Button onClick={handleSave} disabled={pending} size="lg" className="px-4">
          <Save aria-hidden /> {pending ? 'Saving…' : 'Save'}
        </Button>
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
              <Label htmlFor="song-tempo">Tempo (BPM)</Label>
              <Input
                id="song-tempo"
                type="number"
                inputMode="numeric"
                min={20}
                max={300}
                value={form.tempo ?? ''}
                onChange={(e) => update('tempo', e.target.value ? Number(e.target.value) : null)}
                placeholder="Optional"
                className="h-11"
              />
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
              value={form.lyrics}
              onChange={(e) => {
                update('lyrics', e.target.value)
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
              note.
            </p>
          </section>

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
            </span>
          </div>
          <div className="md:max-h-[calc(100svh-12rem)] md:overflow-y-auto">
            <SongSheet lyrics={form.lyrics} accidental={form.accidental} fontSize={17} />
          </div>
        </section>
      </div>
    </div>
  )
}
