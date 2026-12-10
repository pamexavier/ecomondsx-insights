-- Tabela de leads capturados ao baixar a Ficha Climática em PDF grátis (/clima/$slug)
-- Segurança: RLS habilitado SEM políticas públicas (somente a API de servidor com SERVICE_ROLE insere/lê).

create table if not exists public.leads_ficha_climatica (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  contato text not null,
  perfil text not null default 'arquiteto' check (perfil in ('arquiteto', 'engenheiro', 'construtora', 'proprietario', 'outro')),
  cidade_slug text not null,
  cidade_nome text not null,
  uf text not null,
  zona_codigo text not null,
  origem_url text null,
  criado_em timestamptz not null default now()
);

create index if not exists idx_leads_ficha_climatica_criado_em
  on public.leads_ficha_climatica (criado_em desc);

create index if not exists idx_leads_ficha_climatica_cidade_slug
  on public.leads_ficha_climatica (cidade_slug);

alter table public.leads_ficha_climatica enable row level security;

-- Bloqueia acesso direto via browser (anon/authenticated) para conformidade LGPD
revoke all on table public.leads_ficha_climatica from anon, authenticated;
