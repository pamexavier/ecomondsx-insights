import { useState } from "react";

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
  const daCategoria = materials.filter((material) => texto(material, "categoria") === categoria);

  const escolherCategoria = (nova: string) => {
    setCategoria(nova);
    onChange("", "");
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
        {categorias.map((item) => (
          <button
            type="button"
            key={item}
            onClick={() => escolherCategoria(item)}
            aria-pressed={categoria === item}
            className={`rounded-full border px-4 py-2 text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#749c82] ${
              categoria === item
                ? "border-[#1b4332] bg-[#1b4332] text-white"
                : "border-[#dce5dd] bg-white text-[#1b4332]"
            }`}
          >
            {item}
          </button>
        ))}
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
