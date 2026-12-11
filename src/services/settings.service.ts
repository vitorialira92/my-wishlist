import 'server-only'
import { getDb } from '@/lib/supabase'
import { fromDbError } from '@/lib/errors'
import type { DeliveryAddress, Settings } from '@/types/domain'
import { mapAddress, mapSettings, type AddressRow, type SettingsRow } from './mappers'
import { logAudit } from './audit.service'

const DEFAULT_SETTINGS: Settings = {
  title: 'My Wishlist',
  subtitle: 'Pequenos desejos, escolhidos com carinho.',
  occasion: 'Birthday & Christmas Wishlist',
  intro: '',
  showPurchased: true,
  showStoreNames: true,
  defaultSort: 'position',
}

export async function getSettings(): Promise<Settings> {
  const { data, error } = await getDb()
    .from('settings')
    .select('title, subtitle, occasion, intro, show_purchased, show_store_names, default_sort')
    .eq('id', 1)
    .maybeSingle()
  if (error) throw fromDbError(error)
  return data ? mapSettings(data as SettingsRow) : DEFAULT_SETTINGS
}

export async function updateSettings(s: Settings): Promise<void> {
  const { error } = await getDb()
    .from('settings')
    .upsert({
      id: 1,
      title: s.title,
      subtitle: s.subtitle,
      occasion: s.occasion,
      intro: s.intro,
      show_purchased: s.showPurchased,
      show_store_names: s.showStoreNames,
      default_sort: s.defaultSort,
    })
  if (error) throw fromDbError(error)
  await logAudit('settings.updated', { type: 'settings' })
}

const EMPTY_ADDRESS: DeliveryAddress = {
  recipientName: '',
  cep: '',
  street: '',
  number: '',
  complement: '',
  neighborhood: '',
  city: '',
  state: '',
  instructions: '',
}

export async function getAddress(): Promise<DeliveryAddress> {
  const { data, error } = await getDb()
    .from('delivery_address')
    .select('recipient_name, cep, street, number, complement, neighborhood, city, state, instructions')
    .eq('id', 1)
    .maybeSingle()
  if (error) throw fromDbError(error)
  return data ? mapAddress(data as AddressRow) : EMPTY_ADDRESS
}

export async function updateAddress(a: DeliveryAddress): Promise<void> {
  const { error } = await getDb().from('delivery_address').upsert({
    id: 1,
    recipient_name: a.recipientName,
    cep: a.cep,
    street: a.street,
    number: a.number,
    complement: a.complement,
    neighborhood: a.neighborhood,
    city: a.city,
    state: a.state,
    instructions: a.instructions,
  })
  if (error) throw fromDbError(error)
  await logAudit('address.updated', { type: 'address' })
}
