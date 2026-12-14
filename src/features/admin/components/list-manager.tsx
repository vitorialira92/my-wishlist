'use client'

import Link from 'next/link'
import { useState, type FormEvent } from 'react'
import { ExternalLink, KeyRound, LockKeyhole, Pencil, Plus, Power, Trash2 } from 'lucide-react'
import type { PrivateListSummary } from '@/types/domain'
import { useAdminAction } from '@/hooks/use-admin-action'
import { Button } from '@/components/ui/button'
import { Field, Input, Textarea } from '@/components/ui/field'
import { Dialog } from '@/components/ui/dialog'
import { Badge, CopyButton, Notice } from '@/components/ui/misc'
import { createListAction, deleteListAction, setListActiveAction, setListPasswordAction, updateListAction } from '../actions/lists'

const iconBtn = 'inline-flex h-9 w-9 items-center justify-center rounded-xs text-taupe hover:bg-linen hover:text-espresso disabled:opacity-35'

interface TextsForm {
  name: string
  title: string
  subtitle: string
  occasion: string
  intro: string
  slug: string
}

const EMPTY: TextsForm = { name: '', title: 'My Wishlist', subtitle: '', occasion: 'Birthday & Christmas Wishlist', intro: '', slug: '' }

function TextsFields({
  form,
  setForm,
  errors,
  slugHint,
}: {
  form: TextsForm
  setForm: (f: TextsForm) => void
  errors: Record<string, string[] | undefined>
  slugHint: string
}) {
  return (
    <>
      <Field label="Nome interno" hint="Só você vê. Ex.: Família, Amigas da faculdade." error={errors.name}>
        {(p) => <Input {...p} value={form.name} maxLength={80} onChange={(e) => setForm({ ...form, name: e.target.value })} />}
      </Field>
      <Field label="Título da página" error={errors.title}>
        {(p) => <Input {...p} value={form.title} maxLength={80} onChange={(e) => setForm({ ...form, title: e.target.value })} />}
      </Field>
      <Field label="Subtítulo" error={errors.subtitle}>
        {(p) => <Input {...p} value={form.subtitle} maxLength={160} onChange={(e) => setForm({ ...form, subtitle: e.target.value })} />}
      </Field>
      <Field label="Ocasião" hint="Aparece no topo, acima do título." error={errors.occasion}>
        {(p) => <Input {...p} value={form.occasion} maxLength={80} onChange={(e) => setForm({ ...form, occasion: e.target.value })} />}
      </Field>
      <Field label="Texto de apresentação" error={errors.intro}>
        {(p) => <Textarea {...p} value={form.intro} maxLength={800} onChange={(e) => setForm({ ...form, intro: e.target.value })} className="min-h-20" />}
      </Field>
      <Field label="Endereço da lista (opcional)" hint={slugHint} error={errors.slug}>
        {(p) => (
          <Input
            {...p}
            value={form.slug}
            maxLength={60}
            autoComplete="off"
            placeholder="gerado automaticamente"
            onChange={(e) => setForm({ ...form, slug: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '') })}
          />
        )}
      </Field>
    </>
  )
}

function inviteText(url: string, password: string, title: string) {
  return `Oi! Esta é a minha lista de presentes "${title}": ${url}\nA senha para abrir é: ${password}`
}

