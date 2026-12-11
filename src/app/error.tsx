'use client'

import { Button } from '@/components/ui/button'
import { UnavailableState } from '@/components/wishlist/unavailable-state'

export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <UnavailableState action={<Button onClick={reset}>Tentar novamente</Button>} />
}
