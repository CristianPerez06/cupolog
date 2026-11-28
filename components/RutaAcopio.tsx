"use client";

// Pestaña "Ruta al acopio": desde dónde, hasta dónde y el veredicto.
import { ACOPIOS } from "@/data/demo";
import { fKm, fMas, fMin } from "@/lib/cliente/formato";
import type { EstadoJson } from "@/lib/cliente/useJson";
import type { ResultadoRuta, ResumenRuta } from "@/lib/server/rutear";
import type { ReactNode } from "react";
import type { Campo } from "@/lib/tipos";
import { Resultado, TarjetaError } from "./Tarjetas";

type Ok = Extract<ResultadoRuta, { tipo: "ok" }>;

const barro = (r: ResumenRuta) => r.rojoKm;

function Tabla({ r }: { r: Ok }) {
  const filas: [string, ResumenRuta, boolean][] = [["De siempre", r.normal, !!r.alternativa]];
  if (r.alternativa) filas.push(["Con menos barro", r.alternativa, false]);
  return (
    <table className="tabla-ruta">
      <thead>
        <tr>
          <th scope="col">Ruta</th>
          <th scope="col">Tiempo</th>
          <th scope="col">Distancia</th>
          <th scope="col">Barro</th>
        </tr>
      </thead>
      <tbody>
        {filas.map(([nombre, x, tachada]) => (
          <tr key={nombre} className={tachada ? "tachada" : undefined}>
            <th scope="row">{nombre}</th>
            <td>{fMin(x.minutos)}</td>
            <td>{fKm(x.km)}</td>
            <td>{fKm(barro(x))}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function VeredictoRuta({ r, onReintentar, avisoViento }: { r: ResultadoRuta; onReintentar: () => void; avisoViento?: ReactNode }) {
  if (r.tipo === "error") return <TarjetaError titulo="No pudimos calcular la ruta" detalle={r.detalle} onReintentar={onReintentar} />;
  if (r.tipo === "sin-camino") {
    return (
      <div className="tarjeta veredicto rojo" role="status">
        <strong>No hay camino</strong>
        <p>Valhalla no encuentra cómo llegar en camión desde ese campo hasta el acopio.</p>
      </div>
    );
  }

  const elegida = r.alternativa ?? r.normal;
  let clase: "verde" | "amarillo" | "rojo";
  let titulo: string;
  let texto: string;
  if (r.sinCaminoLimpio) {
    clase = "rojo";
    titulo = "No se llega hoy sin pasar por barro";
    texto = r.alternativa
      ? `La ruta con menos barro tiene ${fKm(barro(elegida))} en rojo; la de siempre, ${fKm(barro(r.normal))}.`
      : `La ruta de siempre tiene ${fKm(barro(r.normal))} en rojo y no encontramos una con menos.`;
    if (r.pasaPorPin) texto += " Y pasa por un camino reportado como cortado.";
  } else if (r.alternativa) {
    clase = "amarillo";
    titulo = `Se llega, con desvío: ${fMas(r.extraMin)}`;
    const esquiva = [
      barro(r.normal) > 0 ? `${fKm(barro(r.normal))} de barro` : null,
      r.normalPasaPorPin ? "un camino reportado como cortado" : null,
    ].filter(Boolean);
    texto = esquiva.length ? `Esquiva ${esquiva.join(" y ")} de la ruta de siempre.` : "Toma otro camino para esquivar el barro.";
  } else {
    clase = "verde";
    titulo = "Hoy se llega";
    texto = "La ruta de siempre está transitable.";
  }

  return (
    <div className={`tarjeta veredicto ${clase}`} role="status">
      <strong>{titulo}</strong>
      <p>{texto}</p>
      <Tabla r={r} />
      {avisoViento}
      {elegida.amarilloKm > 0.1 && <p className="aviso">Tiene {fKm(elegida.amarilloKm)} de caminos regulares (amarillo): andá con cuidado.</p>}
      {elegida.rojoExtremoKm >= 0.3 && (
        <p className="aviso">
          La salida del campo (o la llegada) tiene {fKm(elegida.rojoExtremoKm)} de barro: ese pedazo no se puede esquivar.
        </p>
      )}
      <p className="nota">
        {r.cortes.length
          ? `${r.cortes.length} ${r.cortes.length === 1 ? "corte" : "cortes"}${r.perimetroKm > 0 ? ` (${fKm(r.perimetroKm)} de perímetro)` : ""} · `
          : ""}
        {r.vueltas} {r.vueltas === 1 ? "vuelta" : "vueltas"} a Valhalla
      </p>
    </div>
  );
}

export function RutaAcopio({
  campo,
  acopioId,
  eligiendoCampo,
  onCambiarCampo,
  onAcopio,
  pedido,
  avisoViento,
}: {
  campo: Campo;
  acopioId: string;
  eligiendoCampo: boolean;
  onCambiarCampo: (eligiendo: boolean) => void;
  onAcopio: (id: string) => void;
  pedido: EstadoJson<ResultadoRuta>;
  /** Aviso de viento de la ruta elegida (camión cargado). */
  avisoViento?: ReactNode;
}) {
  return (
    <div className="ruta-acopio">
      <div className="campo-fila">
        <span className="campo-etiqueta">Desde</span>
        <span className="campo-valor">{eligiendoCampo ? "Tocá el mapa para elegir el campo" : campo.nombre}</span>
        <button type="button" className="boton-secundario" onClick={() => onCambiarCampo(!eligiendoCampo)}>
          {eligiendoCampo ? "Cancelar" : "Cambiar"}
        </button>
      </div>
      <label className="campo-fila">
        <span className="campo-etiqueta">Hasta</span>
        <select className="campo-valor" value={acopioId} onChange={(e) => onAcopio(e.target.value)}>
          <optgroup label="Terminales portuarias">
            {ACOPIOS.filter((a) => a.puerto).map((a) => (
              <option key={a.id} value={a.id}>{a.nombre}</option>
            ))}
          </optgroup>
          <optgroup label="Acopios">
            {ACOPIOS.filter((a) => !a.puerto).map((a) => (
              <option key={a.id} value={a.id}>{a.nombre}</option>
            ))}
          </optgroup>
        </select>
      </label>
      <Resultado
        pedido={pedido}
        calculando={{
          titulo: "Buscando la ruta con menos barro…",
          detalle: "Valhalla responde de a un pedido por segundo: puede tardar unos segundos.",
        }}
        errorTitulo="No pudimos calcular la ruta"
      >
        {(r) => <VeredictoRuta r={r} onReintentar={pedido.reintentar} avisoViento={avisoViento} />}
      </Resultado>
    </div>
  );
}
