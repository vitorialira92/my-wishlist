import type { StoreId } from '@/types/domain'

export interface StoreInfo {
  id: StoreId
  name: string
  hosts: RegExp[]
}

export const STORES: Record<StoreId, StoreInfo> = {
  amazon: {
    id: 'amazon',
    name: 'Amazon',
    hosts: [/(^|\.)amazon\.com\.br$/i, /(^|\.)amzn\.to$/i, /(^|\.)a\.co$/i],
  },
  mercadolivre: {
    id: 'mercadolivre',
    name: 'Mercado Livre',
    hosts: [/(^|\.)mercadolivre\.com\.br$/i, /(^|\.)mercadolibre\.com$/i, /(^|\.)meli\.la$/i],
  },
  shopee: {
    id: 'shopee',
    name: 'Shopee',
    hosts: [/(^|\.)shopee\.com\.br$/i, /(^|\.)shope\.ee$/i],
  },
  sephora: { id: 'sephora', name: 'Sephora', hosts: [/(^|\.)sephora\.com\.br$/i] },
  belezanaweb: {
    id: 'belezanaweb',
    name: 'Beleza na Web',
    hosts: [/(^|\.)belezanaweb\.com\.br$/i],
  },
  other: { id: 'other', name: 'Outra loja', hosts: [] },
}

export const STORE_LIST: StoreInfo[] = Object.values(STORES)

export function detectStoreFromUrl(rawUrl: string): StoreId {
  let host: string
  try {
    host = new URL(rawUrl.trim()).hostname
  } catch {
    return 'other'
  }
  for (const store of STORE_LIST) {
    if (store.hosts.some((re) => re.test(host))) return store.id
  }
  return 'other'
}

export function storeName(id: StoreId): string {
  return STORES[id]?.name ?? 'Loja'
}
