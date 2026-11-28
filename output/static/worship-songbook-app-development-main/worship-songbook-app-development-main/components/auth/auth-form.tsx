'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Music2 } from 'lucide-react'
import { authClient } from '@/lib/auth-client'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

export function AuthForm({ mode }: { mode: 'sign-in' | 'sign-up' }) {
  const router = useRouter()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const isSignUp = mode === 'sign-up'

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    setLoading(true)
    const { error } = isSignUp
      ? await authClient.signUp.email({ email, password, name })
      : await authClient.signIn.email({ email, password })
    setLoading(false)
    if (error) {
      console.error('Auth error:', error)
      setError(
        isSignUp
          ? 'We could not create your account. Try a different email or a longer password.'
          : 'Email or password is incorrect.',
      )
      return
    }
    router.push('/')
    router.refresh()
  }

  return (
    <main className="flex min-h-svh flex-col bg-background md:flex-row">
      <section className="flex flex-col justify-between gap-8 bg-primary px-6 pt-[calc(env(safe-area-inset-top)+2rem)] pb-8 text-primary-foreground md:w-[44%] md:p-12">
        <div className="flex items-center gap-2.5 font-semibold">
          <span className="flex size-9 items-center justify-center rounded-xl bg-white/10">
            <Music2 className="size-5" aria-hidden />
          </span>
          Worship Songbook
        </div>
        <div className="flex flex-col gap-3">
          <h1 className="text-balance text-3xl font-semibold leading-tight md:text-4xl">
            Every song, every key, ready for Sunday.
          </h1>
          <p className="max-w-md text-pretty leading-relaxed text-primary-foreground/75">
            Write lyrics with chords, transpose in one tap, and build setlists your whole team can play from on any
            device, even offline.
          </p>
        </div>
        <p className="hidden font-mono text-sm text-primary-foreground/60 md:block">
          <span className="text-[oklch(0.8_0.12_35)]">[G]</span>Amazing <span className="text-[oklch(0.8_0.12_35)]">[G7]</span>grace, how{' '}
          <span className="text-[oklch(0.8_0.12_35)]">[C]</span>sweet the <span className="text-[oklch(0.8_0.12_35)]">[G]</span>sound
        </p>
      </section>

      <section className="flex flex-1 items-start justify-center px-6 py-10 md:items-center">
        <div className="w-full max-w-sm">
          <h2 className="text-2xl font-semibold tracking-tight text-foreground">
            {isSignUp ? 'Create your songbook' : 'Welcome back'}
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {isSignUp ? 'Your songs sync across all your devices.' : 'Sign in to open your songbook.'}
          </p>

          <form onSubmit={handleSubmit} className="mt-8 flex flex-col gap-4">
            {isSignUp && (
              <div className="flex flex-col gap-2">
                <Label htmlFor="name">Name</Label>
                <Input id="name" value={name} onChange={(e) => setName(e.target.value)} required autoComplete="name" className="h-11" />
              </div>
            )}
            <div className="flex flex-col gap-2">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                autoComplete="email"
                className="h-11"
              />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="password">Password</Label>
              <Input
                id="password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                minLength={8}
                autoComplete={isSignUp ? 'new-password' : 'current-password'}
                className="h-11"
              />
              {isSignUp && <p className="text-xs text-muted-foreground">At least 8 characters.</p>}
            </div>

            {error && (
              <p className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive" role="alert">
                {error}
              </p>
            )}

            <Button type="submit" disabled={loading} className="h-11 w-full">
              {loading ? 'Please wait…' : isSignUp ? 'Create account' : 'Sign in'}
            </Button>
          </form>

          <p className="mt-6 text-center text-sm text-muted-foreground">
            {isSignUp ? 'Already have an account? ' : "Don't have an account? "}
            <Link
              href={isSignUp ? '/sign-in' : '/sign-up'}
              className="font-medium text-foreground underline-offset-4 hover:underline"
            >
              {isSignUp ? 'Sign in' : 'Create one'}
            </Link>
          </p>
        </div>
      </section>
    </main>
  )
}
