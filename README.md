# My Wishlist

Wishlist pessoal para aniversário e Natal, com visual editorial, reservas sem duplicidade, códigos individuais para compradores e painel administrativo.

- **Visitantes** navegam, buscam e filtram os presentes.
- **Compradores cadastrados** usam um código de 6 caracteres para marcar um presente como comprado e ver o endereço de entrega.
- **A administradora** gerencia produtos, categorias, compradores, compras, endereço, preços, listas privadas e backups em `/admin`.
- **Listas privadas** ficam em `/private-list/<endereço>` e só abrem com senha. A lista principal continua aberta para quem tem o link.

Stack: Next.js 16 (App Router) · TypeScript strict · Tailwind CSS 4 · Supabase (Postgres) · Vercel · Zod · Lucide · Radix Dialog · Vitest.

---

## Sumário

1. [Como funciona a segurança](#1-como-funciona-a-segurança)
2. [Rodar localmente](#2-rodar-localmente)
3. [Configurar o Supabase](#3-configurar-o-supabase)
4. [Deploy na Vercel](#4-deploy-na-vercel)
5. [Acesso administrativo e compradores](#5-acesso-administrativo-e-compradores)
   - [Listas privadas](#listas-privadas)
6. [Preços](#6-preços)
7. [Backup, exportação e importação](#7-backup-exportação-e-importação)
8. [Variáveis de ambiente](#8-variáveis-de-ambiente)
9. [Estrutura do projeto](#9-estrutura-do-projeto)
10. [Testes e verificação](#10-testes-e-verificação)
11. [Manutenção e solução de problemas](#11-manutenção-e-solução-de-problemas)

---

## 1. Como funciona a segurança

| Tema | Como foi resolvido |
| --- | --- |
| Acesso ao banco | Todas as tabelas têm RLS ativo e **nenhum** privilégio para `anon`/`authenticated`. Só o servidor (service role) lê e grava. O navegador nunca fala direto com o Supabase. |
| Duplicidade de compra | Função SQL `reserve_product` trava a linha do produto (`FOR UPDATE`) e um **índice único parcial** garante no máximo uma reserva ativa por produto, mesmo com cliques simultâneos. |
| Códigos dos compradores | Guardados como HMAC-SHA256 (para busca) + cópia cifrada AES-256-GCM (para você poder revelar no painel). Nunca em texto puro. |
| Força bruta | Rate limit persistente no banco (vale entre instâncias serverless): 8 erros em 15 min por IP bloqueiam por 30 min; limite global adicional. Login admin: 5 erros bloqueiam por 1 h. |
| Admin | Código em variável de ambiente, comparação em tempo constante, sessão JWT em cookie HttpOnly. Trocar o código derruba todas as sessões. Proxy + verificação em cada página, ação e rota. |
| Privacidade | A página e a API públicas não contêm nomes de compradores, códigos nem endereço. O endereço só aparece após validar um código ativo. |
| CSRF | Server Actions do Next verificam origem; rotas públicas POST recusam origem diferente. |

---

## 2. Rodar localmente

Requisitos: Node.js 20.9+ (recomendado 22) e um projeto Supabase (o free tier basta).

```bash
npm install
cp .env.example .env.local
npm run secrets:generate     # copie as 4 linhas geradas para o .env.local
```

Preencha também `SUPABASE_URL` e `SUPABASE_SERVICE_ROLE_KEY` (seção 3) e rode as migrations. Depois:

```bash
npm run dev                  # http://localhost:3000  e  http://localhost:3000/admin
npm run build && npm start   # build de produção local
npm run check                # typecheck + lint + testes + build
```

---

## 3. Configurar o Supabase

1. Crie um projeto em [supabase.com](https://supabase.com) (região São Paulo, se disponível). Guarde a senha do banco.
2. Em **Project Settings › API**: copie a **Project URL** para `SUPABASE_URL` e a chave secreta do servidor (`service_role`, ou a nova **Secret key** `sb_secret_...`) para `SUPABASE_SERVICE_ROLE_KEY`.
   - Deixe a **Data API** ligada com o schema `public` exposto (padrão).
   - Nunca coloque essa chave em variáveis `NEXT_PUBLIC_*`.
3. Rode as migrations, **em ordem**. Escolha uma forma:
   - **SQL Editor (mais simples):** cole e execute, nesta ordem, `20261210000000_init.sql`, `20261210000100_seed.sql`, `20261211000000_manual_prices.sql` e `20261214000000_private_lists.sql` (todos em `supabase/migrations/`).
   - **Supabase CLI:** pegue a connection string em **Project Settings › Database** (modo *Session pooler*) e rode:
     ```bash
     npx supabase@latest db push --db-url "postgresql://postgres.<ref>:<SENHA>@aws-0-<regiao>.pooler.supabase.com:5432/postgres"
     ```
4. Confira: em **Table Editor** devem aparecer 12 tabelas, todas com o selo **RLS enabled**, e 5 categorias iniciais.

O seed cria apenas a linha de configurações, o endereço vazio e categorias de exemplo (editáveis ou removíveis no painel).

---

## 4. Deploy na Vercel

1. Suba o código para o GitHub (comandos no fim desta seção).
2. Em [vercel.com/new](https://vercel.com/new), importe o repositório. O framework é detectado como Next.js; não mude os comandos de build.
3. Em **Settings › Environment Variables**, cadastre para *Production* (e *Preview*, se quiser): `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `ADMIN_ACCESS_CODE`, `SESSION_SECRET`, `CODE_ENCRYPTION_KEY` e `NEXT_PUBLIC_SITE_URL` (ex.: `https://minha-wishlist.vercel.app`).
   - Alternativa: a integração oficial Supabase ↔ Vercel cria `SUPABASE_URL` e `SUPABASE_SERVICE_ROLE_KEY` automaticamente.
4. Clique em **Deploy**. Depois de mudar qualquer variável, use **Deployments › … › Redeploy**.
5. Teste em produção:
   - `https://SEU-SITE/api/health` deve responder `{"ok":true,"status":"ok","database":"ok"}`.
   - Entre em `/admin`, cadastre um produto, um comprador e o endereço.
   - Numa janela anônima, marque o presente com o código do comprador e confira que ele aparece como “Já presenteado”.
   - Desfaça a compra em **Admin › Compras**.

```bash
git init
git add .
git commit -m "My Wishlist: versão inicial"
git branch -M main
git remote add origin https://github.com/SEU-USUARIO/my-wishlist.git
git push -u origin main
```

---

## 5. Acesso administrativo e compradores

**Entrar:** `/admin` com o valor de `ADMIN_ACCESS_CODE`.

**Trocar o código administrativo:** gere um novo (`node scripts/generate-secrets.mjs --admin`), substitua `ADMIN_ACCESS_CODE` na Vercel e faça *Redeploy*. Todas as sessões abertas caem automaticamente. Localmente, altere o `.env.local` e reinicie o servidor.

**Esqueci o código:** ele não fica no banco. Defina um novo na Vercel e reimplante. Se o acesso foi bloqueado por tentativas erradas, espere 1 hora ou rode no SQL Editor: `delete from rate_limits where key like 'admin:%';`

**Compradores** (Admin › Compradores):
- **Cadastrar comprador** gera um código aleatório de 6 caracteres (sem 0, 1, I, L, O) ou aceita um personalizado. O código aparece na hora, com botões para copiar o código ou uma mensagem-convite pronta.
- **Revelar** (ícone de olho) mostra o código completo quando você precisar reenviar.
- **Trocar código** (ícone de chave) revoga o código atual imediatamente e gera outro; compras anteriores continuam vinculadas à pessoa.
- **Desativar** impede reservas e acesso ao endereço sem apagar o histórico.
- **Excluir** só é permitido para quem não tem compras; caso contrário, desative.

**Compras** (Admin › Compras): mostra produto, comprador, data e links. **Desfazer** pede confirmação e motivo opcional, devolve o presente à vitrine e registra a ação na auditoria. O comprador não consegue desfazer sozinho.

### Listas privadas

Em **Admin › Listas privadas**:
- **Nova lista privada:** nome interno, textos da página (título, subtítulo, ocasião, apresentação), endereço opcional e senha (mínimo 6 caracteres). Sem endereço escolhido, o sistema gera um difícil de adivinhar, como `/private-list/k7m2p9x4qahd`. Ao criar, aparecem botões para copiar o link e um convite com a senha.
- **Pôr presentes na lista:** no cadastro do produto, seção **Lista**. Em **Produtos**, as abas separam a lista principal, cada lista privada e “Todas”; o botão “Novo produto” já vem com a lista da aba aberta.
- **Trocar senha:** quem já tinha aberto a lista precisa digitar a nova.
- **Desativar:** o link para de funcionar na hora, inclusive para quem já tinha a senha. **Reativar** devolve o acesso.
- **Excluir:** só para listas vazias. Mova ou exclua os produtos antes.

Como funciona por dentro:
- A senha é guardada só como hash (scrypt). Ela não pode ser vista depois de criada; se esquecer, defina outra.
- Quem acerta a senha recebe um cookie de acesso por 30 dias, válido só para aquela lista e aquela senha.
- Tentativas erradas têm limite: 8 a cada 15 minutos por conexão de internet e 60 por hora por lista.
- A tela de senha não mostra nome, ocasião nem presentes da lista.
- Compradores, códigos e endereço de entrega são os mesmos da lista principal. Marcar comprado funciona igual (aviso, código e reserva atômica), e só quem abriu a lista com a senha consegue marcar um presente dela.
- Produtos de listas privadas nunca aparecem na lista principal nem na API pública. A lista privada mostra no filtro só as categorias que ela usa.

---

## 6. Preços

Os preços são informados manualmente no formulário do produto, um por link de loja:

- **Preço atual** e, opcionalmente, **Preço anterior** (aparece riscado na vitrine quando é maior que o atual).
- **Esgotado nesta loja**: tira o link da disputa de “Melhor preço” e mostra a etiqueta “Esgotado”.
- A data da última alteração de cada preço aparece no painel e na vitrine (“Preço anotado em …”), e cada valor novo entra no **Histórico de preços** do produto.
- A loja é reconhecida pela URL (Amazon, Mercado Livre, Shopee, Sephora, Beleza na Web; qualquer outra vira “Outra loja”).
- A vitrine destaca o menor preço entre as lojas não esgotadas, indica empates e avisa que os valores podem não incluir frete.

Nenhuma loja é consultada pelo sistema: não há conta para conectar nem credencial para configurar.

---

## 7. Backup, exportação e importação

Em **Admin › Backup**:
- CSV de produtos, compradores (sem códigos completos), histórico de compras e links/preços. Arquivos em UTF-8 com BOM (abrem com acentos no Excel) e protegidos contra injeção de fórmulas.
- JSON com todas as tabelas (códigos aparecem só como hash e cifra).
- Importação de produtos por CSV: o arquivo é validado e exibido numa prévia; nada é gravado sem confirmação. Produtos com o mesmo nome são ignorados por padrão; atualizá-los exige escolha explícita e nunca remove links existentes. Categorias e subcategorias novas são criadas.

Modelo mínimo:

```csv
nome,descricao,categoria,subcategoria,imagem,preco_referencia,status,links
Vela de figo,,Casa,Decoração,https://exemplo.com/vela.jpg,"89,90",available,https://www.amazon.com.br/dp/B0XXXXXXX | https://www.sephora.com.br/p/xxx
```

---

## 8. Variáveis de ambiente

| Variável | Obrigatória | Descrição |
| --- | --- | --- |
| `SUPABASE_URL` | sim | URL do projeto Supabase |
| `SUPABASE_SERVICE_ROLE_KEY` | sim | Chave secreta do servidor (service_role ou sb_secret) |
| `ADMIN_ACCESS_CODE` | sim | Código da administradora (mín. 16 caracteres) |
| `SESSION_SECRET` | sim | Assinatura das sessões (mín. 32 caracteres) |
| `CODE_ENCRYPTION_KEY` | sim | 64 hex. Hash/cifra dos códigos. **Não troque depois de cadastrar compradores** |
| `NEXT_PUBLIC_SITE_URL` | recomendada | URL pública (usada na mensagem-convite dos compradores) |

Gere os segredos com `npm run secrets:generate`.

---

## 9. Estrutura do projeto

```
src/
  app/                      rotas (App Router)
    page.tsx                vitrine pública (lista principal)
    private-list/[slug]/    lista privada com senha
    admin/login/            login da administradora
    admin/(panel)/          painel: produtos, categorias, compradores, compras, endereço, backup, configurações
    api/                    rotas serverless (wishlist, reservas, endereço, login, export, health)
  proxy.ts                  barreira de sessão para /admin e /api/admin
  components/ui/            botões, campos, diálogo, badges, skeleton
  components/wishlist/      vitrine: cards, filtros, diálogo do produto, fluxo de compra
  features/admin/           componentes e server actions do painel
  services/                 regras de negócio e acesso a dados
  lib/                      env, criptografia, sessão, rate limit, filtros, preços, CSV, formatação
  schemas/                  validação Zod
  hooks/                    atualização periódica da vitrine e ações do painel
  types/                    tipos de domínio
supabase/migrations/        schema, RLS, funções transacionais e seed
tests/                      Vitest (inclui SQL real via PGlite)
scripts/generate-secrets.mjs
```

---

## 10. Testes e verificação

```bash
npm test          # 68 testes: auth, sessão, permissões, reserva, duplicidade, cancelamento, rate limit, validação, filtros, listas privadas
npm run typecheck
npm run lint
npm run build
```

Os testes de banco (`tests/sql.test.ts` e `tests/private-lists.test.ts`) aplicam as migrations reais num Postgres em memória (PGlite) e verificam reserva atômica, índice único, liberação, RLS e ausência de privilégios para `anon`.

O projeto também foi validado ponta a ponta contra Postgres 16 + PostgREST (o mesmo motor da API do Supabase): 6 requisições simultâneas para o mesmo presente resultaram em exatamente 1 reserva e 5 recusas.

---

## 11. Manutenção e solução de problemas

- **A vitrine mostra “A lista não carregou agora”:** abra `/api/health`. Se der erro, confira `SUPABASE_URL`/`SUPABASE_SERVICE_ROLE_KEY` e se as migrations foram aplicadas.
- **“Variáveis de ambiente inválidas”** nos logs da Vercel: alguma obrigatória está ausente ou curta demais.
- **Comprador bloqueado por tentativas:** espere 30 min ou rode `delete from rate_limits where key like 'buyer:%';`.
- **Projeto Supabase pausado:** projetos gratuitos pausam após uma semana sem acessos. Reative com um clique em supabase.com; os dados continuam lá.
- **Imagem não aparece:** a loja pode bloquear o uso externo da foto. Use outra URL (por exemplo, enviada ao Storage do Supabase como pública).
- Atualizações: `npm outdated` e `npm update`; rode `npm run check` antes de publicar.
