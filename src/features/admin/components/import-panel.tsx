'use client'

import { useState } from 'react'
import { FileUp } from 'lucide-react'
import { toast } from 'sonner'
import type { ImportPreview } from '@/lib/import-preview'
import { useAdminAction } from '@/hooks/use-admin-action'
import { formatBRL } from '@/lib/format'
import { Button } from '@/components/ui/button'
import { Badge, Notice } from '@/components/ui/misc'
import { applyImportAction, previewImportAction } from '../actions/misc'

export function ImportPanel() {
  const { run, isPending } = useAdminAction()
  const [fileName, setFileName] = useState<string | null>(null)
  const [text, setText] = useState<string | null>(null)
  const [preview, setPreview] = useState<ImportPreview | null>(null)
  const [mode, setMode] = useState<'skip_duplicates' | 'update_duplicates'>('skip_duplicates')
  const [confirmed, setConfirmed] = useState(false)

  async function onFile(file: File | undefined) {
    setPreview(null)
    setConfirmed(false)
    if (!file) return
    if (file.size > 2_000_000) {
      setFileName(null)
      setText(null)
      toast.error('Arquivo grande demais (máx. 2 MB).')
      return
    }
    const content = await file.text()
    setFileName(file.name)
    setText(content)
    const r = await run('preview', () => previewImportAction(content), { success: false, refresh: false })
    if (r.ok) setPreview(r.data)
  }

  function reset() {
    setFileName(null)
    setText(null)
    setPreview(null)
    setConfirmed(false)
  }

  const s = preview?.summary
  const blocked = !preview || preview.fileErrors.length > 0 || (s?.invalid ?? 0) > 0
  const willCreate = s ? s.valid - s.duplicates : 0

  return (
    <div className="flex flex-col gap-4">
      <p className="text-[14px] text-taupe">
        Colunas aceitas: <strong>nome</strong> (obrigatória), lista (nome de uma lista privada; vazia = lista principal), descricao, categoria, subcategoria, imagem, preco_referencia, status, links (vários separados por “|”). O
        CSV exportado em “Produtos” serve de modelo.
      </p>
      <label className="flex min-h-24 cursor-pointer flex-col items-center justify-center gap-2 rounded-xs border border-dashed border-stone/60 bg-white/40 px-4 py-6 text-center hover:border-espresso">
        <FileUp className="h-6 w-6 text-taupe" aria-hidden />
        <span className="text-[14px] font-medium">{fileName ?? 'Escolher arquivo CSV'}</span>
        <span className="text-[12px] text-stone">Nada é gravado antes da sua confirmação.</span>
        <input type="file" accept=".csv,text/csv" className="sr-only" onChange={(e) => {
            const file = e.target.files?.[0]
            // limpa o valor para permitir reenviar o mesmo arquivo depois de corrigido
            e.target.value = ''
            void onFile(file)
          }} />
      </label>

      {isPending('preview') ? <p className="text-[14px] text-taupe">Validando o arquivo…</p> : null}

      {preview && s ? (
        <div className="flex flex-col gap-4">
          {preview.fileErrors.length > 0 ? (
            <Notice tone="wine" title="O arquivo não pode ser importado">
              <ul className="list-disc pl-4">
                {preview.fileErrors.map((e) => (
                  <li key={e}>{e}</li>
                ))}
              </ul>
            </Notice>
          ) : null}

          <div className="flex flex-wrap gap-2 text-[13px]">
            <Badge>{s.total} linhas</Badge>
            <Badge tone="sage">{s.valid} válidas</Badge>
            {s.invalid ? <Badge tone="wine">{s.invalid} com erro</Badge> : null}
            {s.duplicates ? <Badge tone="ochre">{s.duplicates} já existem</Badge> : null}
            {s.newCategories.length ? <Badge>Novas categorias: {s.newCategories.join(', ')}</Badge> : null}
          </div>

          <div className="max-h-80 overflow-auto border-y border-sand">
            <table className="w-full min-w-[560px] text-left text-[13px]">
              <thead className="sticky top-0 bg-ivory text-[12px] text-stone">
                <tr>
                  <th className="py-2 pr-2 font-medium">Linha</th>
                  <th className="py-2 pr-2 font-medium">Nome</th>
                  <th className="py-2 pr-2 font-medium">Categoria</th>
                  <th className="py-2 pr-2 font-medium">Preço</th>
                  <th className="py-2 font-medium">Situação</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-sand">
                {preview.rows.map((r) => (
                  <tr key={r.line} className={r.ok ? '' : 'bg-wine-tint/50'}>
                    <td className="py-1.5 pr-2 tabular">{r.line}</td>
                    <td className="py-1.5 pr-2">{r.data?.name ?? '—'}</td>
                    <td className="py-1.5 pr-2">{[r.data?.category, r.data?.subcategory].filter(Boolean).join(' / ') || '—'}</td>
                    <td className="py-1.5 pr-2 tabular">{r.data?.reference_price != null ? formatBRL(r.data.reference_price) : '—'}</td>
                    <td className="py-1.5">
                      {!r.ok ? <span className="text-wine">{r.errors.join('; ')}</span> : r.duplicateOf ? <span className="text-ochre">Já existe</span> : <span className="text-sage">Novo</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {!blocked ? (
            <div className="flex flex-col gap-3 rounded-xs border border-sand bg-white/50 p-4">
              {s.duplicates > 0 ? (
                <fieldset className="flex flex-col gap-1 text-[14px]">
                  <legend className="mb-1 font-medium">Produtos com o mesmo nome de um já cadastrado</legend>
                  <label className="flex items-center gap-2">
                    <input type="radio" checked={mode === 'skip_duplicates'} onChange={() => setMode('skip_duplicates')} className="accent-wine" />
                    Ignorar (recomendado)
                  </label>
                  <label className="flex items-center gap-2">
                    <input type="radio" checked={mode === 'update_duplicates'} onChange={() => setMode('update_duplicates')} className="accent-wine" />
                    Atualizar os existentes com os dados do arquivo (links existentes são mantidos)
                  </label>
                </fieldset>
              ) : null}
              <label className="flex items-start gap-2 text-[14px]">
                <input type="checkbox" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} className="mt-0.5 h-4 w-4 accent-wine" />
                Confirmo: criar {willCreate} produto(s)
                {s.duplicates ? (mode === 'update_duplicates' ? ` e atualizar ${s.duplicates}` : ` e ignorar ${s.duplicates}`) : ''}.
              </label>
              <div className="flex gap-2">
                <Button
                  disabled={!confirmed}
                  loading={isPending('apply')}
                  onClick={async () => {
                    if (!text) return
                    const r = await run('apply', () => applyImportAction(text, mode), { success: false })
                    if (r.ok) {
                                      toast.success(`Importação concluída: ${r.data.created} criado(s), ${r.data.updated} atualizado(s), ${r.data.skipped} ignorado(s).`)
                      reset()
                    }
                  }}
                >
                  Importar produtos
                </Button>
                <Button variant="ghost" onClick={reset}>
                  Cancelar
                </Button>
              </div>
            </div>
          ) : (s?.invalid ?? 0) > 0 ? (
            <p className="text-[14px] text-wine">Corrija as linhas marcadas no arquivo e envie de novo.</p>
          ) : null}
        </div>
      ) : null}
    </div>
  )
}
