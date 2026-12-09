-- Tabela de códigos de acesso comerciais do Vector-X (/wellness-analise-solar)
-- Segurança: RLS habilitado SEM políticas públicas (somente a API de servidor com SERVICE_ROLE lê/atualiza).

create table if not exists public.codigos_acesso (
  id uuid primary key default gen_random_uuid(),
  codigo text not null unique,
  cliente text not null,
  tipo text not null default 'cliente' check (tipo in ('master', 'assinatura', 'avulso', 'cortesia', 'cliente')),
  ativo boolean not null default true,
  validade_ate timestamptz null,
  limite_usos integer null,
  usos_realizados integer not null default 0,
  ultimo_acesso_em timestamptz null,
  observacao text null,
  criado_em timestamptz not null default now()
);

create index if not exists idx_codigos_acesso_codigo_upper
  on public.codigos_acesso (upper(codigo));

alter table public.codigos_acesso enable row level security;

-- Revoga acesso anônimo/autenticado direto via client-side (segurança total contra F12)
revoke all on table public.codigos_acesso from anon, authenticated;

-- Exemplo para você rodar no SQL Editor do Supabase trocando o código pelo seu preferido:
-- insert into public.codigos_acesso (codigo, cliente, tipo, ativo)
-- values ('SEU-CODIGO-AQUI', 'Pamella · EcomindsX (Master)', 'master', true);
