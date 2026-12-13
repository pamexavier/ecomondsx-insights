alter table normas.solicitacoes_cruzamento_climatico
  add column codigo_pedido text unique,
  add column valor numeric(10,2) not null default 19.90,
  add column status_pagamento text not null default 'pendente' check (status_pagamento in ('pendente','pago','cancelado'));

drop policy envio_publico on normas.solicitacoes_cruzamento_climatico;
create policy envio_publico on normas.solicitacoes_cruzamento_climatico
  for insert to anon, authenticated
  with check (status_pagamento = 'pendente' and valor = 19.90);;
