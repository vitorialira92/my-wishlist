'use client'

import { useState, type FormEvent } from 'react'
import { ArrowDown, ArrowUp, Check, Pencil, Plus, Trash2, X } from 'lucide-react'
import type { Category } from '@/types/domain'
import { useAdminAction } from '@/hooks/use-admin-action'
import { Button } from '@/components/ui/button'
import { Field, Input, Select } from '@/components/ui/field'
import { Dialog } from '@/components/ui/dialog'
import { Notice } from '@/components/ui/misc'
import {
  createCategoryAction,
  createSubcategoryAction,
  deleteCategoryAction,
  deleteSubcategoryAction,
  moveCategoryAction,
  moveSubcategoryAction,
  renameCategoryAction,
  renameSubcategoryAction,
} from '../actions/categories'

const iconBtn =
  'inline-flex h-9 w-9 items-center justify-center rounded-xs text-taupe hover:bg-linen hover:text-espresso disabled:opacity-35 disabled:hover:bg-transparent'

function InlineName({
  value,
  onSave,
  className,
}: {
  value: string
  onSave: (name: string) => Promise<boolean>
  className?: string
}) {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(value)
  if (!editing) {
    return (
      <span className="flex min-w-0 items-center gap-1">
        <span className={className}>{value}</span>
        <button type="button" className={iconBtn} aria-label={`Renomear ${value}`} title="Renomear" onClick={() => setEditing(true)}>
          <Pencil className="h-3.5 w-3.5" />
        </button>
      </span>
    )
  }
  return (
    <form
      className="flex min-w-0 flex-1 items-center gap-1"
      onSubmit={async (e) => {
        e.preventDefault()
        if (await onSave(draft)) setEditing(false)
      }}
    >
      <Input value={draft} onChange={(e) => setDraft(e.target.value)} aria-label="Novo nome" autoFocus className="min-h-9 py-1.5" />
      <button type="submit" className={iconBtn} aria-label="Salvar nome">
        <Check className="h-4 w-4" />
      </button>
      <button
        type="button"
        className={iconBtn}
        aria-label="Cancelar"
        onClick={() => {
          setDraft(value)
          setEditing(false)
        }}
      >
        <X className="h-4 w-4" />
      </button>
    </form>
  )
}

function AddForm({ placeholder, label, onAdd }: { placeholder: string; label: string; onAdd: (name: string) => Promise<boolean> }) {
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)
  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!name.trim()) return
    setBusy(true)
    if (await onAdd(name)) setName('')
    setBusy(false)
  }
  return (
    <form onSubmit={submit} className="flex gap-2">
      <Input value={name} onChange={(e) => setName(e.target.value)} placeholder={placeholder} aria-label={label} className="min-h-10 py-2" />
      <Button type="submit" variant="secondary" size="sm" loading={busy} className="min-h-10 shrink-0">
        <Plus className="h-4 w-4" aria-hidden />
        {label}
      </Button>
    </form>
  )
}

