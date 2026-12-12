-- Solicitações de análise comparativa de materiais por zona bioclimática.
-- O acesso público permite somente INSERT; leitura e alteração ficam restritas ao backend/admin.
create table if not exists normas.solicitacoes_cruzamento_climatico (
  id uuid primary key default gen_random_uuid(),
  nome text not null check (length(trim(nome)) between 2 and 160),
  contato text not null check (length(trim(contato)) between 5 and 200),
  municipio_id text not null,
  cidade_nome text not null,
  uf varchar(2) not null,
  zona int4 not null check (zona between 1 and 6),
  subzona varchar(4) not null,
  material_a_id text not null,
  material_a_nome text not null,
  material_b_id text not null,
  material_b_nome text not null,
  orientacao_fachada text null check (orientacao_fachada is null or orientacao_fachada in ('Norte', 'Sul', 'Leste', 'Oeste')),
  criado_em timestamptz not null default now(),
  constraint solicitacoes_cruzamento_materiais_diferentes check (material_a_id <> material_b_id)
);

create index if not exists idx_solicitacoes_cruzamento_criado_em
  on normas.solicitacoes_cruzamento_climatico (criado_em desc);

alter table normas.solicitacoes_cruzamento_climatico enable row level security;
revoke all on table normas.solicitacoes_cruzamento_climatico from anon, authenticated;
grant usage on schema normas to anon, authenticated;
grant insert on table normas.solicitacoes_cruzamento_climatico to anon, authenticated;

drop policy if exists solicitacoes_cruzamento_insert_public
  on normas.solicitacoes_cruzamento_climatico;
create policy solicitacoes_cruzamento_insert_public
  on normas.solicitacoes_cruzamento_climatico
  for insert to anon, authenticated
  with check (true);
