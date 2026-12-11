'use client'

import { CircleCheck, TriangleAlert } from 'lucide-react'
import { useRef, useState, type FormEvent } from 'react'
import { Button } from '@/components/ui/button'
import { Checkbox, Field, Input } from '@/components/ui/field'
import { CopyButton, Notice } from '@/components/ui/misc'
import { postJson } from '@/lib/api-client'

interface Props {
  productId: string
  productName: string
  onCancel: () => void
  onReserved: () => void
  onConflict: () => void
}

type Step = 'confirm' | 'code' | 'done'

interface ReserveResponse {
  buyerFirstName: string
  reservedAt: string
  address: { text: string; instructions: string } | null
}

export function PurchaseFlow({ productId, productName, onCancel, onReserved, onConflict }: Props) {
  const [step, setStep] = useState<Step>('confirm')
  const [confirmed, setConfirmed] = useState(false)
  const [code, setCode] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState<ReserveResponse | null>(null)
  const codeRef = useRef<HTMLInputElement>(null)

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (loading) return
    setError(null)
    if (code.trim().length === 0) {
      setError('Digite o seu código.')
      codeRef.current?.focus()
      return
    }
    setLoading(true)
    const res = await postJson<ReserveResponse>('/api/reservations', {
      productId,
      code,
      confirmPurchased: true,
    })
    setLoading(false)
    if (res.ok) {
      setResult(res)
      setStep('done')
      onReserved()
      return
    }
    if (res.status === 409) onConflict()
    setError(res.error)
    codeRef.current?.focus()
  }

  if (step === 'confirm') {
    return (
      <div className="flex flex-col gap-4" role="group" aria-labelledby="purchase-warning-title">
        <div className="rounded-xs border-2 border-ochre bg-ochre-tint p-4 text-[#4d2809] sm:p-5" role="alert">
          <div className="flex gap-3">
            <TriangleAlert className="mt-0.5 h-6 w-6 shrink-0 text-ochre" aria-hidden />
            <div>
              <p id="purchase-warning-title" className="text-[15px] leading-relaxed">
                <strong className="font-bold">IMPORTANTE:</strong> Só marque este presente como comprado se você{' '}
                <strong className="font-bold underline decoration-ochre underline-offset-2">JÁ REALIZOU A COMPRA</strong>.
                Esta ação impede que outras pessoas escolham o mesmo presente. Não reserve presentes apenas por intenção.
              </p>
            </div>
          </div>
          <div className="mt-4 border-t border-ochre/30 pt-3">
            <Checkbox
              checked={confirmed}
              onChange={setConfirmed}
              label={<span className="font-semibold">Confirmo que já comprei “{productName}”.</span>}
              description="Depois de confirmado, só a dona da lista pode desfazer."
            />
          </div>
        </div>
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button variant="ghost" onClick={onCancel}>
            Cancelar
          </Button>
          <Button
            disabled={!confirmed}
            onClick={() => {
              setStep('code')
              requestAnimationFrame(() => codeRef.current?.focus())
            }}
          >
            Continuar
          </Button>
        </div>
      </div>
    )
  }

  if (step === 'code') {
    return (
      <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
        <Field
          label="Seu código de acesso"
          hint="São 6 letras e números que a dona da lista enviou para você."
          error={error ?? undefined}
        >
          {(props) => (
            <Input
              {...props}
              ref={codeRef}
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              autoComplete="off"
              autoCapitalize="characters"
              autoCorrect="off"
              spellCheck={false}
              maxLength={12}
              placeholder="A7K9M2"
              className="text-center text-xl font-semibold tracking-[0.35em] uppercase tabular"
            />
          )}
        </Field>
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button variant="ghost" onClick={() => setStep('confirm')} disabled={loading}>
            Voltar
          </Button>
          <Button type="submit" variant="danger" loading={loading}>
            Marcar como comprado
          </Button>
        </div>
      </form>
    )
  }

  return (
    <div className="flex flex-col gap-4" aria-live="polite">
      <Notice tone="sage" icon={<CircleCheck className="h-5 w-5" aria-hidden />} title={`Obrigada, ${result?.buyerFirstName ?? ''}!`}>
        “{productName}” agora aparece como comprado para todo mundo.
      </Notice>
      {result?.address ? (
        <div className="rounded-xs border border-sand bg-white/60 p-4">
          <p className="font-serif text-lg">Endereço para entrega</p>
          <p className="mt-2 text-[15px] leading-relaxed whitespace-pre-line">{result.address.text}</p>
          {result.address.instructions ? (
            <p className="mt-2 text-[13px] text-taupe">{result.address.instructions}</p>
          ) : null}
          <CopyButton text={result.address.text} label="Copiar endereço" copiedLabel="Endereço copiado" className="mt-3" />
        </div>
      ) : null}
      <Button variant="secondary" onClick={onCancel} className="self-end">
        Fechar
      </Button>
    </div>
  )
}
