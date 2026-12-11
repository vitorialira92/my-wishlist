-- =====================================================================
-- Preços somente manuais: remove a estrutura de consulta automática
-- (integrações com lojas, tokens OAuth, status de consulta).
-- Seguro para bancos que já rodaram a migration inicial.
-- =====================================================================

drop table if exists public.integration_tokens;

alter table public.product_links drop column if exists price_source;
alter table public.product_links drop column if exists check_status;
alter table public.product_links drop column if exists check_message;

do $$
begin
  if exists (
    select 1 from information_schema.columns
     where table_schema = 'public' and table_name = 'product_links' and column_name = 'last_checked_at'
  ) then
    alter table public.product_links rename column last_checked_at to price_updated_at;
  end if;
end $$;

alter index if exists public.product_links_checked_idx rename to product_links_price_updated_idx;

alter table public.price_history drop column if exists source;
