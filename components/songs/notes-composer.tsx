'use client'

import { useMemo, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, Delete, Eraser, Volume2, VolumeX } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  OCTAVES,
  buildWordMap,
  noteColor,
  noteFrequency,
  noteNames,
  setWordNotes,
  type Accidental,
  type MelodyNote,
  type OctaveId,
} from '@/lib/music'
import { cn } from '@/lib/utils'
import { NoteMark } from './note-mark'

type Props = {
  lyrics: string
  accidental: Accidental
  onChange: (lyrics: string) => void
}

function usePlayer() {
  const ctx = useRef<AudioContext | null>(null)
  return (note: MelodyNote) => {
    try {
      ctx.current ??= new AudioContext()
      const ac = ctx.current
      const osc = ac.createOscillator()
      const gain = ac.createGain()
      osc.type = 'triangle'
      osc.frequency.value = noteFrequency(note)
      gain.gain.setValueAtTime(0.0001, ac.currentTime)
      gain.gain.exponentialRampToValueAtTime(0.25, ac.currentTime + 0.02)
      gain.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + 0.6)
      osc.connect(gain).connect(ac.destination)
      osc.start()
      osc.stop(ac.currentTime + 0.65)
    } catch {
      // Audio is a nice-to-have; ignore browsers that block it.
    }
  }
}

export function NotesComposer({ lyrics, accidental, onChange }: Props) {
  const { lines, words } = useMemo(() => buildWordMap(lyrics), [lyrics])
  const [selected, setSelected] = useState<number | null>(null)
  const [octave, setOctave] = useState<OctaveId>('mid')
  const [sound, setSound] = useState(true)
  const play = usePlayer()
  const names = noteNames(accidental)
  const octaveNumber = OCTAVES.find((o) => o.id === octave)!.number

  const word = selected !== null ? words[selected] : undefined

  function update(notes: MelodyNote[]) {
    if (!word) return
    onChange(setWordNotes(lyrics, word, notes))
  }

  function addNote(name: string) {
    if (!word) return
    const note = { name, octave: octaveNumber }
    if (sound) play(note)
    update([...word.notes, note])
  }

  function move(delta: number) {
    if (!words.length) return
    setSelected((s) => Math.min(words.length - 1, Math.max(0, (s ?? -1) + delta)))
  }

  if (!lyrics.trim()) {
    return (
      <div className="rounded-xl border border-dashed bg-card px-6 py-10 text-center">
        <p className="text-sm text-muted-foreground">
          Add lyrics in <strong className="font-medium text-foreground">Chords</strong> mode first, then come back to add
          melody notes to each word.
        </p>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="sticky top-[calc(env(safe-area-inset-top)+3.75rem)] z-20 flex flex-col gap-3 rounded-xl border bg-card p-3">
        <div className="flex items-center justify-between gap-2">
          <p className="min-w-0 truncate text-xs text-muted-foreground" aria-live="polite">
            {word ? (
              <>
                Adding notes to <strong className="font-semibold text-foreground">{`"${word.text}"`}</strong>
              </>
            ) : (
              'Tap a word in the lyrics below to add notes'
            )}
          </p>
          <div className="flex shrink-0 gap-1">
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              onClick={() => setSound((s) => !s)}
              aria-label={sound ? 'Mute note preview' : 'Play notes when tapped'}
              aria-pressed={sound}
            >
              {sound ? <Volume2 aria-hidden /> : <VolumeX aria-hidden />}
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              onClick={() => word && update(word.notes.slice(0, -1))}
              disabled={!word?.notes.length}
              aria-label="Remove last note from word"
            >
              <Delete aria-hidden />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              onClick={() => update([])}
              disabled={!word?.notes.length}
              aria-label="Clear notes from word"
            >
              <Eraser aria-hidden />
            </Button>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-1 rounded-lg bg-muted p-1" role="radiogroup" aria-label="Octave">
          {OCTAVES.map((o) => (
            <button
              key={o.id}
              type="button"
              role="radio"
              aria-checked={octave === o.id}
              onClick={() => setOctave(o.id)}
              className={cn(
                'flex items-center justify-center gap-1.5 rounded-md py-1.5 text-sm text-muted-foreground',
                octave === o.id && 'bg-card font-medium text-foreground shadow-sm',
              )}
            >
              <span
                aria-hidden
                className="size-2.5 rounded-full"
                style={{ backgroundColor: noteColor({ name: 'F#', octave: o.number }) }}
              />
              {o.label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-6 gap-1.5" role="group" aria-label={`${octave} octave notes`}>
          {names.map((name) => {
            const note = { name, octave: octaveNumber }
            return (
              <button
                key={name}
                type="button"
                disabled={!word}
                onClick={() => addNote(name)}
                className="flex h-12 touch-manipulation items-center justify-center rounded-lg border bg-background text-base transition-colors select-none hover:border-ring hover:bg-accent active:bg-accent disabled:opacity-50"
                aria-label={`${name} ${octave}`}
              >
                <NoteMark note={note} />
              </button>
            )
          })}
        </div>

        <div className="flex items-center justify-between gap-2">
          <Button type="button" variant="secondary" size="sm" onClick={() => move(-1)} disabled={!word || selected === 0}>
            <ChevronLeft aria-hidden /> Prev word
          </Button>
          <div className="flex h-1.5 flex-1 overflow-hidden rounded-full" aria-hidden>
            {[290, 230, 175, 120, 60].map((h) => (
              <span key={h} className="flex-1" style={{ backgroundColor: `oklch(0.62 0.15 ${h})` }} />
            ))}
          </div>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => move(1)}
            disabled={selected === words.length - 1}
          >
            Next word <ChevronRight aria-hidden />
          </Button>
        </div>
      </div>

      <section className="rounded-xl border bg-card p-4" aria-label="Lyrics words">
        <div className="text-[17px] text-foreground">
          {lines.map((line, i) => {
            if (line.type === 'empty') return <div key={i} className="h-3" aria-hidden />
            if (line.type === 'section')
              return (
                <p key={i} className="mt-4 mb-1 text-xs font-semibold tracking-wider text-highlight uppercase first:mt-0">
                  {line.label}
                </p>
              )
            if (line.type === 'comment')
              return (
                <p key={i} className="my-1 text-sm text-muted-foreground italic">
                  {line.text}
                </p>
              )
            return (
              <div key={i} className="flex flex-wrap items-end">
                {line.words.map((w) => (
                  <span key={w.index} className="inline-flex items-end">
                    {w.gapBefore && <span className="whitespace-pre">{w.gapBefore}</span>}
                    <button
                      type="button"
                      onClick={() => setSelected(w.index)}
                      aria-pressed={selected === w.index}
                      className={cn(
                        'inline-flex flex-col items-start rounded-md px-0.5 transition-colors hover:bg-accent',
                        selected === w.index && 'bg-accent ring-2 ring-ring',
                      )}
                    >
                      <span className="flex h-[1.9em] items-end gap-[0.2em] text-[0.8em] leading-none">
                        {w.notes.map((n, k) => (
                          <NoteMark key={k} note={n} />
                        ))}
                      </span>
                      <span>{w.text}</span>
                    </button>
                  </span>
                ))}
              </div>
            )
          })}
        </div>
        <p className="mt-4 text-xs leading-relaxed text-muted-foreground">
          Pick an octave, then tap notes to add them to the selected word. A dot below means low, a dot above means high.
          To edit the words themselves, switch to Chords mode.
        </p>
      </section>
    </div>
  )
}
