-- Materiais com EPS no comparador. Contas em scripts/calcular_u_eps.py.
insert into normas.materiais_construtivos
 (codigo_material, grupo, aplicacao, categoria, subcategoria, nome_simples, nome_material, fabricante, linha_modelo,
  composicao_exata, espessura_mm, u_w_m2k, ct_kj_m2k, onde_brilha, onde_pega, observacao,
  norma_referencia, fonte_documento, pagina_ou_tabela, ano_ficha, status_revisao)
select v.*, 'NBR 15220-2:2022', f.fonte, f.pagina, 2026, 'validado'
from (values
 ('MAT-038','Alvenaria','Vedações Verticais','Paredes','Alvenaria com EPS por Fora',
  'Bloco cerâmico 14 cm + EPS 5 cm por fora (SATE)','Bloco cerâmico 14 cm + EPS 5 cm por fora (SATE)','Genérico','SATE / EIFS',
  'Argamassa 2,5 cm + Bloco cerâmico 14 cm + Argamassa 2,5 cm + EPS 5 cm + Argamassa armada com tela 0,5 cm',245.0,0.55,171.0,
  'Une isolamento alto e boa capacidade térmica, e cobre vigas e pilares',
  'Pede EPS antichama, mão de obra treinada e cuidado com batidas na fachada',
  'EPS com condutividade 0,040 W/mK; fixadores não considerados'),
 ('MAT-039','Coberturas','Vedações Horizontais Superiores','Coberturas','Laje sem Telha',
  'Laje pré-moldada com EPS 12 cm, sem telha','Laje pré-moldada com EPS 12 cm, sem telha','Genérico','Cobertura 3 - Anexo V Inmetro',
  'Laje pré-moldada 12 cm (concreto 4 cm + EPS 7 cm + argamassa 1 cm)',120.0,1.54,132.0,
  'Mais leve e isola melhor que a laje com lajota cerâmica',
  'O calor ainda passa pelas nervuras de concreto; sem telha, passa de 1,5 W/m²K',
  'EPS 0,040 W/mK; nervura de 12 cm a cada 42 cm'),
 ('MAT-040','Coberturas','Vedações Horizontais Superiores','Coberturas','Telhado Cerâmico com Laje',
  'Laje pré-moldada com EPS 12 cm + telhado cerâmico','Laje pré-moldada com EPS 12 cm + telhado cerâmico','Genérico','Cobertura 14 - Anexo V Inmetro',
  'Telha cerâmica 1 cm + Câmara de ar maior que 5 cm + Laje pré-moldada 12 cm (concreto 4 cm + EPS 7 cm + argamassa 1 cm)',null,1.12,150.0,
  'Isola melhor que a laje com lajota cerâmica e a mesma telha',
  'O calor ainda passa pelas nervuras de concreto da laje',
  'EPS 0,040 W/mK; nervura de 12 cm a cada 42 cm'),
 ('MAT-041','Coberturas','Vedações Horizontais Superiores','Coberturas','Telhado Fibrocimento com Laje',
  'Laje pré-moldada com EPS 12 cm + telhado de fibrocimento','Laje pré-moldada com EPS 12 cm + telhado de fibrocimento','Genérico','Cobertura 15 - Anexo V Inmetro',
  'Telha de fibrocimento 0,8 cm + Câmara de ar maior que 5 cm + Laje pré-moldada 12 cm (concreto 4 cm + EPS 7 cm + argamassa 1 cm)',null,1.12,145.0,
  'Isola melhor que a laje com lajota cerâmica e a mesma telha',
  'O calor ainda passa pelas nervuras de concreto da laje',
  'EPS 0,040 W/mK; nervura de 12 cm a cada 42 cm'),
 ('MAT-042','Coberturas','Vedações Horizontais Superiores Termoacústicas','Coberturas','Telhado Metálico Sanduíche',
  'Telha sanduíche EPS 40 mm + laje 10 cm','Cobertura Telha Metálica Sanduíche (EPS 40 mm) + Laje Concreto','Genérico','Cobertura 20 - Anexo V Inmetro',
  'Telha metálica 1 mm + EPS 40 mm + telha metálica 1 mm + câmara de ar + laje maciça 10 cm',null,0.68,229.0,
  'Isolamento térmico alto no telhado',
  'Isola um pouco menos que o poliuretano da mesma espessura; confira se o EPS é antichama',
  'O RI 10-2022 publica U 0,61, mas os dados do isolante na tabela dele não fecham com a conta')
) as v(codigo_material, grupo, aplicacao, categoria, subcategoria, nome_simples, nome_material, fabricante, linha_modelo,
       composicao_exata, espessura_mm, u_w_m2k, ct_kj_m2k, onde_brilha, onde_pega, observacao)
join (values
 ('MAT-038','Cálculo próprio (soma das camadas) sobre a parede 14 do LabEEE/UFSC','U e CT: cálculo próprio, EPS 0,040 W/mK, sem fixadores'),
 ('MAT-039','Cálculo próprio (condução 2D); Anexo V Inmetro','U: cálculo próprio, EPS 0,040 W/mK; CT: Anexo V, cobertura 3'),
 ('MAT-040','Cálculo próprio (condução 2D); Anexo V Inmetro','U: cálculo próprio, EPS 0,040 W/mK; CT: Anexo V, cobertura 14'),
 ('MAT-041','Cálculo próprio (condução 2D); Anexo V Inmetro','U: cálculo próprio, EPS 0,040 W/mK; CT: Anexo V, cobertura 15'),
 ('MAT-042','Anexo V Inmetro (Portaria 50/2013)','U e CT: cobertura 20; U refeito por cálculo próprio')
) as f(codigo, fonte, pagina) on f.codigo = v.codigo_material
where not exists (select 1 from normas.materiais_construtivos m where m.codigo_material = v.codigo_material);
