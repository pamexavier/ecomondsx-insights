create extension if not exists unaccent with schema extensions;
create or replace function normas.buscar_municipios(termo text)
returns table (
  id text,
  nome text,
  uf varchar,
  zona int4,
  subzona varchar
)
language sql
stable
security invoker
set search_path = public, extensions, normas
as $$
  select
    m.id::text,
    m.nome,
    m.uf,
    m.zona,
    m.subzona
  from normas.municipios m
  where unaccent(m.nome) ilike '%' || unaccent(coalesce(termo, '')) || '%'
  order by
    case
      when unaccent(m.nome) ilike unaccent(coalesce(termo, '')) || '%' then 0
      else 1
    end,
    unaccent(m.nome),
    m.uf
  limit 8;
$$;
grant execute on function normas.buscar_municipios(text) to anon, authenticated;
