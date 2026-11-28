'use client'

import { useState } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { cn } from '@/lib/utils'
import { NAV_ITEMS } from './nav-items'

export function BottomNav() {
  const pathname = usePathname()
  const [pending, setPending] = useState<{ href: string; from: string } | null>(null)
  // Highlight the tapped tab immediately; fall back to the URL once navigation lands.
  const optimisticHref = pending && pending.from === pathname ? pending.href : null

  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-30 border-t bg-card/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
    >
      <ul className="mx-auto grid max-w-md grid-cols-4 px-3 py-1.5">
        {NAV_ITEMS.map((item) => {
          const active = optimisticHref ? optimisticHref === item.href : item.match(pathname)
          const Icon = item.icon
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                prefetch
                onClick={() => {
                  if (!item.match(pathname)) setPending({ href: item.href, from: pathname })
                }}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'flex min-h-12 touch-manipulation flex-col items-center justify-center gap-0.5 rounded-lg py-1.5 text-[11px] text-muted-foreground transition-colors select-none [-webkit-tap-highlight-color:transparent] active:bg-accent/60',
                  active && 'bg-accent font-semibold text-accent-foreground',
                )}
              >
                <Icon className="size-5" aria-hidden />
                {item.label}
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
