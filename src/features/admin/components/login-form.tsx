'use client'

import { useRouter } from 'next/navigation'
import { useState, type FormEvent } from 'react'
import { Button } from '@/components/ui/button'
import { Field, Input } from '@/components/ui/field'
import { postJson } from '@/lib/api-client'

export function LoginForm() {
  const router = useRouter()
  const [code, setCode] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setLoading(true)
    const res = await postJson('/api/admin/login', { code })
    setLoading(false)
    if (res.ok) {
      router.replace('/admin')
      router.refresh()
    } else {
      setError(res.error)
    }
  }

  return (
    <form onSubmit={submit} className="mt-8 flex flex-col gap-4" noValidate>
      <Field label="Código administrativo" error={error ?? undefined}>
        {(props) => (
          <Input
            {...props}
            type="password"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            autoComplete="current-password"
            autoFocus
          />
        )}
      </Field>
      <Button type="submit" size="lg" loading={loading}>
        Entrar
      </Button>
    </form>
  )
}
