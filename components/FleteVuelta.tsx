"use client";

// Pestaña "Flete de vuelta": el viaje, el resumen y la lista de cargas.
import type { ReactNode } from "react";
import { ACOPIOS, VIAJE } from "@/data/demo";
import { fArs, fKm, fMas, fMin } from "@/lib/cliente/formato";
import type { EstadoJson } from "@/lib/cliente/useJson";
import type { Recorrido, ResultadoCarga, ResultadoFlete } from "@/lib/server/flete";
import { Calculando, Resultado, TarjetaError } from "./Tarjetas";

type Ok = Extract<ResultadoFlete, { tipo: "ok" }>;

const ETIQUETA = { retirable: "Retirable hoy", demora: "Con desvíos" } as const;

function DetalleRecorrido({ carga, pedido, avisoViento }: { carga: ResultadoCarga; pedido: EstadoJson<Recorrido | { tipo: "error"; detalle: string }>; avisoViento?: ReactNode }) {
  if (pedido.cargando) return <Calculando titulo="Buscando el recorrido…" />;
  if (pedido.error) return <TarjetaError titulo="No pudimos calcular el recorrido" detalle={pedido.error} onReintentar={pedido.reintentar} />;
  const r = pedido.dato;
  if (!r) return null;
  if (r.tipo === "error") return <TarjetaError titulo="No pudimos calcular el recorrido" detalle={r.detalle} onReintentar={pedido.reintentar} />;
  const difiere = carga.desvioBase != null && carga.desvioHoy != null && Math.abs(carga.desvioHoy - carga.desvioBase) >= 1;
  return (
    <>
      <p className="recorrido">
        Recorrido A → O → D → B: {fMin(r.minutos)}, {fKm(r.km)}
        {difiere && <> · en un día seco serían {fMas(carga.desvioBase!)}</>}
        {r.seco && <> · con los cortes no hay camino: se muestra el de un día seco</>}
      </p>
      {avisoViento}
    </>
  );
}

function TarjetaCarga({
  carga,
  elegida,
  interesa,
  onElegir,
  onInteresa,
  recorrido,
  avisoViento,
}: {
  carga: ResultadoCarga;
  elegida: boolean;
  interesa: boolean;
  onElegir: () => void;
  onInteresa: () => void;
  recorrido: EstadoJson<Recorrido | { tipo: "error"; detalle: string }>;
  avisoViento?: ReactNode;
}) {
  const desvio = carga.desvioHoy ?? carga.desvioBase;
  return (
    <li className={`carga ${carga.estado}${elegida ? " elegida" : ""}`}>
      <button type="button" className="carga-principal" aria-pressed={elegida} onClick={onElegir}>
        <span className="carga-fila">
          <strong>{carga.productor}</strong>
          <span className="carga-desvio">{desvio == null ? "—" : fMas(desvio)}</span>
        </span>
        <span className="carga-fila suave">
          <span>
            {carga.toneladas} t · {carga.detalle}
          </span>
          <span>{fArs(carga.tarifa_ars)}</span>
        </span>
        <span className="carga-ruta">
          {carga.origen_nombre} → {carga.destino_nombre}
        </span>
        <span className="carga-fila">
          <span className={`badge ${carga.estado}`}>{carga.estado === "cortado" ? carga.motivo : ETIQUETA[carga.estado]}</span>
          <span className="suave">hasta las {carga.ventana_hasta}</span>
        </span>
      </button>
      {elegida && <DetalleRecorrido carga={carga} pedido={recorrido} avisoViento={avisoViento} />}
      {carga.estado !== "cortado" && (
        <button type="button" className={`boton-secundario interesa${interesa ? " activo" : ""}`} aria-pressed={interesa} onClick={onInteresa}>
          {interesa ? "✓ Me interesa" : "Me interesa"}
        </button>
      )}
    </li>
  );
}

export function FleteVuelta({
  pedido,
  cargaId,
  onElegir,
  interesadas,
  onInteresa,
  recorrido,
  avisoViento,
}: {
  pedido: EstadoJson<ResultadoFlete>;
  cargaId: string | null;
  onElegir: (id: string | null) => void;
  interesadas: Set<string>;
  onInteresa: (id: string) => void;
  recorrido: EstadoJson<Recorrido | { tipo: "error"; detalle: string }>;
  /** Aviso de viento del recorrido de la carga elegida. */
  avisoViento?: ReactNode;
}) {
  const acopio = ACOPIOS.find((a) => a.id === VIAJE.desde_acopio_id)!;
  return (
    <div className="flete">
      <p className="viaje">
        <strong>{VIAJE.camion}</strong>
        <br />
        Descargó en {acopio.nombre} y vuelve vacío a {VIAJE.hasta_nombre}.
      </p>
      <Resultado
        pedido={pedido}
        calculando={{
          titulo: "Calculando los desvíos de cada carga…",
          detalle: "La primera vez puede tardar unos 20 segundos: después queda guardado.",
        }}
        errorTitulo="No pudimos calcular el flete"
      >
        {(r) =>
          r.tipo === "error" ? (
            <TarjetaError titulo="No pudimos calcular el flete" detalle={r.detalle} onReintentar={pedido.reintentar} />
          ) : (
            <Lista r={r} cargaId={cargaId} onElegir={onElegir} interesadas={interesadas} onInteresa={onInteresa} recorrido={recorrido} avisoViento={avisoViento} />
          )
        }
      </Resultado>
    </div>
  );
}

function Lista({
  r,
  cargaId,
  onElegir,
  interesadas,
  onInteresa,
  recorrido,
  avisoViento,
}: {
  r: Ok;
  cargaId: string | null;
  onElegir: (id: string | null) => void;
  interesadas: Set<string>;
  onInteresa: (id: string) => void;
  recorrido: EstadoJson<Recorrido | { tipo: "error"; detalle: string }>;
  avisoViento?: ReactNode;
}) {
  const levantables = r.cargas.filter((c) => c.estado !== "cortado").length;
  return (
    <>
      <p className="nota">
        Directo de vuelta hoy: {r.directoHoy == null ? "sin camino" : fMin(r.directoHoy)}
        {r.directoBase != null && r.directoHoy != null && Math.abs(r.directoHoy - r.directoBase) >= 1 && ` (en un día seco, ${fMin(r.directoBase)})`}
      </p>
      <p className="resumen-flete">
        <strong>
          {levantables} de {r.cargas.length}
        </strong>{" "}
        cargas se pueden levantar hoy
      </p>
      <ul className="cargas">
        {r.cargas.map((c) => (
          <TarjetaCarga
            key={c.id}
            carga={c}
            elegida={c.id === cargaId}
            interesa={interesadas.has(c.id)}
            onElegir={() => onElegir(c.id === cargaId ? null : c.id)}
            onInteresa={() => onInteresa(c.id)}
            recorrido={recorrido}
            avisoViento={avisoViento}
          />
        ))}
      </ul>
    </>
  );
}