export function CategoryManager({ categories, counts }: { categories: Category[]; counts: Record<string, number> }) {
  const { run, isPending } = useAdminAction()
  const [deleting, setDeleting] = useState<Category | null>(null)
  const [reassignTo, setReassignTo] = useState('')
  const [confirmMove, setConfirmMove] = useState(false)

  const deletingCount = deleting ? (counts[deleting.id] ?? 0) : 0

  return (
    <>
      <div className="mb-6 max-w-md">
        <AddForm placeholder="Nome da nova categoria" label="Criar categoria" onAdd={async (n) => (await run('new', () => createCategoryAction(n))).ok} />
      </div>

      {categories.length === 0 ? (
        <p className="text-[15px] text-taupe">Nenhuma categoria. Crie a primeira acima.</p>
      ) : (
        <ul className="divide-y divide-sand border-y border-sand">
          {categories.map((c, i) => (
            <li key={c.id} className="py-4">
              <div className="flex flex-wrap items-center gap-2">
                <div className="flex min-w-0 flex-1 items-center gap-2">
                  <InlineName
                    value={c.name}
                    className="font-serif text-[22px]"
                    onSave={async (n) => (await run(`rn-${c.id}`, () => renameCategoryAction(c.id, n))).ok}
                  />
                  <span className="text-[13px] text-stone tabular">
                    {counts[c.id] ?? 0} {(counts[c.id] ?? 0) === 1 ? 'produto' : 'produtos'}
                  </span>
                </div>
                <div className="flex items-center">
                  <button type="button" className={iconBtn} aria-label="Mover para cima" disabled={i === 0 || isPending(`mv-${c.id}`)} onClick={() => run(`mv-${c.id}`, () => moveCategoryAction(c.id, 'up'))}>
                    <ArrowUp className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    className={iconBtn}
                    aria-label="Mover para baixo"
                    disabled={i === categories.length - 1 || isPending(`mv-${c.id}`)}
                    onClick={() => run(`mv-${c.id}`, () => moveCategoryAction(c.id, 'down'))}
                  >
                    <ArrowDown className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    className={iconBtn}
                    aria-label={`Excluir ${c.name}`}
                    onClick={() => {
                      setDeleting(c)
                      setReassignTo('')
                      setConfirmMove(false)
                    }}
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="mt-2 ml-1 border-l border-sand pl-4">
                {c.subcategories.length > 0 ? (
                  <ul className="mb-2">
                    {c.subcategories.map((s, j) => (
                      <li key={s.id} className="flex flex-wrap items-center gap-1">
                        <div className="min-w-0 flex-1">
                          <InlineName value={s.name} className="text-[15px]" onSave={async (n) => (await run(`rs-${s.id}`, () => renameSubcategoryAction(s.id, n))).ok} />
                        </div>
                        <button type="button" className={iconBtn} aria-label="Mover para cima" disabled={j === 0} onClick={() => run(`ms-${s.id}`, () => moveSubcategoryAction(s.id, 'up'))}>
                          <ArrowUp className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          className={iconBtn}
                          aria-label="Mover para baixo"
                          disabled={j === c.subcategories.length - 1}
                          onClick={() => run(`ms-${s.id}`, () => moveSubcategoryAction(s.id, 'down'))}
                        >
                          <ArrowDown className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          className={iconBtn}
                          aria-label={`Excluir subcategoria ${s.name}`}
                          onClick={() => {
                            if (window.confirm(`Excluir a subcategoria “${s.name}”? Os produtos dela continuam na categoria ${c.name}.`)) {
                              void run(`ds-${s.id}`, () => deleteSubcategoryAction(s.id))
                            }
                          }}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </li>
                    ))}
                  </ul>
                ) : null}
                <div className="max-w-md">
                  <AddForm
                    placeholder={`Nova subcategoria em ${c.name}`}
                    label="Adicionar"
                    onAdd={async (n) => (await run(`ns-${c.id}`, () => createSubcategoryAction(c.id, n))).ok}
                  />
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}

      <Dialog open={Boolean(deleting)} onOpenChange={(o) => !o && setDeleting(null)} title={`Excluir “${deleting?.name ?? ''}”?`} size="sm">
        {deletingCount > 0 ? (
          <div className="flex flex-col gap-4">
            <Notice tone="ochre" title={`${deletingCount} ${deletingCount === 1 ? 'produto usa' : 'produtos usam'} esta categoria`}>
              Escolha para onde eles vão antes de excluir. As subcategorias desta categoria serão apagadas.
            </Notice>
            <Field label="Mover os produtos para">
              {(p) => (
                <Select {...p} value={reassignTo} onChange={(e) => setReassignTo(e.target.value)}>
                  <option value="">Deixar sem categoria</option>
                  {categories
                    .filter((c) => c.id !== deleting?.id)
                    .map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                </Select>
              )}
            </Field>
            <label className="flex items-start gap-3 text-[14px]">
              <input type="checkbox" checked={confirmMove} onChange={(e) => setConfirmMove(e.target.checked)} className="mt-0.5 h-5 w-5 accent-wine" />
              Entendi que os produtos serão reatribuídos e a categoria será excluída.
            </label>
          </div>
        ) : (
          <p className="text-[15px]">Nenhum produto usa esta categoria. As subcategorias dela também serão excluídas.</p>
        )}
        <div className="mt-6 flex justify-end gap-2">
          <Button variant="ghost" onClick={() => setDeleting(null)}>
            Cancelar
          </Button>
          <Button
            variant="danger"
            disabled={deletingCount > 0 && !confirmMove}
            loading={isPending('del')}
            onClick={async () => {
              if (!deleting) return
              const r = await run('del', () => deleteCategoryAction(deleting.id, reassignTo || null))
              if (r.ok) setDeleting(null)
            }}
          >
            Excluir categoria
          </Button>
        </div>
      </Dialog>
    </>
  )
}
