'use client'

import { useState, type FormEvent } from 'react'
import { Eye, EyeOff, KeyRound, Pencil, Plus, Trash2, UserCheck, UserX } from 'lucide-react'
import type { Buyer } from '@/types/domain'
import { useAdminAction } from '@/hooks/use-admin-action'
import { formatDate } from '@/lib/format'
import { Button } from '@/components/ui/button'
import { Field, Input, Textarea } from '@/components/ui/field'
import { Dialog } from '@/components/ui/dialog'
import { Badge, CopyButton, Notice } from '@/components/ui/misc'
import {
  createBuyerAction,
  deleteBuyerAction,
  revealBuyerCodeAction,
  rotateBuyerCodeAction,
  setBuyerActiveAction,
  updateBuyerAction,
} from '../actions/buyers'

const iconBtn = 'inline-flex h-9 w-9 items-center justify-center rounded-xs text-taupe hover:bg-linen hover:text-espresso disabled:opacity-35'

function inviteText(name: string, code: string, siteUrl: string) {
  return `Oi, ${name.split(' ')[0]}! Esta é a minha lista de presentes: ${siteUrl}\nSeu código pessoal é ${code}. Use-o só depois de comprar, para marcar o presente e ninguém repetir. O endereço de entrega também aparece com esse código.`
}

function CodeReveal({ name, code, siteUrl }: { name: string; code: string; siteUrl: string }) {
  return (
    <div className="flex flex-col gap-3">
      <p className="rounded-xs border border-sand bg-white/70 py-5 text-center text-[34px] font-semibold tracking-[0.3em] tabular">{code}</p>
      <div className="flex flex-wrap gap-2">
        <CopyButton text={code} label="Copiar código" copiedLabel="Código copiado" />
        <CopyButton text={inviteText(name, code, siteUrl)} label="Copiar mensagem-convite" copiedLabel="Mensagem copiada" />
      </div>
      <p className="text-[13px] text-taupe">Envie o código só para {name}. Você pode revelá-lo de novo nesta tela quando precisar.</p>
    </div>
  )
}

