import { useCallback, useEffect, useRef, useState } from "react";
import {
  calibrarAlturasComDSM,
  calibrarAlturasComModelo3D,
  carregarEntornoMaquete,
  type EntornoMaquete,
  type Modelo3DDsm,
} from "@/utils/entornoMaquete";

const RAIO_M = 250;
const LIMITE_MS = 12000;

/**
 * Contornos dos vizinhos para a planta do entorno. Só é usado quando a análise veio
 * sem imagem de satélite; com a imagem, o relatório abre sem esperar nada.
 */
export function useEntornoPlanta(p: {
  ativo: boolean;
  lat: number | null | undefined;
  lng: number | null | undefined;
  modelo3D?: Modelo3DDsm | null;
  perfil?: any[];
}) {
  const [entorno, setEntorno] = useState<EntornoMaquete | null>(null);
  const dados = useRef(p);
  dados.current = p;
  const emCurso = useRef<Promise<void>>(Promise.resolve());
  const lat = Number(p.lat ?? NaN);
  const lng = Number(p.lng ?? NaN);

  useEffect(() => {
    if (!p.ativo || !Number.isFinite(lat) || !Number.isFinite(lng)) return;
    let cancelado = false;
    setEntorno(null);
    const busca = carregarEntornoMaquete(lat, lng, RAIO_M)
      .then((osm) => {
        if (cancelado) return;
        const d = dados.current;
        setEntorno({
          ...osm,
          predios: calibrarAlturasComDSM(
            calibrarAlturasComModelo3D(osm.predios, d.modelo3D, lat, lng),
            Array.isArray(d.perfil) ? d.perfil : [],
            null,
            lat,
            lng,
          ),
        });
      })
      .catch((erro) => console.warn("Contornos do entorno indisponíveis:", erro));
    emCurso.current = Promise.race([busca, new Promise<void>((r) => setTimeout(r, LIMITE_MS))]);
    return () => {
      cancelado = true;
    };
  }, [p.ativo, lat, lng]);

  const aguardar = useCallback(() => emCurso.current, []);
  return { entorno, aguardar };
}
