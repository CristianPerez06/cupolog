// @vitest-environment happy-dom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { VeredictoRuta } from "@/components/App";
import type { ResultadoRuta } from "@/lib/server/rutear";
import { useJson } from "@/lib/cliente/useJson";

const ok = (km: number): ResultadoRuta => {
  const resumen = { km, minutos: 60, linea: [] as [number, number][], rojoKm: 0, amarilloKm: 0, rojoExtremoKm: 0 };
  return {
    tipo: "ok", normal: resumen, alternativa: null, extraMin: 0, extraKm: 0, sinCaminoLimpio: false,
    normalPasaPorPin: false, pasaPorPin: false, cortes: [], perimetroKm: 0, vueltas: 1,
  };
};

function PruebaRuta({ acopio = "Acopio (ejemplo)" }: { acopio?: string }) {
  const pedido = useJson<ResultadoRuta>("/api/ruta", { acopio }, [acopio]);
  return <VeredictoRuta ruta={pedido.dato} cargando={pedido.cargando} error={pedido.error} reintentar={pedido.reintentar} alerta={null} viento={null} />;
}

const respuesta = (cuerpo: unknown, status = 200) => Response.json(cuerpo, { status });

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("Resultado con useJson", () => {
  it("un primer pedido que falla muestra el error con Reintentar, no la tarjeta de calculando", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValueOnce(new TypeError("Failed to fetch")).mockResolvedValue(respuesta(ok(42))));
    render(<PruebaRuta />);

    expect(screen.getByRole("status").textContent).toContain("Buscando la ruta");
    expect(await screen.findByText("No pudimos calcular la ruta")).toBeTruthy();
    expect(screen.getByText("Failed to fetch")).toBeTruthy();
    expect(screen.queryByRole("status")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Reintentar" }));
    expect(await screen.findByText("Hoy se llega")).toBeTruthy();
    expect(screen.getByText("42,0 km")).toBeTruthy();
  });

  it("un 502 con { tipo: 'error' } muestra el detalle del servidor", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(respuesta({ tipo: "error", detalle: "Valhalla no responde" }, 502)));
    render(<PruebaRuta />);
    expect(await screen.findByText("Valhalla no responde")).toBeTruthy();
    expect(screen.getByText("No pudimos calcular la ruta")).toBeTruthy();
  });

  it("al cambiar dos veces seguidas se cancela el primero y solo se ve el segundo", async () => {
    const pedidos: { cuerpo: string; signal: AbortSignal; responder: (r: Response) => void }[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn((_url: string, init: RequestInit) =>
        new Promise<Response>((resolve, reject) => {
          init.signal?.addEventListener("abort", () => reject(new DOMException("abortado", "AbortError")));
          pedidos.push({ cuerpo: String(init.body), signal: init.signal!, responder: resolve });
        }),
      ),
    );

    function Cambiante() {
      const [acopio, setAcopio] = useState("Primero (ejemplo)");
      return (
        <>
          <button type="button" onClick={() => setAcopio("Segundo (ejemplo)")}>cambiar</button>
          <PruebaRuta acopio={acopio} />
        </>
      );
    }
    render(<Cambiante />);
    fireEvent.click(screen.getByRole("button", { name: "cambiar" }));

    expect(pedidos).toHaveLength(2);
    expect(pedidos[0].signal.aborted).toBe(true);
    await act(async () => {
      pedidos[1].responder(respuesta(ok(7)));
    });
    expect(await screen.findByText("7,0 km")).toBeTruthy();
    expect(screen.queryByText("No pudimos calcular la ruta")).toBeNull();
  });
});