export function BuyerManager({ buyers, siteUrl }: { buyers: Buyer[]; siteUrl: string }) {
  const { run, isPending } = useAdminAction()
  const [creating, setCreating] = useState(false)
  const [created, setCreated] = useState<{ name: string; code: string } | null>(null)
  const [form, setForm] = useState({ name: '', notes: '', code: '' })
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[] | undefined>>({})
  const [editing, setEditing] = useState<Buyer | null>(null)
  const [rotating, setRotating] = useState<Buyer | null>(null)
  const [rotateCode, setRotateCode] = useState('')
  const [rotated, setRotated] = useState<string | null>(null)
  const [revealed, setRevealed] = useState<Record<string, string>>({})

  async function submitCreate(e: FormEvent) {
    e.preventDefault()
    const r = await run('create', () => createBuyerAction({ name: form.name, notes: form.notes, code: form.code || null }))
    if (r.ok) {
      setCreated({ name: form.name, code: r.data.code })
      setForm({ name: '', notes: '', code: '' })
      setFieldErrors({})
    } else setFieldErrors(r.fieldErrors ?? {})
  }

  async function submitEdit(e: FormEvent) {
    e.preventDefault()
    if (!editing) return
    const r = await run('edit', () => updateBuyerAction(editing.id, { name: form.name, notes: form.notes }))
    if (r.ok) setEditing(null)
    else setFieldErrors(r.fieldErrors ?? {})
  }

  async function toggleReveal(b: Buyer) {
    if (revealed[b.id]) {
      setRevealed(({ [b.id]: _, ...rest }) => rest)
      return
    }
    const r = await run(`rev-${b.id}`, () => revealBuyerCodeAction(b.id), { refresh: false })
    if (r.ok) setRevealed((m) => ({ ...m, [b.id]: r.data.code }))
  }

  const active = buyers.filter((b) => b.isActive).length

  return (
    <>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <p className="text-[14px] text-taupe">
          {buyers.length} {buyers.length === 1 ? 'comprador' : 'compradores'}, {active} {active === 1 ? 'ativo' : 'ativos'}.
        </p>
        <Button
          onClick={() => {
            setForm({ name: '', notes: '', code: '' })
            setCreated(null)
            setFieldErrors({})
            setCreating(true)
          }}
        >
          <Plus className="h-4 w-4" aria-hidden />
          Cadastrar comprador
        </Button>
      </div>

      {buyers.length === 0 ? (
        <div className="border border-dashed border-sand px-6 py-14 text-center">
          <p className="font-serif text-3xl">Ninguém cadastrado ainda</p>
          <p className="mt-2 text-[15px] text-taupe">Cada pessoa recebe um código de 6 caracteres para marcar presentes e ver o endereço.</p>
        </div>
      ) : (
        <div className="overflow-x-auto border-y border-sand">
          <table className="w-full min-w-[640px] text-left text-[14px]">
            <thead className="text-[12px] text-stone">
              <tr className="border-b border-sand">
                <th className="py-2.5 pr-3 font-medium">Nome</th>
                <th className="py-2.5 pr-3 font-medium">Código</th>
                <th className="py-2.5 pr-3 text-right font-medium">Presentes</th>
                <th className="py-2.5 pr-3 font-medium">Status</th>
                <th className="py-2.5 text-right font-medium">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-sand">
              {buyers.map((b) => (
                <tr key={b.id} className={b.isActive ? '' : 'text-stone'}>
                  <td className="py-2.5 pr-3">
                    <p className="font-medium">{b.name}</p>
                    <p className="text-[12px] text-stone">desde {formatDate(b.createdAt)}{b.notes ? `, ${b.notes}` : ''}</p>
                  </td>
                  <td className="py-2.5 pr-3">
                    <span className="inline-flex items-center gap-1">
                      <span className="font-semibold tracking-[0.18em] tabular">{revealed[b.id] ?? `••••${b.codeHint}`}</span>
                      <button type="button" className={iconBtn} aria-label={revealed[b.id] ? 'Ocultar código' : 'Revelar código'} onClick={() => toggleReveal(b)}>
                        {revealed[b.id] ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                      {revealed[b.id] ? <CopyButton text={inviteText(b.name, revealed[b.id] ?? '', siteUrl)} label="Convite" copiedLabel="Copiado" className="min-h-8 px-2" /> : null}
                    </span>
                  </td>
                  <td className="py-2.5 pr-3 text-right tabular">{b.purchases}</td>
                  <td className="py-2.5 pr-3">{b.isActive ? <Badge tone="sage">Ativo</Badge> : <Badge tone="muted">Desativado</Badge>}</td>
                  <td className="py-2.5 text-right whitespace-nowrap">
                    <button
                      type="button"
                      className={iconBtn}
                      aria-label="Editar"
                      title="Editar"
                      onClick={() => {
                        setForm({ name: b.name, notes: b.notes ?? '', code: '' })
                        setFieldErrors({})
                        setEditing(b)
                      }}
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      className={iconBtn}
                      aria-label="Trocar ou revogar código"
                      title="Trocar código"
                      onClick={() => {
                        setRotateCode('')
                        setRotated(null)
                        setRotating(b)
                      }}
                    >
                      <KeyRound className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      className={iconBtn}
                      aria-label={b.isActive ? 'Desativar' : 'Reativar'}
                      title={b.isActive ? 'Desativar' : 'Reativar'}
                      disabled={isPending(`act-${b.id}`)}
                      onClick={() => run(`act-${b.id}`, () => setBuyerActiveAction(b.id, !b.isActive))}
                    >
                      {b.isActive ? <UserX className="h-4 w-4" /> : <UserCheck className="h-4 w-4" />}
                    </button>
                    <button
                      type="button"
                      className={iconBtn}
                      aria-label="Excluir"
                      title="Excluir"
                      onClick={() => {
                        if (window.confirm(`Excluir ${b.name}? Só é possível se a pessoa não tiver compras registradas.`)) {
                          void run(`del-${b.id}`, () => deleteBuyerAction(b.id))
                        }
                      }}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Dialog open={creating} onOpenChange={setCreating} title={created ? `Código de ${created.name}` : 'Cadastrar comprador'} size="sm">
        {created ? (
          <>
            <CodeReveal name={created.name} code={created.code} siteUrl={siteUrl} />
            <div className="mt-6 flex justify-end gap-2">
              <Button variant="ghost" onClick={() => setCreated(null)}>
                Cadastrar outra pessoa
              </Button>
              <Button onClick={() => setCreating(false)}>Concluir</Button>
            </div>
          </>
        ) : (
          <form onSubmit={submitCreate} className="flex flex-col gap-4" noValidate>
            <Field label="Nome" error={fieldErrors.name}>
              {(p) => <Input {...p} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} autoFocus />}
            </Field>
            <Field label="Observações (opcional)" hint="Só você vê.">
              {(p) => <Textarea {...p} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} className="min-h-16" />}
            </Field>
            <Field label="Código personalizado (opcional)" hint="Deixe em branco para gerar um aleatório. 6 caracteres, sem 0, 1, I, L e O.">
              {(p) => (
                <Input
                  {...p}
                  value={form.code}
                  maxLength={6}
                  onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
                  className="tracking-[0.25em] uppercase"
                  autoComplete="off"
                />
              )}
            </Field>
            <Button type="submit" loading={isPending('create')}>
              Cadastrar e gerar código
            </Button>
          </form>
        )}
      </Dialog>

      <Dialog open={Boolean(editing)} onOpenChange={(o) => !o && setEditing(null)} title="Editar comprador" size="sm">
        <form onSubmit={submitEdit} className="flex flex-col gap-4" noValidate>
          <Field label="Nome" error={fieldErrors.name}>
            {(p) => <Input {...p} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />}
          </Field>
          <Field label="Observações">
            {(p) => <Textarea {...p} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} className="min-h-16" />}
          </Field>
          <Button type="submit" loading={isPending('edit')}>
            Salvar
          </Button>
        </form>
      </Dialog>

      <Dialog open={Boolean(rotating)} onOpenChange={(o) => !o && setRotating(null)} title={`Trocar código de ${rotating?.name ?? ''}`} size="sm">
        {rotated && rotating ? (
          <>
            <CodeReveal name={rotating.name} code={rotated} siteUrl={siteUrl} />
            <Button className="mt-6 w-full" onClick={() => setRotating(null)}>
              Concluir
            </Button>
          </>
        ) : (
          <div className="flex flex-col gap-4">
            <Notice tone="ochre" title="O código atual deixa de funcionar na hora">
              Use para revogar um código vazado ou esquecido. As compras já registradas continuam vinculadas a esta pessoa.
            </Notice>
            <Field label="Novo código (opcional)" hint="Em branco gera um aleatório.">
              {(p) => (
                <Input {...p} value={rotateCode} maxLength={6} onChange={(e) => setRotateCode(e.target.value.toUpperCase())} className="tracking-[0.25em] uppercase" autoComplete="off" />
              )}
            </Field>
            <Button
              variant="danger"
              loading={isPending('rotate')}
              onClick={async () => {
                if (!rotating) return
                const r = await run('rotate', () => rotateBuyerCodeAction(rotating.id, rotateCode || null))
                if (r.ok) {
                  setRotated(r.data.code)
                  setRevealed(({ [rotating.id]: _, ...rest }) => rest)
                }
              }}
            >
              Gerar novo código
            </Button>
          </div>
        )}
      </Dialog>
    </>
  )
}
