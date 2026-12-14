-- Corrige brecha de RLS em normas.solicitacoes_cruzamento_climatico:
-- A migration 20261212163344 tentou dropar `envio_publico`, deixando ativa a policy
-- permissiva `solicitacoes_cruzamento_insert_public` (with check (true)).
-- Como policies permissivas são combinadas com OR, a policy antiga anulava a restrição
-- de status_pagamento = 'pendente' e valor = 19.90.

drop policy if exists solicitacoes_cruzamento_insert_public
  on normas.solicitacoes_cruzamento_climatico;

drop policy if exists envio_publico
  on normas.solicitacoes_cruzamento_climatico;

create policy envio_publico
  on normas.solicitacoes_cruzamento_climatico
  for insert to anon, authenticated
  with check (status_pagamento = 'pendente' and valor = 19.90);

-- Garante que todos os códigos de acesso estejam normalizados em maiúsculas sem espaços
-- para compatibilidade com a busca exata (.eq) sem curingas ILIKE.
update public.codigos_acesso
set codigo = upper(regexp_replace(trim(codigo), '\s+', '', 'g'))
where codigo <> upper(regexp_replace(trim(codigo), '\s+', '', 'g'));
