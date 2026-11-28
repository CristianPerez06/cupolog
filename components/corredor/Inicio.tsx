"use client";
// La vista `inicio` de CupoLog.html: lugar de entrega, comprador y producto.
import estilos from "@/app/corredor/corredor.module.css";
import { corto, fCupos, fDdMm } from "@/lib/cliente/formato-corredor";
import { IcGrano, NOMBRE_GRANO } from "./iconos";
import { compradoresDe, productosDe, type Seleccion } from "./seleccion";
import type { RespuestaSugerencias } from "./tipos";

type Props = {
  dato: RespuestaSugerencias;
  sel: Seleccion;
  onCambiar: (s: Seleccion) => void;
  onVer: () => void;
};

export function Inicio({ dato, sel, onCambiar, onVer }: Props) {
  const compradores = sel.destinoId ? compradoresDe(dato.solicitudes, sel.destinoId) : [];
  const productos = sel.exportador ? productosDe(dato.solicitudes, sel.destinoId, sel.exportador) : [];
  const elegida = productos.find((r) => r.solicitud.id === sel.solicitudId);

  return (
    <section className={`${estilos.panel} ${estilos.start}`}>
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
                title={r.semaforo === "rojo" ? "No llega a tiempo" : r.semaforo === "amarillo" ? "Se cubre con días tentativos" : "Se cubre"}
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
      <button type="button" className={`${estilos.btn} ${estilos.primary} ${estilos.lg}`} id="verPlan" disabled={!elegida} onClick={onVer}>
        Ver reparto sugerido
      </button>
    </section>
  );
}
