'use server'

import { z } from 'zod'
import { listCreateSchema, listPasswordSchema, listTextsSchema } from '@/schemas'
import {
  createPrivateList,
  deletePrivateList,
  setPrivateListActive,
  setPrivateListPassword,
  updatePrivateList,
} from '@/services/lists.service'
import { parseInput, runAdmin } from './run'

const id = z.uuid()

export async function createListAction(input: unknown) {
  return runAdmin(() => createPrivateList(parseInput(listCreateSchema, input)), 'Lista criada.')
}

export async function updateListAction(listId: string, input: unknown) {
  return runAdmin(() => updatePrivateList(parseInput(id, listId), parseInput(listTextsSchema, input)), 'Lista atualizada.')
}

export async function setListPasswordAction(listId: string, input: unknown) {
  return runAdmin(
    () => setPrivateListPassword(parseInput(id, listId), parseInput(listPasswordSchema, input).password),
    'Senha trocada. Quem tinha a senha antiga precisa digitar a nova.',
  )
}

export async function setListActiveAction(listId: string, active: boolean) {
  return runAdmin(
    () => setPrivateListActive(parseInput(id, listId), parseInput(z.boolean(), active)),
    active ? 'Lista reativada.' : 'Lista desativada. O link deixou de funcionar.',
  )
}

export async function deleteListAction(listId: string) {
  return runAdmin(() => deletePrivateList(parseInput(id, listId)), 'Lista excluída.')
}
