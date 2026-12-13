create table normas.materiais_camadas (
  id integer generated always as identity primary key,
  material_id integer not null references normas.materiais_construtivos(id) on delete cascade,
  ordem integer not null check (ordem > 0),
  tipo text not null check (tipo in ('solida','camara_ar')),
  camada_id integer references normas.materiais_construtivos(id),
  espessura_mm numeric not null check (espessura_mm > 0),
  homogenea boolean not null default true,
  r_equivalente_m2k_w numeric,
  observacao text,
  status_revisao text not null default 'pendente' check (status_revisao in ('pendente','validado')),
  unique (material_id, ordem),
  check ((tipo = 'camara_ar') = (camada_id is null))
);
comment on table normas.materiais_camadas is 'Camadas de cada sistema, ordem 1 = lado externo';
alter table normas.materiais_camadas enable row level security;
grant select, insert, update, delete on normas.materiais_camadas to service_role;

insert into normas.materiais_construtivos
 (codigo_material, grupo, aplicacao, nome_material, densidade_min, densidade_max, condutividade_termica, calor_especifico, fator_vapor_seco, fator_vapor_umido, observacao, norma_referencia, fonte_documento, pagina_ou_tabela, status_revisao)
values
 ('CAM-001','Camadas','Bloco cerâmico 14x19x29','Cerâmica de bloco 1300-1600 kg/m³',1300,1600,0.90,1000,16,10,'λ do RI; μ e calor específico de argila queimada (ISO)','RI 10-2022 / Projeto ISO 10456:2022','RI 10-2022-02.pdf; Materiais-na-construcao - ISO 10456.pdf','RI Tab. 1; ISO Tab. 4','pendente'),
 ('CAM-002','Camadas','Telha cerâmica','Telha cerâmica (valores do RI)',2300,2300,1.30,800,40,30,'ATENÇÃO: λ 1,30 e 2300 kg/m³ do RI; μ e calor específico da telha de argila da ISO (2000 kg/m³, λ 1,0). Revisar','RI 10-2022 / Projeto ISO 10456:2022','RI 10-2022-02.pdf; Materiais-na-construcao - ISO 10456.pdf','RI Tab. 2; ISO Tab. 3','pendente'),
 ('CAM-003','Camadas','Placa de gesso para drywall','Placa de gesso (valores do RI)',700,700,0.25,1000,10,4,'ISO lista λ 0,21 para 700 kg/m³; 0,25 é o usado no RI','RI 10-2022 / Projeto ISO 10456:2022','RI 10-2022-02.pdf; Materiais-na-construcao - ISO 10456.pdf','RI Tab. 1; ISO Tab. 3','pendente'),
 ('CAM-004','Camadas','Isolante em drywall','Lã de vidro',20,20,0.041,1030,1,1,'μ e calor específico de lã mineral','RI 10-2022 / Projeto ISO 10456:2022','RI 10-2022-02.pdf; Materiais-na-construcao - ISO 10456.pdf','RI Tab. 1; ISO Tab. 4','pendente'),
 ('CAM-005','Camadas','Núcleo de telha sanduíche','Espuma rígida de poliuretano',28,55,0.03,1400,60,60,'O RI informa 1200 kg/m³, incompatível com espuma; densidade adotada da ISO','RI 10-2022 / Projeto ISO 10456:2022','RI 10-2022-02.pdf; Materiais-na-construcao - ISO 10456.pdf','RI Tab. 2; ISO Tab. 4','pendente'),
 ('CAM-006','Camadas','Telha de fibrocimento','Fibrocimento 1400-1800 kg/m³',1400,1800,0.65,840,null,null,'Fator de vapor NÃO ENCONTRADO nos PDFs consultados','RI 10-2022 / Projeto ISO 10456:2022','RI 10-2022-02.pdf; Materiais-na-construcao - ISO 10456.pdf','RI Tab. 2; ISO Anexo D','pendente');

insert into normas.materiais_camadas (material_id, ordem, tipo, camada_id, espessura_mm, homogenea, r_equivalente_m2k_w, observacao)
select v.mat, v.ordem, v.tipo, coalesce(v.fixo, c.id), v.esp, v.hom, v.req, v.obs
from (values
 (135,1,'solida',93,null,25,true,null::numeric,'RI usa 25 mm; cadastro do material diz 20 mm'),
 (135,2,'solida',null,'CAM-001',140,false,0.358,'R do bloco vazado derivado do U 1,7308 do RI; não usar λ x espessura'),
 (135,3,'solida',93,null,25,true,null,'RI usa 25 mm; cadastro do material diz 20 mm'),
 (136,1,'solida',8,null,100,true,null,null),
 (137,1,'solida',null,'CAM-003',12.5,true,null,null),
 (137,2,'camara_ar',null,null,50,true,null,'R depende da direção do fluxo'),
 (137,3,'solida',null,'CAM-003',12.5,true,null,null),
 (138,1,'solida',null,'CAM-003',12.5,true,null,null),
 (138,2,'solida',null,'CAM-004',75,true,null,null),
 (138,3,'solida',null,'CAM-003',12.5,true,null,null),
 (139,1,'solida',null,'CAM-002',10,true,null,null),
 (139,2,'camara_ar',null,null,100,true,null,'RI indica > 50 mm'),
 (139,3,'solida',9,null,100,true,null,'id 9 com fator de vapor aparentemente invertido'),
 (140,1,'solida',null,'CAM-006',6,true,null,null),
 (140,2,'camara_ar',null,null,100,true,null,'RI indica > 50 mm'),
 (140,3,'solida',9,null,100,true,null,'id 9 com fator de vapor aparentemente invertido'),
 (141,1,'solida',43,null,0.5,true,null,'Aço: barreira ao vapor'),
 (141,2,'solida',null,'CAM-005',40,true,null,null),
 (141,3,'solida',43,null,0.5,true,null,'Aço: barreira ao vapor'),
 (141,4,'camara_ar',null,null,100,true,null,'RI indica > 50 mm'),
 (141,5,'solida',9,null,100,true,null,'id 9 com fator de vapor aparentemente invertido')
) as v(mat,ordem,tipo,fixo,cod,esp,hom,req,obs)
left join normas.materiais_construtivos c on c.codigo_material = v.cod;;
