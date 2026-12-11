import { getDb } from '@/lib/supabase'
import { jsonOk } from '@/lib/request'
import { NextResponse } from 'next/server'

export const dynamic = 'force-dynamic'

/** Verificação simples de produção: configuração e acesso ao banco. */
export async function GET() {
  try {
    const { error } = await getDb().from('settings').select('id').eq('id', 1).maybeSingle()
    if (error) throw error
    return jsonOk({ status: 'ok', database: 'ok' })
  } catch {
    return NextResponse.json({ ok: false, status: 'error' }, { status: 503, headers: { 'Cache-Control': 'no-store' } })
  }
}
