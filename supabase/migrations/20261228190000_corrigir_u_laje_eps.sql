-- Lajes com EPS: troca o cálculo próprio (concreto da nervura com 1,15 W/mK, otimista) pelo valor de
-- referência publicado pela UFSC para a mesma laje, com concreto de 1,75 W/mK.
update normas.materiais_construtivos m
set u_w_m2k = v.u,
    fonte_documento = 'Weber et al. (2017), LabEEE/UFSC, Biblioteca de Componentes Construtivos; Anexo V Inmetro',
    pagina_ou_tabela = v.pagina,
    observacao = 'U de referência por simulação 2D da UFSC, EPS 0,040 W/mK; o método simplificado da NBR 15220 dá ' || v.simplificado
from (values
  ('MAT-039', 1.80, 'U: Tabela 6, laje pré-moldada EPS; CT: Anexo V, cobertura 3', '2,29'),
  ('MAT-040', 1.34, 'U: Tabela 7, telha cerâmica + laje pré-moldada EPS; CT: Anexo V, cobertura 14', '1,52'),
  ('MAT-041', 1.34, 'U: Tabela 7, fibrocimento + laje pré-moldada EPS; CT: Anexo V, cobertura 15', '1,52')
) as v(codigo, u, pagina, simplificado)
where m.codigo_material = v.codigo;

-- Entre-Ijuís/RS aparecia duas vezes na busca de cidades, uma delas com a grafia errada ("ljuis").
delete from normas.municipios where nome = 'Entre-ljuis' and uf = 'RS';
