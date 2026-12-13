-- Campos extras na fila para guardar o post pronto
alter table public.fila_aprovacao
  add column if not exists noticia_id uuid references public.noticias(id),
  add column if not exists score_postabilidade numeric,
  add column if not exists legenda_instagram text,
  add column if not exists legenda_linkedin text,
  add column if not exists canva_url text,
  add column if not exists publicado_em timestamptz,
  add column if not exists metricas_post jsonb;

create index if not exists fila_aprovacao_noticia_id_idx on public.fila_aprovacao(noticia_id);

-- Ranking das notícias candidatas a post
create or replace view public.noticias_postaveis
with (security_invoker = true) as
select
  n.id, n.titulo_pt, n.categoria, n.fonte, n.link, n.imagem_url, n.criado_em, n.score_tecnico,
  round(
      coalesce(n.score_tecnico, 0) * 0.5
    + case when n.titulo_pt ~ '[0-9]' then 15 else 0 end
    + case when n.imagem_url is not null then 10 else 0 end
    + case when n.criado_em > now() - interval '7 days' then 15
           when n.criado_em > now() - interval '30 days' then 8 else 0 end
    + case when concat_ws(' ', n.titulo_pt, n.resumo_executivo, n.fonte)
                ~* '(brasil|brasileir|abnt|nbr|gbc brasil|ccee|aneel|leil[aã]o)' then 10 else 0 end
    + case when coalesce(n.contras, '') <> '' then 5 else 0 end
  , 1) as score_postabilidade
from public.noticias n
where not n.descartado
  and coalesce(n.tipo, '') <> 'DESCARTADO'
  and not exists (select 1 from public.fila_aprovacao f where f.noticia_id = n.id);

comment on view public.noticias_postaveis is
  'Notícias candidatas a post (Instagram/LinkedIn), ordenáveis por score_postabilidade. Pesos: 50% score técnico, número no título +15, imagem +10, recência +15/+8, Brasil +10, tem contras +5.';;
