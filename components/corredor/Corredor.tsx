"use client";
// CupoLog: el estado de la pantalla (vista, selección, día, lote, ediciones) y
// los pedidos a la API. Las vistas son las de CupoLog.html: inicio, reparto y
// confirmación.
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import estilos from "./corredor.module.css";
import { useJson } from "@/lib/cliente/useJson";
import type { Ediciones } from "@/lib/sugerencias";
import type { ModoCorredor } from "@/lib/tipos";
import { Confirmado, type Confirmacion } from "./Confirmado";
import { Encabezado } from "./Encabezado";
import { Inicio } from "./Inicio";
import { Recorrido, type ControlRecorrido } from "./Recorrido";
import { Reparto } from "./Reparto";
import { completar, primerDiaConCupos, tieneCupos, type Seleccion } from "./seleccion";
import type { RespuestaSugerencias } from "./tipos";

type Vista = "inicio" | "plan" | "ok";

const SIN_SELECCION: Seleccion = { destinoId: "", exportador: "", solicitudId: "" };

export function Corredor({ modo, etiqueta }: { modo: ModoCorredor; etiqueta: string }) {
  const [vista, setVista] = useState<Vista>("inicio");
  const [sel, setSel] = useState<Seleccion>(SIN_SELECCION);
  /** La selección del reparto desde el que se tocó "Cambiar": permite cancelar y volver. */
  const [selAnterior, setSelAnterior] = useState<Seleccion | null>(null);
  const [vistaPlan, setVistaPlan] = useState<"dia" | "semana">("dia");
  const [dia, setDia] = useState(1);
  const [loteSel, setLoteSel] = useState<string | null>(null);
  const [ediciones, setEdiciones] = useState<Ediciones>({});
  const [insistir, setInsistir] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [confirmacion, setConfirmacion] = useState<Confirmacion | null>(null);
  const [recarga, setRecarga] = useState(0);
  const [aviso, setAviso] = useState<string | null>(null);
  const recorrido = useRef<ControlRecorrido>(null);

  const cuerpo = useMemo(() => ({ modo, ediciones }), [modo, ediciones]);
  const { dato, cargando, error } = useJson<RespuestaSugerencias>("/api/corredor/sugerencias", cuerpo, [cuerpo, recarga]);

  const toast = useCallback((texto: string) => setAviso(texto), []);
  useEffect(() => {
    if (!aviso) return;
    const t = setTimeout(() => setAviso(null), 3600);
    return () => clearTimeout(t);
  }, [aviso]);

  const r = dato?.solicitudes.find((x) => x.solicitud.id === sel.solicitudId) ?? null;

  // El día que se ve: el que tocó el corredor si tiene cupos y, si no (fuera de
  // la ventana o sin cupos con el plan nuevo), el primero con cupos. `null` si
  // la solicitud no tiene cupos en ningún día.
  const diaElegido = r ? (tieneCupos(r, dia) ? dia : primerDiaConCupos(r)) : null;

  const emitir = (evento: string) => recorrido.current?.emitir(evento);

  const elegir = (s: Seleccion) => {
    setSel(s);
    setInsistir(false);
    setLoteSel(null);
    const nueva = dato?.solicitudes.find((x) => x.solicitud.id === s.solicitudId);
    if (nueva) setDia(primerDiaConCupos(nueva) ?? 1);
  };

  const editar = (loteId: string, delta: number) => {
    if (!r || diaElegido == null) return;
    const d = r.dias[diaElegido - 1];
    if (delta > 0 && d.libres <= 0) {
      toast("No hay cupos libres ese día. Quitale uno a otro lote primero.");
      return;
    }
    const reparto: Record<string, number> = {};
    for (const s of d.sugeridas) reparto[s.loteId] = (reparto[s.loteId] ?? 0) + s.cupos;
    reparto[loteId] = Math.max(0, (reparto[loteId] ?? 0) + delta);
    setEdiciones((e) => ({ ...e, [r.solicitud.id]: { ...(e[r.solicitud.id] ?? {}), [diaElegido]: reparto } }));
    setLoteSel(loteId);
    setInsistir(false);
    emitir("editar");
  };

  const volver = () => {
    if (!r) return;
    setEdiciones((e) => {
      const { [r.solicitud.id]: _, ...resto } = e;
      return resto;
    });
    setInsistir(false);
    emitir("volver");
  };

  const confirmar = async () => {
    if (!r) return;
    const items = r.dias.flatMap((d) => d.sugeridas.map((s) => ({ loteId: s.loteId, dia: s.dia, cupos: s.cupos })));
    const libres = r.dias.reduce((t, d) => t + (d.enVentana ? d.libres : 0), 0);
    if (items.length === 0) return;
    if (libres > 0 && !insistir) {
      setInsistir(true);
      toast(libres === 1 ? "Queda 1 cupo libre. Asignalo o confirmá igual." : `Quedan ${libres} cupos libres. Asignalos o confirmá igual.`);
      return;
    }
    setEnviando(true);
    try {
      const respuesta = await fetch("/api/corredor/asignaciones", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ modo, solicitudId: r.solicitud.id, items }),
      });
      const json = (await respuesta.json().catch(() => null)) as { error?: string } | null;
      if (!respuesta.ok) {
        toast(json?.error ?? `No se pudo confirmar (${respuesta.status})`);
        return;
      }
      setConfirmacion({ solicitudId: r.solicitud.id, items });
      setEdiciones((e) => {
        const { [r.solicitud.id]: _, ...resto } = e;
        return resto;
      });
      setInsistir(false);
      setVista("ok");
      setRecarga((n) => n + 1);
      document.getElementById("cupolog")?.scrollTo({ top: 0 });
      emitir("confirmar");
    } catch {
      toast("No se pudo confirmar: revisá la conexión.");
    } finally {
      setEnviando(false);
    }
  };

  /** Volver a empezar: lo usa el recorrido guiado (en la demo borra lo confirmado). */
  const reiniciar = useCallback(async () => {
    if (modo === "demo") await fetch("/api/corredor/reiniciar", { method: "POST", body: JSON.stringify({ modo: "demo" }) }).catch(() => null);
    setVista("inicio");
    setSel(SIN_SELECCION);
    setSelAnterior(null);
    setVistaPlan("dia");
    setDia(1);
    setLoteSel(null);
    setEdiciones({});
    setInsistir(false);
    setConfirmacion(null);
    setRecarga((n) => n + 1);
    document.getElementById("cupolog")?.scrollTo({ top: 0 });
  }, [modo]);

  let contenido: ReactNode;
  if (!dato) {
    contenido = (
      <section className={`${estilos.panel} ${estilos.start}`}>
        <p className={estilos.small} style={{ margin: 0 }}>{error ? `No se pudo cargar el reparto: ${error}` : "Calculando el reparto…"}</p>
      </section>
    );
  } else if (vista === "ok" && confirmacion) {
    contenido = (
      <Confirmado
        dato={dato}
        conf={confirmacion}
        onOtro={() => { setSel(SIN_SELECCION); setSelAnterior(null); setVista("inicio"); }}
        onVer={() => setVista("plan")}
      />
    );
  } else if (vista === "plan" && r) {
    contenido = (
      <Reparto
        modo={modo}
        dato={dato}
        r={r}
        sel={sel}
        vista={vistaPlan}
        dia={diaElegido}
        loteSel={loteSel}
        editada={Object.keys(ediciones[r.solicitud.id] ?? {}).length > 0}
        insistir={insistir}
        enviando={enviando}
        cargando={cargando}
        onSeleccion={(s) => { elegir(s); emitir("seleccion"); }}
        onCambiar={() => {
          setSelAnterior(sel);
          setVista("inicio");
        }}
        onVista={(v) => { setVistaPlan(v); emitir("vista"); }}
        onDia={(d) => { setDia(d); emitir("dia"); }}
        onLote={(id) => {
          setLoteSel(id);
          if (vistaPlan === "semana") {
            const d = r.dias.find((x) => x.ranking.some((f) => f.loteId === id && f.cupos > 0));
            if (d) setDia(d.dia);
            setVistaPlan("dia");
          }
          emitir("lote");
        }}
        onEditar={editar}
        onVolver={volver}
        onConfirmar={confirmar}
      />
    );
  } else {
    contenido = (
      <Inicio
        dato={dato}
        sel={sel}
        onCambiar={(s) => {
          const evento = s.destinoId !== sel.destinoId ? "destino" : s.exportador !== sel.exportador ? "comprador" : "producto";
          setSel(s);
          emitir(evento);
        }}
        onCancelar={selAnterior ? () => {
          setSel(selAnterior);
          setSelAnterior(null);
          setVista("plan");
        } : undefined}
        onVer={() => {
          setSelAnterior(null);
          const s = completar(dato.solicitudes, sel);
          elegir(s);
          setVistaPlan("dia");
          setVista("plan");
          document.getElementById("cupolog")?.scrollTo({ top: 0 });
          emitir("plan");
        }}
      />
    );
  }

  return (
    <>
      <Encabezado etiqueta={etiqueta} onRecorrido={modo === "demo" ? () => recorrido.current?.empezar() : undefined} />
      <main className={estilos.main}>
        <div className={estilos.wrap}>{contenido}</div>
      </main>
      {aviso ? <div className={estilos.toast} role="status">{aviso}</div> : null}
      {modo === "demo" ? <Recorrido ref={recorrido} listo={!!dato} onEmpezar={reiniciar} /> : null}
    </>
  );
}