export function ListManager({ lists, siteUrl }: { lists: PrivateListSummary[]; siteUrl: string }) {
  const { run, isPending } = useAdminAction()
  const [creating, setCreating] = useState(false)
  const [created, setCreated] = useState<{ url: string; password: string; title: string } | null>(null)
  const [form, setForm] = useState<TextsForm>(EMPTY)
  const [password, setPassword] = useState('')
  const [password2, setPassword2] = useState('')
  const [errors, setErrors] = useState<Record<string, string[] | undefined>>({})
  const [editing, setEditing] = useState<PrivateListSummary | null>(null)
  const [changingPassword, setChangingPassword] = useState<PrivateListSummary | null>(null)
  const [deleting, setDeleting] = useState<PrivateListSummary | null>(null)

  const urlOf = (slug: string) => `${siteUrl}/private-list/${slug}`

  function resetPasswordFields() {
    setPassword('')
    setPassword2('')
  }

  async function submitCreate(e: FormEvent) {
    e.preventDefault()
    if (password !== password2) return setErrors({ password2: ['As senhas não são iguais.'] })
    const r = await run('create', () => createListAction({ ...form, password }))
    if (!r.ok) return setErrors(r.fieldErrors ?? {})
    setErrors({})
    setCreated({ url: urlOf(r.data.slug), password, title: form.title })
    resetPasswordFields()
  }

  async function submitEdit(e: FormEvent) {
    e.preventDefault()
    if (!editing) return
    const r = await run('edit', () => updateListAction(editing.id, form))
    if (!r.ok) return setErrors(r.fieldErrors ?? {})
    setEditing(null)
  }

  async function submitPassword(e: FormEvent) {
    e.preventDefault()
    if (!changingPassword) return
    if (password !== password2) return setErrors({ password2: ['As senhas não são iguais.'] })
    const r = await run('password', () => setListPasswordAction(changingPassword.id, { password }))
    if (!r.ok) return setErrors(r.fieldErrors ?? {})
    setChangingPassword(null)
    resetPasswordFields()
  }

  return (
    <>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <p className="text-[14px] text-taupe">
          {lists.length === 0 ? 'Nenhuma lista privada ainda.' : `${lists.length} ${lists.length === 1 ? 'lista privada' : 'listas privadas'}.`}{' '}
          Para pôr um presente numa lista, escolha a lista no cadastro do produto.
        </p>
        <Button
          onClick={() => {
            setForm(EMPTY)
            resetPasswordFields()
            setErrors({})
            setCreated(null)
            setCreating(true)
          }}
        >
          <Plus className="h-4 w-4" aria-hidden />
          Nova lista privada
        </Button>
      </div>

      {lists.length === 0 ? (
        <div className="border border-dashed border-sand px-6 py-14 text-center">
          <LockKeyhole className="mx-auto h-6 w-6 text-stone" aria-hidden />
          <p className="mt-3 font-serif text-3xl">Nenhuma lista privada</p>
          <p className="mx-auto mt-2 max-w-md text-[15px] text-taupe">
            Crie uma lista com endereço e senha próprios. A lista principal continua igual, aberta para quem tem o link.
          </p>
        </div>
      ) : (
        <ul className="divide-y divide-sand border-y border-sand">
          {lists.map((l) => (
            <li key={l.id} className="flex flex-col gap-3 py-4 lg:flex-row lg:items-center">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-serif text-[22px] leading-tight">{l.name}</span>
                  {l.isActive ? <Badge tone="sage">Ativa</Badge> : <Badge tone="muted">Desativada</Badge>}
                </div>
                <p className="mt-0.5 text-[13px] text-taupe">
                  Título: {l.title}. {l.products} {l.products === 1 ? 'produto' : 'produtos'}, {l.purchased} {l.purchased === 1 ? 'comprado' : 'comprados'}
                </p>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <code className="rounded-xs bg-linen px-2 py-1 text-[12px] break-all">{urlOf(l.slug)}</code>
                  <CopyButton text={urlOf(l.slug)} label="Copiar link" copiedLabel="Link copiado" className="min-h-8 px-2" />
                  <Link
                    href={`/admin/produtos?lista=${l.id}`}
                    className="inline-flex min-h-8 items-center px-2 text-[13px] font-medium underline decoration-sand underline-offset-4 hover:decoration-espresso"
                  >
                    Ver produtos
                  </Link>
                  {l.isActive ? (
                    <a
                      href={urlOf(l.slug)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-8 items-center gap-1 px-2 text-[13px] font-medium underline decoration-sand underline-offset-4 hover:decoration-espresso"
                    >
                      Abrir <ExternalLink className="h-3 w-3" aria-hidden />
                    </a>
                  ) : null}
                </div>
              </div>
              <div className="-ml-2 flex items-center lg:ml-0">
                <button
                  type="button"
                  className={iconBtn}
                  aria-label={`Editar ${l.name}`}
                  title="Editar textos e endereço"
                  onClick={() => {
                    setForm({ name: l.name, title: l.title, subtitle: l.subtitle, occasion: l.occasion, intro: l.intro, slug: l.slug })
                    setErrors({})
                    setEditing(l)
                  }}
                >
                  <Pencil className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  className={iconBtn}
                  aria-label={`Trocar senha de ${l.name}`}
                  title="Trocar senha"
                  onClick={() => {
                    resetPasswordFields()
                    setErrors({})
                    setChangingPassword(l)
                  }}
                >
                  <KeyRound className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  className={iconBtn}
                  aria-label={l.isActive ? `Desativar ${l.name}` : `Reativar ${l.name}`}
                  title={l.isActive ? 'Desativar (o link para de funcionar)' : 'Reativar'}
                  disabled={isPending(`act-${l.id}`)}
                  onClick={() => run(`act-${l.id}`, () => setListActiveAction(l.id, !l.isActive))}
                >
                  <Power className="h-4 w-4" />
                </button>
                <button type="button" className={iconBtn} aria-label={`Excluir ${l.name}`} title="Excluir" onClick={() => setDeleting(l)}>
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <Dialog open={creating} onOpenChange={setCreating} title={created ? 'Lista criada' : 'Nova lista privada'} size="md">
        {created ? (
          <div className="flex flex-col gap-4">
            <p className="text-[15px]">Envie o link e a senha para quem pode ver esta lista:</p>
            <code className="rounded-xs border border-sand bg-white/70 px-3 py-3 text-[14px] break-all">{created.url}</code>
            <div className="flex flex-wrap gap-2">
              <CopyButton text={created.url} label="Copiar link" copiedLabel="Link copiado" />
              <CopyButton text={inviteText(created.url, created.password, created.title)} label="Copiar convite com a senha" copiedLabel="Convite copiado" />
            </div>
            <Notice tone="neutral">
              A senha não fica visível depois que você fecha esta janela. Se esquecer, é só criar uma nova em “Trocar senha”.
            </Notice>
            <Button onClick={() => setCreating(false)} className="self-end">
              Concluir
            </Button>
          </div>
        ) : (
          <form onSubmit={submitCreate} className="flex flex-col gap-4" noValidate>
            <TextsFields form={form} setForm={setForm} errors={errors} slugHint="Fica no fim do link: /private-list/endereco. Em branco, gera um difícil de adivinhar." />
            <div className="grid gap-4 border-t border-sand pt-4 sm:grid-cols-2">
              <Field label="Senha" hint="Mínimo de 6 caracteres." error={errors.password}>
                {(p) => <Input {...p} type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" />}
              </Field>
              <Field label="Repita a senha" error={errors.password2}>
                {(p) => <Input {...p} type="password" value={password2} onChange={(e) => setPassword2(e.target.value)} autoComplete="new-password" />}
              </Field>
            </div>
            <Button type="submit" loading={isPending('create')}>
              Criar lista
            </Button>
          </form>
        )}
      </Dialog>

      <Dialog open={Boolean(editing)} onOpenChange={(o) => !o && setEditing(null)} title={`Editar “${editing?.name ?? ''}”`} size="md">
        <form onSubmit={submitEdit} className="flex flex-col gap-4" noValidate>
          <TextsFields form={form} setForm={setForm} errors={errors} slugHint="Se mudar o endereço, o link antigo para de funcionar." />
          <Button type="submit" loading={isPending('edit')}>
            Salvar
          </Button>
        </form>
      </Dialog>

      <Dialog
        open={Boolean(changingPassword)}
        onOpenChange={(o) => !o && setChangingPassword(null)}
        title={`Trocar senha de “${changingPassword?.name ?? ''}”`}
        size="sm"
      >
        <form onSubmit={submitPassword} className="flex flex-col gap-4" noValidate>
          <Notice tone="ochre">Quem já tinha aberto a lista vai precisar digitar a senha nova.</Notice>
          <Field label="Nova senha" hint="Mínimo de 6 caracteres." error={errors.password}>
            {(p) => <Input {...p} type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" />}
          </Field>
          <Field label="Repita a nova senha" error={errors.password2}>
            {(p) => <Input {...p} type="password" value={password2} onChange={(e) => setPassword2(e.target.value)} autoComplete="new-password" />}
          </Field>
          <Button type="submit" loading={isPending('password')}>
            Trocar senha
          </Button>
        </form>
      </Dialog>

      <Dialog open={Boolean(deleting)} onOpenChange={(o) => !o && setDeleting(null)} title={`Excluir “${deleting?.name ?? ''}”?`} size="sm">
        {deleting && deleting.products > 0 ? (
          <Notice tone="ochre" title={`Esta lista tem ${deleting.products} ${deleting.products === 1 ? 'produto' : 'produtos'}`}>
            Mova os produtos para outra lista (no cadastro de cada um) ou exclua-os antes. Se quiser só tirar o acesso, use “Desativar”.
          </Notice>
        ) : (
          <p className="text-[15px]">O link deixa de existir. Essa ação não pode ser desfeita.</p>
        )}
        <div className="mt-6 flex justify-end gap-2">
          <Button variant="ghost" onClick={() => setDeleting(null)}>
            Cancelar
          </Button>
          <Button
            variant="danger"
            disabled={Boolean(deleting && deleting.products > 0)}
            loading={isPending('delete')}
            onClick={async () => {
              if (!deleting) return
              const r = await run('delete', () => deleteListAction(deleting.id))
              if (r.ok) setDeleting(null)
            }}
          >
            Excluir lista
          </Button>
        </div>
      </Dialog>
    </>
  )
}
