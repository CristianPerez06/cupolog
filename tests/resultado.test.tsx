// @vitest-environment happy-dom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Resultado } from "@/components/Tarjetas";
import { useJson } from "@/lib/cliente/useJson";

type Ruta = { tipo: "ok"; km: number } | { tipo: "error"; detalle: string };

function PruebaRuta({ acopio = "Acopio (ejemplo)" }: { acopio?: string }) {
  const pedido = useJson<Ruta>("/api/ruta", { acopio }, [acopio]);
  return (
    <Resultado
      pedido={pedido}
      calculando={{ titulo: "Buscando la ruta con menos barro…" }}
      errorTitulo="No pudimos calcular la ruta"
      sinDato={<p>Elegí un acopio</p>}
    >
      {(r) => (r.tipo === "ok" ? <p>Ruta de {r.km} km</p> : <p>Error del servidor: {r.detalle}</p>)}
    </Resultado>
  );
}

const respuesta = (cuerpo: unknown, status = 200) => Response.json(cuerpo, { status });

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("Resultado con useJson", () => {
  it("un primer pedido que falla muestra el error con Reintentar, no la tarjeta de calculando", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValueOnce(new TypeError("Failed to fetch")).mockResolvedValue(respuesta({ tipo: "ok", km: 42 })));
    render(<PruebaRuta />);

    expect(screen.getByRole("status")).toHaveProperty("textContent", expect.stringContaining("Buscando la ruta"));
    const error = await screen.findByRole("alert");
    expect(error.textContent).toContain("No pudimos calcular la ruta");
    expect(error.textContent).toContain("Failed to fetch");
    expect(screen.queryByRole("status")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Reintentar" }));
    expect(await screen.findByText("Ruta de 42 km")).toBeTruthy();
  });

  it("un 502 con { tipo } se toma como dato", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(respuesta({ tipo: "error", detalle: "Valhalla no responde" }, 502)));
    render(<PruebaRuta />);
    expect(await screen.findByText("Error del servidor: Valhalla no responde")).toBeTruthy();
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
      pedidos[1].responder(respuesta({ tipo: "ok", km: 7 }));
    });
    expect(await screen.findByText("Ruta de 7 km")).toBeTruthy();
    expect(screen.queryByRole("alert")).toBeNull();
  });
});
