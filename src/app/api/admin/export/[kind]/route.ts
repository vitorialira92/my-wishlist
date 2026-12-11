import { NextResponse } from 'next/server'
import { AppError } from '@/lib/errors'
import { jsonError } from '@/lib/request'
import { requireAdmin } from '@/services/auth.service'
import { buildExport, type ExportKind } from '@/services/backup.service'
import { logAudit } from '@/services/audit.service'

export const dynamic = 'force-dynamic'

const KINDS: ExportKind[] = ['products', 'buyers', 'purchases', 'links', 'backup']

export async function GET(_request: Request, ctx: { params: Promise<{ kind: string }> }) {
  try {
    await requireAdmin()
    const { kind } = await ctx.params
    if (!KINDS.includes(kind as ExportKind)) throw new AppError('NOT_FOUND', 'Exportação desconhecida.')
    const file = await buildExport(kind as ExportKind)
    await logAudit('export.downloaded', { type: 'export' }, { kind })
    return new NextResponse(file.body, {
      headers: {
        'Content-Type': file.contentType,
        'Content-Disposition': `attachment; filename="${file.filename}"`,
        'Cache-Control': 'no-store',
      },
    })
  } catch (e) {
    return jsonError(e)
  }
}
