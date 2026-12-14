-- =====================================================================
-- Listas privadas protegidas por senha.
-- Aditiva: não altera nem apaga nenhum dado existente.
-- Produtos com list_id nulo continuam na lista principal (pública).
-- =====================================================================

create table if not exists public.lists (
  id                uuid primary key default gen_random_uuid(),
  slug              text not null check (slug ~ '^[a-z0-9][a-z0-9-]{1,58}[a-z0-9]$'),
  name              text not null check (char_length(btrim(name)) between 1 and 80),
  title             text not null default 'My Wishlist' check (char_length(title) between 1 and 80),
  subtitle          text not null default '' check (char_length(subtitle) <= 160),
  occasion          text not null default '' check (char_length(occasion) <= 80),
  intro             text not null default '' check (char_length(intro) <= 800),
  password_hash     text not null check (password_hash like 'scrypt$%'),
  password_version  integer not null default 1,
  is_active         boolean not null default true,
  position          integer not null default 0,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

create unique index if not exists lists_slug_unique on public.lists (slug);
create index if not exists lists_position_idx on public.lists (position, created_at);

drop trigger if exists lists_updated_at on public.lists;
create trigger lists_updated_at before update on public.lists
  for each row execute function public.set_updated_at();

-- Coluna nova, nula para todos os produtos atuais (= lista principal).
-- "on delete restrict": uma lista com produtos não pode ser apagada por engano.
alter table public.products
  add column if not exists list_id uuid references public.lists(id) on delete restrict;

create index if not exists products_list_idx on public.products (list_id);

-- Mesma política das demais tabelas: só o servidor (service_role) acessa.
alter table public.lists enable row level security;
grant all on table public.lists to service_role;
revoke all on table public.lists from anon, authenticated;

-- Avisa a API do Supabase para enxergar a tabela e a coluna novas na hora.
notify pgrst, 'reload schema';
