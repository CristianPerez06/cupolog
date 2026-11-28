"use client";

// Los pins en el navegador. Las escrituras van siempre por /api/pins. Para
// enterarse de los cambios: con Supabase, Realtime; sin Supabase, cada 3 s.
import { useCallback, useEffect, useRef, useState } from "react";
import { configSupabase } from "@/lib/config-supabase";
import type { LngLat } from "@/lib/geo";
import type { Pin, TipoPin } from "@/lib/tipos";

const CADA_MS = 3000;

/** Firma de la lista: cambia solo si cambian los ids o los tipos. */
export const firmaPins = (pins: Pin[]) => pins.map((p) => `${p.id}:${p.tipo}`).join(",");

export function usePins() {
  const [pins, setPins] = useState<Pin[]>([]);
  const firma = useRef("");

  const leer = useCallback(async () => {
    try {
      const respuesta = await fetch("/api/pins", { cache: "no-store" });
      if (!respuesta.ok) return;
      const { pins: nuevos } = (await respuesta.json()) as { pins: Pin[] };
      const f = firmaPins(nuevos);
      if (f !== firma.current) {
        firma.current = f;
        setPins(nuevos);
      }
    } catch {
      // Sin red: se queda con la última lista que vio.
    }
  }, []);

  useEffect(() => {
    leer();
    const config = configSupabase();
    if (!config) {
      const reloj = setInterval(leer, CADA_MS);
      return () => clearInterval(reloj);
    }
    let cancelado = false;
    let quitar: (() => void) | undefined;
    import("@supabase/supabase-js").then(({ createClient }) => {
      if (cancelado) return;
      const sb = createClient(config.url, config.key, { auth: { persistSession: false } });
      const canal = sb
        .channel("pins")
        .on("postgres_changes", { event: "*", schema: "public", table: "pins" }, () => leer())
        .subscribe();
      quitar = () => {
        sb.removeChannel(canal);
      };
    });
    return () => {
      cancelado = true;
      quitar?.();
    };
  }, [leer]);

  const crear = useCallback(
    async (punto: LngLat, tipo: TipoPin, nota: string) => {
      const respuesta = await fetch("/api/pins", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ lat: punto[1], lon: punto[0], tipo, nota }),
      });
      if (!respuesta.ok) throw new Error((await respuesta.json().catch(() => null))?.error ?? `Error ${respuesta.status}`);
      await leer();
    },
    [leer],
  );

  const borrar = useCallback(
    async (id: string) => {
      await fetch(`/api/pins?id=${encodeURIComponent(id)}`, { method: "DELETE" });
      await leer();
    },
    [leer],
  );

  const borrarTodos = useCallback(async () => {
    await fetch("/api/pins?todos=1", { method: "DELETE" });
    await leer();
  }, [leer]);

  return { pins, crear, borrar, borrarTodos };
}
