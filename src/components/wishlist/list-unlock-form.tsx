'use client'

import { LockKeyhole } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useState, type FormEvent } from 'react'
import { Button } from '@/components/ui/button'
import { Field, Input } from '@/components/ui/field'
import { postJson } from '@/lib/api-client'

/** Tela de senha da lista privada. Não mostra nome nem conteúdo antes da senha. */
export function ListUnlockForm({ slug }: { slug: string }) {
  const router = useRouter()
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    if (!password) return setError('Digite a senha.')
    setLoading(true)
    const res = await postJson(`/api/lists/${slug}/unlock`, { password })
    if (res.ok) {
      router.refresh()
      return
    }
    setLoading(false)
    setError(res.error)
  }

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-6 py-16">
      <span className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-linen text-wine" aria-hidden>
        <LockKeyhole className="h-5 w-5" />
      </span>
      <h1 className="mt-6 font-serif text-5xl leading-none font-medium">Lista privada</h1>
      <p className="mt-4 text-[15px] text-taupe">Esta lista é protegida. Digite a senha que você recebeu para ver os presentes.</p>
      <form onSubmit={submit} className="mt-8 flex flex-col gap-4" noValidate>
        <Field label="Senha da lista" error={error ?? undefined}>
          {(props) => (
            <Input
              {...props}
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
              autoFocus
            />
          )}
        </Field>
        <Button type="submit" size="lg" loading={loading}>
          Abrir lista
        </Button>
      </form>
    </main>
  )
}
