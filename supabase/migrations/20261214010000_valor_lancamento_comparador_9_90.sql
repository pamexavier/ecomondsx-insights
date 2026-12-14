-- Atualiza valor de lançamento do Comparador de Materiais para R$ 9,90
alter table normas.solicitacoes_cruzamento_climatico
  alter column valor set default 9.90;

drop policy if exists envio_publico
  on normas.solicitacoes_cruzamento_climatico;

create policy envio_publico
  on normas.solicitacoes_cruzamento_climatico
  for insert to anon, authenticated
  with check (status_pagamento = 'pendente' and valor = 9.90);
