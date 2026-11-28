"use client";
// El tema que se ve en este momento, para lo que no se pinta con CSS (el mapa).
import { useEffect, useState } from "react";
import { ID_CONTENEDOR, temaActual, type Tema } from "./tema";

export function useTema(): Tema {
  const [tema, setTema] = useState<Tema>("light");
  useEffect(() => {
    const actualizar = () => setTema(temaActual());
    actualizar();
    const contenedor = document.getElementById(ID_CONTENEDOR);
    const observador = new MutationObserver(actualizar);
    if (contenedor) observador.observe(contenedor, { attributes: true, attributeFilter: ["data-theme"] });
    const sistema = matchMedia("(prefers-color-scheme: dark)");
    sistema.addEventListener("change", actualizar);
    return () => {
      observador.disconnect();
      sistema.removeEventListener("change", actualizar);
    };
  }, []);
  return tema;
}
