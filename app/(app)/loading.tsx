export default function Loading() {
  return (
    <div className="flex animate-pulse flex-col gap-4" role="status" aria-label="Loading">
      <div className="h-7 w-40 rounded-md bg-muted" />
      <div className="h-11 w-full rounded-lg bg-muted" />
      <div className="flex flex-col gap-2">
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className="h-16 w-full rounded-xl bg-muted/70" />
        ))}
      </div>
      <span className="sr-only">Loading</span>
    </div>
  )
}
