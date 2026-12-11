import { NextResponse, type NextRequest } from 'next/server'
import { ADMIN_COOKIE, verifyAdminSessionToken } from '@/lib/session'

const PUBLIC_ADMIN_PATHS = new Set(['/admin/login', '/api/admin/login'])

/**
 * Primeira barreira do painel: sem sessão válida, páginas vão para o login e
 * APIs recebem 401. Cada página/ação/rota também verifica a sessão no servidor.
 */
export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl
  if (PUBLIC_ADMIN_PATHS.has(pathname)) return NextResponse.next()

  const ok = await verifyAdminSessionToken(
    request.cookies.get(ADMIN_COOKIE)?.value,
    process.env.ADMIN_ACCESS_CODE,
    process.env.SESSION_SECRET,
  )
  if (ok) return NextResponse.next()

  if (pathname.startsWith('/api/')) {
    return NextResponse.json({ ok: false, error: 'Não autorizado.' }, { status: 401 })
  }
  const url = request.nextUrl.clone()
  url.pathname = '/admin/login'
  url.search = ''
  return NextResponse.redirect(url)
}

export const config = {
  matcher: ['/admin/:path*', '/api/admin/:path*'],
}
