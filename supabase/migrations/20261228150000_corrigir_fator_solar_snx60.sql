-- Guardian SunGuard SNX 60 (MAT-013): o cadastro trazia 0,34, que é o coeficiente de sombreamento.
-- O fator solar g (EN 410) no duplo 6-16-4 com argônio 90% é 29% (guardian_*_acg_foldout_0422.pdf, p. 1).
update normas.materiais_construtivos
set fs_fator_solar = 0.29,
    nome_simples = 'Duplo low-e 6+16+4 (FS 0,29)',
    updated_at = now()
where codigo_material = 'MAT-013'
  and fs_fator_solar = 0.34;
