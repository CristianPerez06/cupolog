"use client";

import { useCallback, useEffect, useState } from "react";

export type EstadoJson<T> = {
  dato: T | null;
  cargando: boolean;
  error: string | null;
  reintentar: () => void;
};

/**
 * Pide JSON y cancela el pedido anterior cada vez que cambian `deps`.
 * - Con `url` null no pide nada.
 * - Sin `cuerpo` hace GET; con `cuerpo`, POST con JSON.
 * - Un AbortError no cuenta como error.
 * - Una respuesta no-ok con cuerpo `{ tipo }` se toma como dato: el servidor
 *   manda `{ tipo: 'error', detalle }` con 502 y la tarjeta lo muestra.
 */
export function useJson<T>(url: string | null, cuerpo?: unknown, deps: readonly unknown[] = []): EstadoJson<T> {
  const [estado, setEstado] = useState<{ dato: T | null; cargando: boolean; error: string | null }>({
    dato: null,
    cargando: url != null,
    error: null,
  });
  const [intento, setIntento] = useState(0);
  const reintentar = useCallback(() => setIntento((n) => n + 1), []);

  useEffect(() => {
    if (url == null) {
      setEstado((e) => (e.cargando || e.error ? { ...e, cargando: false, error: null } : e));
      return;
    }
    const control = new AbortController();
    setEstado((e) => ({ ...e, cargando: true, error: null }));
    const opciones: RequestInit =
      cuerpo === undefined
        ? { signal: control.signal }
        : { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(cuerpo), signal: control.signal };

    fetch(url, opciones)
      .then(async (respuesta) => {
        const json: unknown = await respuesta.json().catch(() => null);
        const conTipo = json != null && typeof json === "object" && "tipo" in json;
        if (!respuesta.ok && !conTipo) {
          const mensaje = json != null && typeof json === "object" && "error" in json ? String(json.error) : null;
          throw new Error(mensaje ?? `El servidor respondió ${respuesta.status}`);
        }
        return json as T;
      })
      .then((dato) => {
        if (!control.signal.aborted) setEstado({ dato, cargando: false, error: null });
      })
      .catch((error: Error) => {
        if (error.name === "AbortError" || control.signal.aborted) return;
        setEstado((e) => ({ ...e, cargando: false, error: error.message || "Error de red" }));
      });

    return () => control.abort();
    // `cuerpo` no va en las dependencias: entra por `deps`, así el llamador
    // decide cuándo se vuelve a pedir.
  }, [url, intento, ...deps]);

  return { ...estado, reintentar };
}
