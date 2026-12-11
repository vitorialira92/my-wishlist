'use client'

import { useState, type FormEvent } from 'react'
import { Dialog } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Field, Input } from '@/components/ui/field'
import { CopyButton, Notice } from '@/components/ui/misc'
import { postJson } from '@/lib/api-client'

interface AddressResponse {
  buyerFirstName: string
  address: { text: string; instructions: string } | null
}

export function AddressDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const [code, setCode] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState<AddressResponse | null>(null)

  function change(o: boolean) {
    if (!o) {
      setCode('')
      setError(null)
      setResult(null)
    }
    onOpenChange(o)
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    if (!code.trim()) return setError('Digite o seu código.')
    setLoading(true)
    const res = await postJson<AddressResponse>('/api/buyer/address', { code })
    setLoading(false)
    if (res.ok) setResult(res)
    else setError(res.error)
  }

  return (
    <Dialog
      open={open}
      onOpenChange={change}
      title="Endereço para entrega"
      description="Visível apenas para quem recebeu um código de comprador."
      size="sm"
    >
      {result ? (
        result.address ? (
          <div className="flex flex-col gap-3">
            <p className="text-sm text-taupe">Olá, {result.buyerFirstName}. Os presentes podem ser enviados para:</p>
            <p className="rounded-xs border border-sand bg-white/60 p-4 text-[15px] leading-relaxed whitespace-pre-line">
              {result.address.text}
            </p>
            {result.address.instructions ? <p className="text-[13px] text-taupe">{result.address.instructions}</p> : null}
            <CopyButton text={result.address.text} label="Copiar endereço" copiedLabel="Endereço copiado" className="self-start" />
          </div>
        ) : (
          <Notice title="Endereço ainda não cadastrado">Combine a entrega diretamente com a dona da lista.</Notice>
        )
      ) : (
        <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
          <Field label="Seu código de acesso" error={error ?? undefined}>
            {(props) => (
              <Input
                {...props}
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                autoComplete="off"
                autoCapitalize="characters"
                spellCheck={false}
                maxLength={12}
                placeholder="A7K9M2"
                className="text-center text-xl font-semibold tracking-[0.35em] uppercase tabular"
              />
            )}
          </Field>
          <Button type="submit" loading={loading}>
            Ver endereço
          </Button>
        </form>
      )}
    </Dialog>
  )
}
