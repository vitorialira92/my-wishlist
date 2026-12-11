-- =====================================================================
-- My Wishlist: schema inicial
-- Todas as tabelas têm RLS ativado SEM políticas públicas: o acesso é
-- exclusivo do backend (service_role). anon/authenticated não leem nem
-- escrevem nada diretamente.
-- =====================================================================

-- ---------------------------------------------------------------------
-- Utilitários
-- ---------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------
-- Categorias e subcategorias
-- ---------------------------------------------------------------------
create table public.categories (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (char_length(btrim(name)) between 1 and 80),
  position    integer not null default 0,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create unique index categories_name_unique on public.categories (lower(btrim(name)));
create index categories_position_idx on public.categories (position, name);

create table public.subcategories (
  id           uuid primary key default gen_random_uuid(),
  category_id  uuid not null references public.categories(id) on delete cascade,
  name         text not null check (char_length(btrim(name)) between 1 and 80),
  position     integer not null default 0,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create unique index subcategories_name_unique on public.subcategories (category_id, lower(btrim(name)));
create index subcategories_category_idx on public.subcategories (category_id, position);

-- ---------------------------------------------------------------------
-- Produtos
-- ---------------------------------------------------------------------
create table public.products (
  id               uuid primary key default gen_random_uuid(),
  category_id      uuid references public.categories(id) on delete set null,
  subcategory_id   uuid references public.subcategories(id) on delete set null,
  name             text not null check (char_length(btrim(name)) between 1 and 160),
  description      text check (description is null or char_length(description) <= 2000),
  image_url        text check (image_url is null or image_url ~* '^https?://'),
  reference_price  numeric(12,2) check (reference_price is null or reference_price >= 0),
  status           text not null default 'available' check (status in ('available', 'unavailable')),
  position         integer not null default 0,
  reserved_at      timestamptz,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);
create index products_category_idx on public.products (category_id);
create index products_subcategory_idx on public.products (subcategory_id);
create index products_position_idx on public.products (position, created_at);
create index products_reserved_idx on public.products (reserved_at);

-- A subcategoria precisa pertencer à categoria do produto.
create or replace function public.check_product_subcategory()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  v_category uuid;
begin
  if new.subcategory_id is null then
    return new;
  end if;
  select category_id into v_category from public.subcategories where id = new.subcategory_id;
  if v_category is null or new.category_id is distinct from v_category then
    raise exception 'SUBCATEGORY_MISMATCH' using errcode = '23514';
  end if;
  return new;
end;
$$;

create trigger products_check_subcategory
  before insert or update of category_id, subcategory_id on public.products
  for each row execute function public.check_product_subcategory();

-- ---------------------------------------------------------------------
-- Links de compra, preços e histórico
-- ---------------------------------------------------------------------
create table public.product_links (
  id               uuid primary key default gen_random_uuid(),
  product_id       uuid not null references public.products(id) on delete cascade,
  store            text not null check (store in ('amazon', 'mercadolivre', 'shopee', 'sephora', 'belezanaweb', 'other')),
  url              text not null check (url ~* '^https://' and char_length(url) <= 2048),
  current_price    numeric(12,2) check (current_price is null or current_price >= 0),
  previous_price   numeric(12,2) check (previous_price is null or previous_price >= 0),
  currency         text not null default 'BRL' check (currency = 'BRL'),
  price_source     text not null default 'manual' check (price_source in ('manual', 'auto')),
  availability     text not null default 'unknown' check (availability in ('in_stock', 'out_of_stock', 'unknown')),
  check_status     text not null default 'pending'
                   check (check_status in ('pending', 'ok', 'error', 'manual', 'not_configured', 'unsupported')),
  check_message    text check (check_message is null or char_length(check_message) <= 500),
  last_checked_at  timestamptz,
  position         integer not null default 0,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);
create unique index product_links_url_unique on public.product_links (product_id, url);
create index product_links_product_idx on public.product_links (product_id, position);
create index product_links_checked_idx on public.product_links (last_checked_at);

create table public.price_history (
  id           uuid primary key default gen_random_uuid(),
  link_id      uuid not null references public.product_links(id) on delete cascade,
  price        numeric(12,2) not null check (price >= 0),
  source       text not null check (source in ('manual', 'auto')),
  recorded_at  timestamptz not null default now()
);
create index price_history_link_idx on public.price_history (link_id, recorded_at desc);

-- ---------------------------------------------------------------------
-- Compradores (códigos guardados como HMAC + cópia cifrada AES-GCM)
-- ---------------------------------------------------------------------
create table public.buyers (
  id                uuid primary key default gen_random_uuid(),
  name              text not null check (char_length(btrim(name)) between 1 and 80),
  code_hash         text not null check (char_length(code_hash) = 64),
  code_ciphertext   text not null,
  code_hint         text not null check (char_length(code_hint) <= 8),
  is_active         boolean not null default true,
  notes             text check (notes is null or char_length(notes) <= 500),
  code_rotated_at   timestamptz not null default now(),
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);
create unique index buyers_code_hash_unique on public.buyers (code_hash);
create index buyers_active_idx on public.buyers (is_active);

-- ---------------------------------------------------------------------
-- Reservas: no máximo UMA reserva ativa por produto (índice parcial único)
-- ---------------------------------------------------------------------
create table public.reservations (
  id               uuid primary key default gen_random_uuid(),
  product_id       uuid not null references public.products(id) on delete cascade,
  buyer_id         uuid not null references public.buyers(id) on delete restrict,
  created_at       timestamptz not null default now(),
  released_at      timestamptz,
  released_reason  text check (released_reason is null or char_length(released_reason) <= 300)
);
create unique index reservations_one_active_per_product
  on public.reservations (product_id) where released_at is null;
create index reservations_buyer_idx on public.reservations (buyer_id);
create index reservations_created_idx on public.reservations (created_at desc);

-- ---------------------------------------------------------------------
-- Configurações e endereço (linha única)
-- ---------------------------------------------------------------------
create table public.settings (
  id                     smallint primary key default 1 check (id = 1),
  title                  text not null default 'My Wishlist' check (char_length(title) between 1 and 80),
  subtitle               text not null default 'Pequenos desejos, escolhidos com carinho.' check (char_length(subtitle) <= 160),
  occasion               text not null default 'Birthday & Christmas Wishlist' check (char_length(occasion) <= 80),
  intro                  text not null default 'Uma seleção do que eu adoraria ganhar. Se escolher um presente, marque aqui depois da compra para ninguém repetir.' check (char_length(intro) <= 800),
  show_purchased         boolean not null default true,
  show_store_names       boolean not null default true,
  default_sort           text not null default 'position' check (default_sort in ('position', 'created', 'price_asc', 'price_desc', 'name')),
  updated_at             timestamptz not null default now()
);

create table public.delivery_address (
  id              smallint primary key default 1 check (id = 1),
  recipient_name  text not null default '' check (char_length(recipient_name) <= 120),
  cep             text not null default '' check (cep = '' or cep ~ '^[0-9]{5}-?[0-9]{3}$'),
  street          text not null default '' check (char_length(street) <= 160),
  number          text not null default '' check (char_length(number) <= 20),
  complement      text not null default '' check (char_length(complement) <= 120),
  neighborhood    text not null default '' check (char_length(neighborhood) <= 120),
  city            text not null default '' check (char_length(city) <= 120),
  state           text not null default '' check (state = '' or state ~ '^[A-Z]{2}$'),
  instructions    text not null default '' check (char_length(instructions) <= 500),
  updated_at      timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- Auditoria, rate limiting e tokens de integrações
-- ---------------------------------------------------------------------
create table public.audit_logs (
  id           uuid primary key default gen_random_uuid(),
  action       text not null check (char_length(action) <= 80),
  entity_type  text check (entity_type is null or char_length(entity_type) <= 40),
  entity_id    uuid,
  actor        text not null default 'admin' check (char_length(actor) <= 80),
  details      jsonb not null default '{}'::jsonb,
  created_at   timestamptz not null default now()
);
create index audit_logs_created_idx on public.audit_logs (created_at desc);

create table public.rate_limits (
  key                text primary key check (char_length(key) <= 200),
  attempts           integer not null default 0,
  window_started_at  timestamptz not null default now(),
  locked_until       timestamptz
);

create table public.integration_tokens (
  provider       text primary key check (provider in ('mercadolivre', 'amazon', 'shopee')),
  access_token   text,
  refresh_token  text,
  expires_at     timestamptz,
  updated_at     timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- Triggers de updated_at
-- ---------------------------------------------------------------------
create trigger categories_updated_at before update on public.categories for each row execute function public.set_updated_at();
create trigger subcategories_updated_at before update on public.subcategories for each row execute function public.set_updated_at();
create trigger products_updated_at before update on public.products for each row execute function public.set_updated_at();
create trigger product_links_updated_at before update on public.product_links for each row execute function public.set_updated_at();
create trigger buyers_updated_at before update on public.buyers for each row execute function public.set_updated_at();
create trigger settings_updated_at before update on public.settings for each row execute function public.set_updated_at();
create trigger delivery_address_updated_at before update on public.delivery_address for each row execute function public.set_updated_at();
create trigger integration_tokens_updated_at before update on public.integration_tokens for each row execute function public.set_updated_at();

-- =====================================================================
-- Funções transacionais
-- =====================================================================

-- Reserva atômica: trava a linha do produto (FOR UPDATE), valida estado e
-- insere a reserva. O índice parcial único é a garantia final contra
-- duplicidade mesmo sob concorrência.
create or replace function public.reserve_product(p_product_id uuid, p_buyer_id uuid)
returns table (reservation_id uuid, reserved_at timestamptz)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_status      text;
  v_reserved    timestamptz;
  v_active      boolean;
  v_id          uuid;
  v_created     timestamptz;
begin
  select p.status, p.reserved_at into v_status, v_reserved
    from public.products p where p.id = p_product_id for update;
  if not found then
    raise exception 'PRODUCT_NOT_FOUND';
  end if;

  select b.is_active into v_active from public.buyers b where b.id = p_buyer_id;
  if v_active is null then
    raise exception 'BUYER_NOT_FOUND';
  elsif not v_active then
    raise exception 'BUYER_INACTIVE';
  end if;

  if v_status <> 'available' then
    raise exception 'PRODUCT_UNAVAILABLE';
  end if;
  if v_reserved is not null then
    raise exception 'ALREADY_RESERVED';
  end if;

  begin
    insert into public.reservations (product_id, buyer_id)
      values (p_product_id, p_buyer_id)
      returning id, created_at into v_id, v_created;
  exception when unique_violation then
    raise exception 'ALREADY_RESERVED';
  end;

  update public.products set reserved_at = v_created where id = p_product_id;

  insert into public.audit_logs (action, entity_type, entity_id, actor, details)
    values ('reservation.created', 'product', p_product_id, 'buyer:' || p_buyer_id::text,
            jsonb_build_object('reservation_id', v_id));

  return query select v_id, v_created;
end;
$$;

-- Liberação administrativa de uma reserva.
create or replace function public.release_reservation(p_reservation_id uuid, p_reason text)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_product uuid;
  v_buyer   uuid;
begin
  update public.reservations
     set released_at = now(), released_reason = nullif(btrim(coalesce(p_reason, '')), '')
   where id = p_reservation_id and released_at is null
   returning product_id, buyer_id into v_product, v_buyer;

  if v_product is null then
    raise exception 'RESERVATION_NOT_FOUND';
  end if;

  update public.products set reserved_at = null where id = v_product;

  insert into public.audit_logs (action, entity_type, entity_id, actor, details)
    values ('reservation.released', 'product', v_product, 'admin',
            jsonb_build_object('reservation_id', p_reservation_id, 'buyer_id', v_buyer, 'reason', p_reason));

  return v_product;
end;
$$;

-- Exclusão de categoria com reatribuição atômica dos produtos.
create or replace function public.delete_category(p_category_id uuid, p_reassign_to uuid)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_moved integer;
begin
  if p_reassign_to is not null and p_reassign_to = p_category_id then
    raise exception 'INVALID_REASSIGN';
  end if;
  if p_reassign_to is not null and not exists (select 1 from public.categories where id = p_reassign_to) then
    raise exception 'CATEGORY_NOT_FOUND';
  end if;

  update public.products
     set category_id = p_reassign_to, subcategory_id = null
   where category_id = p_category_id;
  get diagnostics v_moved = row_count;

  delete from public.categories where id = p_category_id;
  if not found then
    raise exception 'CATEGORY_NOT_FOUND';
  end if;

  insert into public.audit_logs (action, entity_type, entity_id, details)
    values ('category.deleted', 'category', p_category_id,
            jsonb_build_object('reassigned_to', p_reassign_to, 'products_moved', v_moved));
  return v_moved;
end;
$$;

-- Reordenação atômica (posição = índice no array).
create or replace function public.reorder_products(p_ids uuid[])
returns void
language sql
security definer
set search_path = public
as $$
  update public.products p
     set position = o.ord::integer
    from unnest(p_ids) with ordinality as o(id, ord)
   where p.id = o.id;
$$;

create or replace function public.reorder_categories(p_ids uuid[])
returns void
language sql
security definer
set search_path = public
as $$
  update public.categories c
     set position = o.ord::integer
    from unnest(p_ids) with ordinality as o(id, ord)
   where c.id = o.id;
$$;

create or replace function public.reorder_subcategories(p_ids uuid[])
returns void
language sql
security definer
set search_path = public
as $$
  update public.subcategories s
     set position = o.ord::integer
    from unnest(p_ids) with ordinality as o(id, ord)
   where s.id = o.id;
$$;

-- Rate limiting persistente (funciona entre instâncias serverless).
-- Retorna quantos segundos faltam para liberar (0 = liberado).
create or replace function public.rate_limit_status(p_key text)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_until timestamptz;
begin
  select locked_until into v_until from public.rate_limits where key = p_key;
  if v_until is null or v_until <= now() then
    return 0;
  end if;
  return greatest(1, ceil(extract(epoch from (v_until - now())))::integer);
end;
$$;

-- Registra uma falha; bloqueia a chave ao atingir p_max dentro da janela.
create or replace function public.rate_limit_fail(
  p_key text, p_max integer, p_window_seconds integer, p_lock_seconds integer)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row public.rate_limits%rowtype;
begin
  insert into public.rate_limits (key, attempts, window_started_at)
    values (p_key, 0, now())
    on conflict (key) do nothing;

  select * into v_row from public.rate_limits where key = p_key for update;

  if v_row.window_started_at < now() - make_interval(secs => p_window_seconds) then
    v_row.attempts := 0;
    v_row.window_started_at := now();
  end if;

  v_row.attempts := v_row.attempts + 1;
  if v_row.attempts >= p_max then
    v_row.locked_until := now() + make_interval(secs => p_lock_seconds);
    v_row.attempts := 0;
    v_row.window_started_at := now();
  end if;

  update public.rate_limits
     set attempts = v_row.attempts,
         window_started_at = v_row.window_started_at,
         locked_until = v_row.locked_until
   where key = p_key;

  -- limpeza oportunista de chaves antigas
  if random() < 0.02 then
    delete from public.rate_limits
     where window_started_at < now() - interval '2 days'
       and (locked_until is null or locked_until < now());
  end if;

  return coalesce(greatest(0, ceil(extract(epoch from (v_row.locked_until - now()))))::integer, 0);
end;
$$;

-- =====================================================================
-- Segurança: RLS em tudo, nenhum acesso para anon/authenticated
-- =====================================================================
alter table public.categories          enable row level security;
alter table public.subcategories       enable row level security;
alter table public.products            enable row level security;
alter table public.product_links       enable row level security;
alter table public.price_history       enable row level security;
alter table public.buyers              enable row level security;
alter table public.reservations        enable row level security;
alter table public.settings            enable row level security;
alter table public.delivery_address    enable row level security;
alter table public.audit_logs          enable row level security;
alter table public.rate_limits         enable row level security;
alter table public.integration_tokens  enable row level security;


-- O backend usa a service_role; garante acesso mesmo em projetos com
-- privilégios padrão restritos ("secure by default").
grant usage on schema public to service_role;
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;
alter default privileges in schema public grant all on tables to service_role;
alter default privileges in schema public grant all on sequences to service_role;

revoke all on all tables in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;

revoke execute on function public.reserve_product(uuid, uuid) from public, anon, authenticated;
revoke execute on function public.release_reservation(uuid, text) from public, anon, authenticated;
revoke execute on function public.delete_category(uuid, uuid) from public, anon, authenticated;
revoke execute on function public.reorder_products(uuid[]) from public, anon, authenticated;
revoke execute on function public.reorder_categories(uuid[]) from public, anon, authenticated;
revoke execute on function public.reorder_subcategories(uuid[]) from public, anon, authenticated;
revoke execute on function public.rate_limit_status(text) from public, anon, authenticated;
revoke execute on function public.rate_limit_fail(text, integer, integer, integer) from public, anon, authenticated;

grant execute on function public.reserve_product(uuid, uuid) to service_role;
grant execute on function public.release_reservation(uuid, text) to service_role;
grant execute on function public.delete_category(uuid, uuid) to service_role;
grant execute on function public.reorder_products(uuid[]) to service_role;
grant execute on function public.reorder_categories(uuid[]) to service_role;
grant execute on function public.reorder_subcategories(uuid[]) to service_role;
grant execute on function public.rate_limit_status(text) to service_role;
grant execute on function public.rate_limit_fail(text, integer, integer, integer) to service_role;

-- Tabelas futuras criadas no schema public também não ficam expostas.
alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke execute on functions from public, anon, authenticated;
