import 'server-only'
import { getDb } from '@/lib/supabase'
import type { AuditLog } from '@/types/domain'
import { mapAudit, type AuditRow } from './mappers'

export async function logAudit(
  action: string,
  entity?: { type: string; id?: string | null },
  details: Record<string, unknown> = {},
  actor = 'admin',
): Promise<void> {
  const { error } = await getDb()
    .from('audit_logs')
    .insert({ action, entity_type: entity?.type ?? null, entity_id: entity?.id ?? null, details, actor })
  if (error) console.error('[audit] falha ao registrar', action, error.message)
}

export async function listAuditLogs(limit = 50): Promise<AuditLog[]> {
  const { data, error } = await getDb()
    .from('audit_logs')
    .select('id, action, entity_type, entity_id, actor, details, created_at')
    .order('created_at', { ascending: false })
    .limit(limit)
  if (error) throw error
  return (data as AuditRow[]).map(mapAudit)
}
