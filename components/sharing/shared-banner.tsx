import { Eye } from 'lucide-react'

export function SharedBanner({ ownerName, kind }: { ownerName: string; kind: 'song' | 'collection' }) {
  return (
    <div className="flex items-start gap-2.5 rounded-xl bg-secondary px-3 py-2.5 text-sm text-secondary-foreground">
      <Eye className="mt-0.5 size-4 shrink-0" aria-hidden />
      <p className="leading-relaxed">
        Shared by <span className="font-semibold">{ownerName}</span>. This is a read-only view. Save a copy to edit,
        transpose, or add it to your own {kind === 'song' ? 'collections' : 'library'}.
      </p>
    </div>
  )
}
