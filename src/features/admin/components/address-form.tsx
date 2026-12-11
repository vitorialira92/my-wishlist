'use client'

import { useState, type FormEvent } from 'react'
import type { DeliveryAddress } from '@/types/domain'
import { useAdminAction } from '@/hooks/use-admin-action'
import { formatAddress, isAddressFilled } from '@/lib/format'
import { Button } from '@/components/ui/button'
import { Field, Input, Textarea } from '@/components/ui/field'
import { CopyButton } from '@/components/ui/misc'
import { saveAddressAction } from '../actions/misc'

const FIELDS: { key: keyof DeliveryAddress; label: string; span?: string; inputMode?: 'numeric' | 'text'; maxLength?: number }[] = [
  { key: 'recipientName', label: 'Nome do destinatário', span: 'sm:col-span-6' },
  { key: 'cep', label: 'CEP', span: 'sm:col-span-2', inputMode: 'numeric', maxLength: 9 },
  { key: 'street', label: 'Logradouro', span: 'sm:col-span-4' },
  { key: 'number', label: 'Número', span: 'sm:col-span-2' },
  { key: 'complement', label: 'Complemento', span: 'sm:col-span-4' },
  { key: 'neighborhood', label: 'Bairro', span: 'sm:col-span-3' },
  { key: 'city', label: 'Cidade', span: 'sm:col-span-2' },
  { key: 'state', label: 'Estado (UF)', span: 'sm:col-span-1', maxLength: 2 },
]

export function AddressForm({ address }: { address: DeliveryAddress }) {
  const { run, isPending } = useAdminAction()
  const [form, setForm] = useState(address)
  const [errors, setErrors] = useState<Record<string, string[] | undefined>>({})
  const preview = formatAddress(form)

  async function submit(e: FormEvent) {
    e.preventDefault()
    const r = await run('save', () => saveAddressAction(form))
    setErrors(r.ok ? {} : (r.fieldErrors ?? {}))
  }

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_320px]">
      <form onSubmit={submit} className="grid grid-cols-1 gap-4 sm:grid-cols-6" noValidate>
        {FIELDS.map((f) => (
          <Field key={f.key} label={f.label} error={errors[f.key]} className={f.span}>
            {(p) => (
              <Input
                {...p}
                value={form[f.key]}
                inputMode={f.inputMode}
                maxLength={f.maxLength}
                onChange={(e) => setForm({ ...form, [f.key]: f.key === 'state' ? e.target.value.toUpperCase() : e.target.value })}
              />
            )}
          </Field>
        ))}
        <Field label="Instruções adicionais" hint="Ex.: portaria 24h, deixar com o zelador." error={errors.instructions} className="sm:col-span-6">
          {(p) => <Textarea {...p} value={form.instructions} onChange={(e) => setForm({ ...form, instructions: e.target.value })} maxLength={500} />}
        </Field>
        <div className="sm:col-span-6">
          <Button type="submit" loading={isPending('save')}>
            Salvar endereço
          </Button>
        </div>
      </form>

      <aside className="h-fit rounded-xs border border-sand bg-white/50 p-5">
        <h2 className="font-serif text-[22px]">Como os compradores veem</h2>
        {isAddressFilled(form) ? (
          <>
            <p className="mt-3 text-[15px] leading-relaxed whitespace-pre-line">{preview}</p>
            {form.instructions ? <p className="mt-2 text-[13px] text-taupe">{form.instructions}</p> : null}
            <CopyButton text={preview} label="Copiar endereço completo" copiedLabel="Endereço copiado" className="mt-4" />
          </>
        ) : (
          <p className="mt-3 text-[14px] text-taupe">Preencha ao menos logradouro, cidade e CEP para o endereço aparecer.</p>
        )}
      </aside>
    </div>
  )
}
