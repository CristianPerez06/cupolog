"use client";
// La vista `inicio` de CupoLog.html: lugar de entrega, comprador y producto.
import { useEffect } from "react";
import estilos from "./corredor.module.css";
import { corto, fCupos, fDdMm } from "@/lib/cliente/formato-corredor";
import { IcGrano, NOMBRE_GRANO } from "./iconos";
import { compradoresDe, productosDe, type Seleccion } from "./seleccion";
import type { RespuestaSugerencias } from "./tipos";

type Props = {
  dato: RespuestaSugerencias;
  sel: Seleccion;
  onCambiar: (s: Seleccion) => void;
  onVer: () => void;
  /** Si viene de un reparto ("Cambiar"): cerrar sin cambiar nada y volver. */
  onCancelar?: () => void;
};

export function Inicio({ dato, sel, onCambiar, onVer, onCancelar }: Props) {
  // Escape también cierra, salvo durante el recorrido guiado.
  useEffect(() => {
    if (!onCancelar) return;
    const tecla = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !document.querySelector(`.${estilos.cTip}`)) onCancelar();
    };
    addEventListener("keydown", tecla);
    return () => removeEventListener("keydown", tecla);
  }, [onCancelar]);

  const compradores = sel.destinoId ? compradoresDe(dato.solicitudes, sel.destinoId) : [];
  const productos = sel.exportador ? productosDe(dato.solicitudes, sel.destinoId, sel.exportador) : [];
  const elegida = productos.find((r) => r.solicitud.id === sel.solicitudId);

  return (
    <section className={`${estilos.panel} ${estilos.start}`} style={{ position: "relative" }}>
      {onCancelar ? (
        <button type="button" className={estilos.cerrar} onClick={onCancelar} aria-label="Cerrar y volver al reparto" title="Cerrar">
          <svg className={estilos.ico} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true">
            <path d="M4 4l8 8M12 4l-8 8" />
          </svg>
        </button>
      ) : null}
      <div className={estilos.hi}>
        <h1>¿Qué cupos querés repartir?</h1>
        <p>Elegí lugar de entrega, comprador y producto. CupoLog arma el reparto de los próximos 7 días.</p>
      </div>
      <div className={estilos.field}>
        <label htmlFor="selDest">Lugar de entrega</label>
        <select
          id="selDest"
          value={sel.destinoId}
          onChange={(e) => onCambiar({ destinoId: e.target.value, exportador: "", solicitudId: "" })}
        >
          <option value="">Elegí un destino</option>
          {dato.destinos.map((d) => <option key={d.id} value={d.id}>{d.nombre}</option>)}
        </select>
      </div>
      <div className={estilos.field}>
        <label htmlFor="selComp">Comprador</label>
        <select
          id="selComp"
          value={sel.exportador}
          disabled={!sel.destinoId}
          onChange={(e) => {
            const exportador = e.target.value;
            const prods = productosDe(dato.solicitudes, sel.destinoId, exportador);
            onCambiar({ ...sel, exportador, solicitudId: prods.length === 1 ? prods[0].solicitud.id : "" });
          }}
        >
          <option value="">{sel.destinoId ? "Elegí un comprador" : "Primero elegí el destino"}</option>
          {compradores.map((c) => <option key={c} value={c}>{corto(c)}</option>)}
        </select>
      </div>
      <fieldset className={estilos.field} style={{ border: 0, padding: 0, margin: 0 }}>
        <legend style={{ fontWeight: 600, fontSize: 13, padding: 0, marginBottom: 6 }}>Producto</legend>
        {sel.exportador ? (
          <div className={estilos.chips} role="radiogroup" id="selProd" aria-label="Producto">
            {productos.map((r) => (
              <button
                key={r.solicitud.id}
                type="button"
                className={estilos.chip}
                role="radio"
                aria-checked={sel.solicitudId === r.solicitud.id}
                onClick={() => onCambiar({ ...sel, solicitudId: r.solicitud.id })}
                title={r.semaforo === "rojo" ? "No llega a tiempo" : r.semaforo === "amarillo" ? "Se cubre, con menos confianza" : "Se cubre"}
              >
                <IcGrano grano={r.solicitud.grano} />
                <span style={{ display: "inline-flex", gap: 6, alignItems: "center" }}>
                  <i className={`${estilos.sdot} ${estilos[r.semaforo]}`} aria-hidden="true" />
                  {NOMBRE_GRANO[r.solicitud.grano]}
                </span>
                {r.confirmada ? <span className={estilos.small} style={{ fontWeight: 500 }}>confirmado</span> : null}
              </button>
            ))}
          </div>
        ) : (
          <div className={estilos.empty}>Primero elegí el comprador</div>
        )}
        <div className={`${estilos.hint} ${estilos.num}`}>
          {elegida ? `${fCupos(elegida.faltan)} pendientes · vence el ${fDdMm(elegida.solicitud.hasta)}` : ""}
        </div>
      </fieldset>
      <div style={{ display: "flex", gap: 8 }}>
        {onCancelar ? (
          <button type="button" className={`${estilos.btn} ${estilos.lg}`} style={{ flex: 1 }} onClick={onCancelar}>
            Cancelar
          </button>
        ) : null}
        <button type="button" className={`${estilos.btn} ${estilos.primary} ${estilos.lg}`} style={{ flex: 2 }} id="verPlan" disabled={!elegida} onClick={onVer}>
          Ver reparto sugerido
        </button>
      </div>
    </section>
  );
}
