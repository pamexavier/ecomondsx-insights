-- =============================================================================
-- Script pendente de aprovação da Pamella (NÃO executado automaticamente)
-- Objetivo: Remover menção a desempenho acústico no material id = 138
--           ("Drywall com lã de vidro 75 mm"), pois rw_acustico_db está NULL
--           na base validada (sem laudo/fonte acústica cadastrada).
-- Tabela:   normas.materiais_construtivos
-- =============================================================================

-- 1) Conferência prévia do registro atual
SELECT id, nome_simples, aplicacao, rw_acustico_db, onde_brilha
FROM normas.materiais_construtivos
WHERE id = 138;

-- 2) Aplicação da correção (executar somente após aprovação)
BEGIN;

UPDATE normas.materiais_construtivos
SET
  onde_brilha = 'Excelente isolamento térmico com baixa massa',
  aplicacao   = 'Vedações Verticais Internas / Divisórias Leves'
WHERE id = 138
  AND rw_acustico_db IS NULL;

COMMIT;

-- =============================================================================
-- 3) ROLLBACK / DESFAZER (restaura exatamente os valores anteriores)
-- =============================================================================
/*
BEGIN;

UPDATE normas.materiais_construtivos
SET
  onde_brilha = 'Excelente isolamento térmico e acústico com baixa massa',
  aplicacao   = 'Vedações Verticais Internas / Divisórias Termoacústicas'
WHERE id = 138;

COMMIT;
*/
