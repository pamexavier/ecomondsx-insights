alter table normas.clima_normais_mensais
  add column if not exists ponto_orvalho_media_c numeric(6, 2),
  add column if not exists ponto_orvalho_n_anos smallint;

create table if not exists normas.clima_vento_direcao_mensal (
  codigo_wmo text not null,
  mes smallint not null check (mes between 1 and 12),
  direcoes_contagem jsonb not null
    check (jsonb_typeof(direcoes_contagem) = 'array' and jsonb_array_length(direcoes_contagem) = 16),
  n_direcoes integer not null check (n_direcoes >= 0),
  velocidade_media_ms numeric(6, 2),
  primary key (codigo_wmo, mes)
);

alter table normas.clima_vento_direcao_mensal enable row level security;
revoke all on table normas.clima_vento_direcao_mensal from anon, authenticated;
grant all on table normas.clima_vento_direcao_mensal to service_role;
