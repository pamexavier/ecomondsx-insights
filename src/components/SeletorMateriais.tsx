import { useEffect, useState } from "react";

export type Material = Record<string, unknown> & {
  id: string | number;
  status_revisao?: string;
};

interface SeletorMateriaisProps {
  materials: Material[];
  selectedA: string;
  selectedB: string;
  onChange: (selectedA: string, selectedB: string) => void;
}

function texto(material: Material, key: string): string {
  const value = material[key];
  if (typeof value === "string" && value.trim()) return value.trim();
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  return "";
}

function nomeMaterial(material: Material): string {
  return (
    texto(material, "nome_simples") ||
    texto(material, "nome_material") ||
    texto(material, "nome_amigavel") ||
    texto(material, "nome") ||
    texto(material, "material") ||
    texto(material, "titulo") ||
    "Material sem nome"
  );
}

export function SeletorMateriais({
  materials,
  selectedA,
  selectedB,
  onChange,
}: SeletorMateriaisProps) {
  const [categoria, setCategoria] = useState("");
  const categorias = [
    ...new Set(materials.map((material) => texto(material, "categoria")).filter(Boolean)),
  ].sort();

  // Sincroniza a aba de categoria quando um duelo popular ou link ?a=&b= seleciona materiais externamente
  useEffect(() => {
    const refId = selectedA || selectedB;
    if (!refId) return;
    const encontrado = materials.find((m) => String(m.id) === refId);
    const cat = encontrado ? texto(encontrado, "categoria") : "";
    if (cat && cat !== categoria) {
      setCategoria(cat);
    }
  }, [selectedA, selectedB, materials, categoria]);

  const daCategoria = materials.filter((material) => texto(material, "categoria") === categoria);

  const escolherCategoria = (nova: string) => {
    setCategoria(nova);
    const itens = materials.filter((m) => texto(m, "categoria") === nova);
    if (itens.length >= 2) {
      onChange(String(itens[0].id), String(itens[1].id));
    } else {
      onChange("", "");
    }
  };

  if (categorias.length === 0) {
    return (
      <p className="mt-4 rounded-xl bg-[#f5f4ef] p-4 text-sm text-[#68756d]">
        Os materiais validados ainda não têm categoria informada.
      </p>
    );
  }

  const seletores = [
    {
      label: "Material A",
      value: selectedA,
      other: selectedB,
      onSelect: (value: string) => onChange(value, selectedB),
    },
    {
      label: "Material B",
      value: selectedB,
      other: selectedA,
      onSelect: (value: string) => onChange(selectedA, value),
    },
  ];

  return (
    <div className="mt-4 grid gap-3">
      <div className="flex flex-wrap gap-2" role="group" aria-label="Categoria">
        {categorias.map((item) => {
          const qtd = materials.filter((m) => texto(m, "categoria") === item).length;
          return (
            <button
              type="button"
              key={item}
              onClick={() => escolherCategoria(item)}
              aria-pressed={categoria === item}
              className={`inline-flex items-center gap-1.5 rounded-full border px-4 py-2 text-sm font-semibold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#749c82] ${
                categoria === item
                  ? "border-[#1b4332] bg-[#1b4332] text-white"
                  : "border-[#dce5dd] bg-white text-[#1b4332] hover:border-[#749c82]"
              }`}
            >
              <span>{item}</span>
              <span
                className={`rounded-full px-1.5 py-0.5 text-[11px] font-medium ${
                  categoria === item ? "bg-white/20 text-white" : "bg-[#edf4ee] text-[#256a4a]"
                }`}
              >
                {qtd}
              </span>
            </button>
          );
        })}
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        {seletores.map((seletor) => (
          <label key={seletor.label} className="block text-xs font-semibold text-[#526157]">
            {seletor.label}
            <select
              value={seletor.value}
              disabled={!categoria}
              onChange={(event) => seletor.onSelect(event.target.value)}
              className="mt-1.5 w-full rounded-xl border border-[#dce5dd] bg-white px-3 py-3 text-sm text-[#26342c] disabled:opacity-50"
            >
              <option value="">{categoria ? "Selecione" : "Escolha a categoria"}</option>
              {daCategoria
                .filter((material) => String(material.id) !== seletor.other)
                .map((material) => (
                  <option key={String(material.id)} value={String(material.id)}>
                    {nomeMaterial(material)}
                  </option>
                ))}
            </select>
          </label>
        ))}
      </div>
    </div>
  );
}
