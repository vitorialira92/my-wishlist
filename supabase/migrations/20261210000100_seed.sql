-- Dados iniciais necessários: linha única de configurações, endereço vazio
-- e um conjunto inicial de categorias (editáveis/removíveis no painel).

insert into public.settings (id) values (1) on conflict (id) do nothing;
insert into public.delivery_address (id) values (1) on conflict (id) do nothing;

with cats(name, position) as (
  values ('Beleza', 1), ('Moda', 2), ('Casa', 3), ('Livros', 4), ('Tecnologia', 5)
)
insert into public.categories (name, position)
select name, position from cats
on conflict do nothing;

with subs(category, name, position) as (
  values
    ('Beleza', 'Skincare', 1), ('Beleza', 'Maquiagem', 2), ('Beleza', 'Perfumes', 3), ('Beleza', 'Cabelo', 4),
    ('Moda', 'Roupas', 1), ('Moda', 'Acessórios', 2), ('Moda', 'Bolsas', 3), ('Moda', 'Calçados', 4),
    ('Casa', 'Decoração', 1), ('Casa', 'Cozinha', 2),
    ('Livros', 'Ficção', 1), ('Livros', 'Não ficção', 2),
    ('Tecnologia', 'Acessórios', 1), ('Tecnologia', 'Áudio', 2)
)
insert into public.subcategories (category_id, name, position)
select c.id, s.name, s.position
  from subs s join public.categories c on lower(c.name) = lower(s.category)
on conflict do nothing;
