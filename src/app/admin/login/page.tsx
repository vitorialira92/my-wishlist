import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { isAdmin } from '@/services/auth.service'
import { LoginForm } from '@/features/admin/components/login-form'

export const metadata: Metadata = { title: 'Entrar' }
export const dynamic = 'force-dynamic'

export default async function LoginPage() {
  let logged = false
  try {
    logged = await isAdmin()
  } catch {
    logged = false
  }
  if (logged) redirect('/admin')
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-6 py-16">
      <p className="font-serif text-xl italic text-taupe">My Wishlist</p>
      <h1 className="mt-2 font-serif text-5xl leading-none font-medium">Área da administradora</h1>
      <p className="mt-4 text-[15px] text-taupe">Digite o código administrativo para gerenciar presentes, compradores e reservas.</p>
      <LoginForm />
    </main>
  )
}
