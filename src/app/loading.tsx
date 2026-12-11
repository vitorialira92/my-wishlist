import { Skeleton } from '@/components/ui/misc'

export default function Loading() {
  return (
    <div className="mx-auto max-w-[1360px] px-5 pt-6 sm:px-8 sm:pt-10 lg:px-12" aria-busy="true" aria-label="Carregando a lista">
      <Skeleton className="h-6 w-64" />
      <Skeleton className="mt-8 h-[clamp(3.5rem,15vw,11rem)] w-3/4" />
      <div className="mt-10 grid gap-6 md:grid-cols-2">
        <Skeleton className="h-16 w-full" />
        <Skeleton className="h-16 w-full" />
      </div>
      <ul className="mt-14 grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-3 lg:ml-[284px]">
        {Array.from({ length: 6 }, (_, i) => (
          <li key={i}>
            <Skeleton className="aspect-[4/5] w-full" />
            <Skeleton className="mt-3 h-3 w-1/3" />
            <Skeleton className="mt-2 h-5 w-4/5" />
            <Skeleton className="mt-2 h-4 w-1/4" />
          </li>
        ))}
      </ul>
    </div>
  )
}
