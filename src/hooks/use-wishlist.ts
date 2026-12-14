'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import type { WishlistPayload } from '@/types/domain'

const POLL_MS = 30_000

/**
 * Mantém a vitrine atualizada para todos: busca o estado no servidor a cada
 * 30 s (só com a aba visível), ao voltar para a aba e logo após uma reserva.
 */
export function useWishlist(initial: WishlistPayload, endpoint = '/api/wishlist') {
  const [data, setData] = useState(initial)
  const [refreshing, setRefreshing] = useState(false)
  const inFlight = useRef(false)

  const refresh = useCallback(async () => {
    if (inFlight.current) return
    inFlight.current = true
    setRefreshing(true)
    try {
      const res = await fetch(endpoint, { cache: 'no-store' })
      // lista privada cuja senha mudou ou que foi desativada: volta para a tela de senha
      if (res.status === 401 || res.status === 404) {
        window.location.reload()
        return
      }
      if (res.ok) {
        const json = (await res.json()) as { ok: boolean; wishlist?: WishlistPayload }
        if (json.ok && json.wishlist) setData(json.wishlist)
      }
    } catch {
      // mantém os dados atuais; tenta de novo no próximo ciclo
    } finally {
      inFlight.current = false
      setRefreshing(false)
    }
  }, [endpoint])

  useEffect(() => {
    const tick = () => {
      if (document.visibilityState === 'visible') void refresh()
    }
    const timer = window.setInterval(tick, POLL_MS)
    document.addEventListener('visibilitychange', tick)
    window.addEventListener('focus', tick)
    return () => {
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', tick)
      window.removeEventListener('focus', tick)
    }
  }, [refresh])

  const markReserved = useCallback((productId: string) => {
    setData((d) => {
      const products = d.products.map((p) => (p.id === productId ? { ...p, reserved: true } : p))
      return {
        ...d,
        products,
        stats: { ...d.stats, available: Math.max(0, d.stats.available - 1), purchased: d.stats.purchased + 1 },
      }
    })
  }, [])

  return { data, refreshing, refresh, markReserved }
}
