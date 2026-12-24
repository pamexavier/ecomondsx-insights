-- =============================================================================
-- Script pendente de aprovação da Pamella (NÃO executado automaticamente)
-- Objetivo: Remover menções a desempenho acústico nos materiais sem Rw
--           documentado na fonte (rw_acustico_db IS NULL):
--           - id = 138 ("Drywall com lã de vidro 75 mm")
--           - id = 141 ("Telha sanduíche PUR 40 mm + laje 10 cm")
-- Tabela:   normas.materiais_construtivos
-- =============================================================================

-- 1) Conferência prévia dos registros atuais
SELECT id, nome_simples, aplicacao, rw_acustico_db, onde_brilha
FROM normas.materiais_construtivos
WHERE id IN (138, 141)
ORDER BY id;

-- 2) Aplicação condicionada aos valores atuais esperados (com RETURNING)
BEGIN;

UPDATE normas.materiais_construtivos
SET
  onde_brilha = 'Excelente isolamento térmico com baixa massa',
  aplicacao   = 'Vedações Verticais Internas / Divisórias Leves'
WHERE id = 138
  AND rw_acustico_db IS NULL
  AND onde_brilha = 'Excelente isolamento térmico e acústico com baixa massa'
  AND aplicacao   = 'Vedações Verticais Internas / Divisórias Termoacústicas'
RETURNING id, nome_simples, aplicacao, onde_brilha;

UPDATE normas.materiais_construtivos
SET
  aplicacao = 'Vedações Horizontais Superiores'
WHERE id = 141
  AND rw_acustico_db IS NULL
  AND aplicacao = 'Vedações Horizontais Superiores Termoacústicas'
RETURNING id, nome_simples, aplicacao, onde_brilha;

COMMIT;

-- =============================================================================
-- 3) ROLLBACK / DESFAZER (restaura exatamente os valores anteriores de 138 e 141)
-- =============================================================================
/*
BEGIN;

UPDATE normas.materiais_construtivos
SET
  onde_brilha = 'Excelente isolamento térmico e acústico com baixa massa',
  aplicacao   = 'Vedações Verticais Internas / Divisórias Termoacústicas'
WHERE id = 138
RETURNING id, nome_simples, aplicacao, onde_brilha;

UPDATE normas.materiais_construtivos
SET
  aplicacao = 'Vedações Horizontais Superiores Termoacústicas'
WHERE id = 141
RETURNING id, nome_simples, aplicacao, onde_brilha;

COMMIT;
*/
