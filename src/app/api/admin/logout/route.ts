import { NextResponse } from 'next/server'
import { endAdminSession } from '@/services/auth.service'

export async function POST(request: Request) {
  await endAdminSession()
  return NextResponse.redirect(new URL('/admin/login', request.url), { status: 303 })
}
