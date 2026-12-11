'use client'

import { useRouter } from 'next/navigation'
import { useCallback, useState } from 'react'
import { toast } from 'sonner'
import type { ActionResult } from '@/types/domain'

/** Executa uma server action com estado de carregamento, toast e refresh da página. */
export function useAdminAction() {
  const router = useRouter()
  const [pending, setPending] = useState<string | null>(null)

  const run = useCallback(
    async <T,>(
      key: string,
      action: () => Promise<ActionResult<T>>,
      opts: { success?: string | false; refresh?: boolean } = {},
    ): Promise<ActionResult<T>> => {
      setPending(key)
      try {
        const result = await action()
        if (result.ok) {
          const msg = opts.success === false ? null : (opts.success ?? result.message)
          if (msg) toast.success(msg)
          if (opts.refresh !== false) router.refresh()
        } else {
          toast.error(result.error)
          if (result.error.startsWith('Sessão expirada')) router.push('/admin/login')
        }
        return result
      } catch {
        toast.error('Falha de conexão. Tente novamente.')
        return { ok: false, error: 'Falha de conexão.' }
      } finally {
        setPending(null)
      }
    },
    [router],
  )

  return { run, pending, isPending: (key: string) => pending === key }
}
