import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { NuevaAsignacion } from "@/lib/server/almacen-corredor";
import type { EstadoAsignacion } from "@/lib/tipos-corredor";

let dir: string;

// Cada test importa el módulo de cero (sin lo guardado en memoria) y con
// process.cwd() en un directorio temporal, así .data/ queda ahí.
async function cargar() {
  vi.resetModules();
  return import("@/lib/server/almacen-corredor");
}

const nueva = (cambios: Partial<NuevaAsignacion> = {}): NuevaAsignacion => ({
  modo: "demo", solicitudId: "sol-01", loteId: "lote-01", toneladas: 60, dia: "2025-08-17",
  transportista: "Transportes del Sur (ejemplo)", probAlAceptar: 0.9, ...cambios,
});

beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), "corredor-"));
  vi.spyOn(process, "cwd").mockReturnValue(dir);
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "");
});
afterEach(async () => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  await rm(dir, { recursive: true, force: true });
});

describe("asignaciones", () => {
  it("se crean planificadas, se guardan en disco y siguen ahí al reiniciar el servidor", async () => {
    let almacen = await cargar();
    const [a] = await almacen.crearAsignaciones([nueva()]);
    expect(a).toMatchObject({ estado: "planificada", toneladas: 60, modo: "demo" });
    expect(a.id).toBeTruthy();
    expect(almacen.versionCorredor()).toBe(1);

    const enDisco = JSON.parse(await readFile(join(dir, ".data", "asignaciones.json"), "utf8"));
    expect(enDisco).toHaveLength(1);

    almacen = await cargar();
    expect(await almacen.listarAsignaciones("demo")).toEqual([a]);
    expect(await almacen.obtenerAsignacion(a.id)).toEqual(a);
  });

  it("varias juntas: si una es inválida, no se guarda ninguna", async () => {
    const almacen = await cargar();
    await expect(
      almacen.crearAsignaciones([nueva(), nueva({ loteId: "lote-02" }), nueva({ toneladas: 45 })]),
    ).rejects.toBeInstanceOf(almacen.ErrorAlmacen);
    expect(await almacen.listarAsignaciones("demo")).toEqual([]);
    expect(almacen.versionCorredor()).toBe(0);

    const creadas = await almacen.crearAsignaciones([nueva(), nueva({ loteId: "lote-02" })]);
    expect(creadas).toHaveLength(2);
  });

  it("rechaza un estado inválido al crear y al cambiar", async () => {
    const almacen = await cargar();
    await expect(almacen.crearAsignaciones([nueva({ estado: "cancelada" as EstadoAsignacion })])).rejects.toThrow("Estado inválido");
    const [a] = await almacen.crearAsignaciones([nueva()]);
    await expect(almacen.cambiarEstado(a.id, "cancelada" as EstadoAsignacion)).rejects.toThrow("Estado inválido");
    expect((await almacen.obtenerAsignacion(a.id))?.estado).toBe("planificada");
  });

  it("los modos están separados", async () => {
    const almacen = await cargar();
    await almacen.crearAsignaciones([nueva()]);
    await almacen.crearAsignaciones([nueva({ modo: "vivo", loteId: "lote-05" })]);
    expect((await almacen.listarAsignaciones("demo")).map((a) => a.loteId)).toEqual(["lote-01"]);
    expect((await almacen.listarAsignaciones("vivo")).map((a) => a.loteId)).toEqual(["lote-05"]);
  });

  it("quitar cambia el estado a quitada sin borrarla", async () => {
    const almacen = await cargar();
    const [a] = await almacen.crearAsignaciones([nueva()]);
    const quitada = await almacen.cambiarEstado(a.id, "quitada");
    expect(quitada?.estado).toBe("quitada");
    expect(await almacen.listarAsignaciones("demo")).toHaveLength(1);
    expect(await almacen.cambiarEstado("no-existe", "quitada")).toBeNull();
  });
});

describe("eventos y reiniciar", () => {
  it("lista los eventos por asignación y valida el tipo", async () => {
    const almacen = await cargar();
    const [a, b] = await almacen.crearAsignaciones([nueva(), nueva({ loteId: "lote-02" })]);
    await almacen.crearEvento({ modo: "demo", asignacionId: a.id, tipo: "sali", lat: null, lon: null, momento: "2025-08-17T10:00:00Z" });
    await almacen.crearEvento({ modo: "demo", asignacionId: a.id, tipo: "me_encaje", lat: -32.8, lon: -60.9, momento: "2025-08-17T11:00:00Z" });
    await almacen.crearEvento({ modo: "demo", asignacionId: b.id, tipo: "sali", lat: null, lon: null });
    expect((await almacen.listarEventos("demo", a.id)).map((e) => e.tipo)).toEqual(["sali", "me_encaje"]);
    expect(await almacen.listarEventos("demo")).toHaveLength(3);
    await expect(
      almacen.crearEvento({ modo: "demo", asignacionId: a.id, tipo: "volqué" as "sali", lat: null, lon: null }),
    ).rejects.toThrow("Evento inválido");
  });

  it("reiniciar borra solo el modo pedido", async () => {
    let almacen = await cargar();
    const [a] = await almacen.crearAsignaciones([nueva()]);
    const [v] = await almacen.crearAsignaciones([nueva({ modo: "vivo" })]);
    await almacen.crearEvento({ modo: "demo", asignacionId: a.id, tipo: "sali", lat: null, lon: null });
    await almacen.crearEvento({ modo: "vivo", asignacionId: v.id, tipo: "sali", lat: null, lon: null });

    await almacen.reiniciar("demo");
    expect(await almacen.listarAsignaciones("demo")).toEqual([]);
    expect(await almacen.listarEventos("demo")).toEqual([]);

    almacen = await cargar();
    expect(await almacen.listarAsignaciones("vivo")).toHaveLength(1);
    expect(await almacen.listarEventos("vivo")).toHaveLength(1);
  });
});
