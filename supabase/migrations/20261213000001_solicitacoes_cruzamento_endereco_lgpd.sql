alter table normas.solicitacoes_cruzamento_climatico
  add column if not exists cep varchar(8),
  add column if not exists endereco text,
  add column if not exists consentimento_em timestamptz;
