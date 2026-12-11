'use server'

import { z } from 'zod'
import { addressInputSchema, settingsInputSchema } from '@/schemas'
import { updateAddress, updateSettings } from '@/services/settings.service'
import { releaseReservation } from '@/services/reservations.service'
import { applyProductImport, previewProductImport } from '@/services/backup.service'
import { parseInput, runAdmin } from './run'

export async function releaseReservationAction(reservationId: string, reason: string) {
  return runAdmin(
    () => releaseReservation(parseInput(z.uuid(), reservationId), parseInput(z.string().trim().max(300), reason) || null),
    'Reserva desfeita. O presente voltou a ficar disponível.',
  )
}

export async function saveSettingsAction(input: unknown) {
  return runAdmin(() => updateSettings(parseInput(settingsInputSchema, input)), 'Configurações salvas.')
}

export async function saveAddressAction(input: unknown) {
  return runAdmin(() => updateAddress(parseInput(addressInputSchema, input)), 'Endereço salvo.')
}

const csvText = z.string().min(1, { error: 'Arquivo vazio' }).max(2_000_000, { error: 'Arquivo grande demais (máx. 2 MB)' })

export async function previewImportAction(text: string) {
  return runAdmin(() => previewProductImport(parseInput(csvText, text)))
}

export async function applyImportAction(text: string, mode: 'skip_duplicates' | 'update_duplicates') {
  return runAdmin(
    () => applyProductImport(parseInput(csvText, text), parseInput(z.enum(['skip_duplicates', 'update_duplicates']), mode)),
    'Importação concluída.',
  )
}
