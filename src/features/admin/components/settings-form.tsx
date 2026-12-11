'use client'

import { useState, type FormEvent } from 'react'
import type { Settings, SortOption } from '@/types/domain'
import { useAdminAction } from '@/hooks/use-admin-action'
import { SORT_OPTIONS } from '@/lib/filters'
import { Button } from '@/components/ui/button'
import { Checkbox, Field, Input, Select, Textarea } from '@/components/ui/field'
import { saveSettingsAction } from '../actions/misc'

export function SettingsForm({ settings }: { settings: Settings }) {
  const { run, isPending } = useAdminAction()
  const [form, setForm] = useState(settings)
  const [errors, setErrors] = useState<Record<string, string[] | undefined>>({})

  async function submit(e: FormEvent) {
    e.preventDefault()
    const r = await run('save', () => saveSettingsAction(form))
    setErrors(r.ok ? {} : (r.fieldErrors ?? {}))
  }

  return (
    <form onSubmit={submit} className="flex max-w-2xl flex-col gap-5" noValidate>
      <Field label="Título" error={errors.title}>
        {(p) => <Input {...p} value={form.title} maxLength={80} onChange={(e) => setForm({ ...form, title: e.target.value })} />}
      </Field>
      <Field label="Subtítulo" error={errors.subtitle}>
        {(p) => <Input {...p} value={form.subtitle} maxLength={160} onChange={(e) => setForm({ ...form, subtitle: e.target.value })} />}
      </Field>
      <Field label="Ocasião" hint="Aparece no topo da página, acima do título." error={errors.occasion}>
        {(p) => <Input {...p} value={form.occasion} maxLength={80} onChange={(e) => setForm({ ...form, occasion: e.target.value })} />}
      </Field>
      <Field label="Texto de apresentação" error={errors.intro}>
        {(p) => <Textarea {...p} value={form.intro} maxLength={800} onChange={(e) => setForm({ ...form, intro: e.target.value })} />}
      </Field>

      <fieldset className="flex flex-col gap-2 border-t border-sand pt-5">
        <legend className="mb-2 font-serif text-[22px]">Preferências de exibição</legend>
        <Field label="Ordem padrão da vitrine">
          {(p) => (
            <Select {...p} value={form.defaultSort} onChange={(e) => setForm({ ...form, defaultSort: e.target.value as SortOption })} className="max-w-xs">
              {SORT_OPTIONS.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.label}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Checkbox
          checked={form.showPurchased}
          onChange={(v) => setForm({ ...form, showPurchased: v })}
          label="Mostrar presentes já comprados na vitrine"
          description="Desmarcado, eles somem da lista pública (continuam contando no total)."
        />
        <Checkbox
          checked={form.showStoreNames}
          onChange={(v) => setForm({ ...form, showStoreNames: v })}
          label="Mostrar a loja com menor preço nos cards"
        />
      </fieldset>

      <div>
        <Button type="submit" loading={isPending('save')}>
          Salvar configurações
        </Button>
      </div>
    </form>
  )
}
