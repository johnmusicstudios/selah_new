import { Compass, Library, ListMusic, Plus } from 'lucide-react'

export const NAV_ITEMS = [
  { href: '/', label: 'Songs', icon: Library, match: (p: string) => p === '/' || (p.startsWith('/songs') && p !== '/songs/new') },
  { href: '/songs/new', label: 'New song', icon: Plus, match: (p: string) => p === '/songs/new' },
  { href: '/collections', label: 'Collections', icon: ListMusic, match: (p: string) => p.startsWith('/collections') },
  { href: '/discover', label: 'Discover', icon: Compass, match: (p: string) => p.startsWith('/discover') || p.startsWith('/shared') },
]
