-- Os pedidos do comparador entram só por /api/solicitar-comparativo (service_role),
-- que limita tentativas e valida os campos. A gravação direta pela chave pública não é usada.
drop policy if exists envio_publico on normas.solicitacoes_cruzamento_climatico;
revoke insert on table normas.solicitacoes_cruzamento_climatico from anon, authenticated;
