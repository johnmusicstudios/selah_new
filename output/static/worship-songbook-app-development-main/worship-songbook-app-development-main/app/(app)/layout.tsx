import { requireUser } from '@/lib/session'
import { AppHeader } from '@/components/shell/app-header'
import { BottomNav } from '@/components/shell/bottom-nav'

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser()

  return (
    <div className="flex min-h-svh flex-col bg-background">
      <AppHeader userName={user.name} userEmail={user.email} />
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 pt-5 pb-[calc(env(safe-area-inset-bottom)+6rem)] md:px-6 md:pb-12">
        {children}
      </main>
      <BottomNav />
    </div>
  )
}
