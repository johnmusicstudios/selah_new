import { WifiOff } from 'lucide-react'

export const metadata = { title: 'Offline' }

export default function OfflinePage() {
  return (
    <main className="flex min-h-svh flex-col items-center justify-center gap-3 bg-background px-6 text-center">
      <div className="flex size-14 items-center justify-center rounded-2xl bg-secondary text-secondary-foreground">
        <WifiOff className="size-6" aria-hidden />
      </div>
      <h1 className="text-xl font-semibold text-foreground">{"You're offline"}</h1>
      <p className="max-w-sm text-sm leading-relaxed text-muted-foreground">
        Songs and collections you opened recently are still available. Reconnect to load anything new or save changes.
      </p>
    </main>
  )
}
