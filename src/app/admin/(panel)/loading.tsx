import { Skeleton } from '@/components/ui/misc'

export default function AdminLoading() {
  return (
    <div aria-busy="true" aria-label="Carregando">
      <Skeleton className="h-12 w-64" />
      <Skeleton className="mt-4 h-4 w-96 max-w-full" />
      <div className="mt-10 flex flex-col gap-3">
        {Array.from({ length: 6 }, (_, i) => (
          <Skeleton key={i} className="h-16 w-full" />
        ))}
      </div>
    </div>
  )
}
