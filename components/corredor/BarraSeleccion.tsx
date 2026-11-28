"use client";
// Los tres selectores arriba del reparto: cambiar uno actualiza el reparto en el lugar.
import estilos from "@/app/corredor/corredor.module.css";
import { corto } from "@/lib/cliente/formato-corredor";
import { NOMBRE_GRANO } from "./iconos";
import { compradoresDe, completar, productosDe, type Seleccion } from "./seleccion";
import type { RespuestaSugerencias } from "./tipos";

export function BarraSeleccion({ dato, sel, onCambiar }: { dato: RespuestaSugerencias; sel: Seleccion; onCambiar: (s: Seleccion) => void }) {
  const compradores = compradoresDe(dato.solicitudes, sel.destinoId);
  const productos = productosDe(dato.solicitudes, sel.destinoId, sel.exportador);
  const cambiar = (s: Seleccion) => onCambiar(completar(dato.solicitudes, s));
  return (
    <div className={estilos.selbar} id="barraSel">
      <div className={estilos.field}>
        <label htmlFor="barDest">Lugar de entrega</label>
        <select id="barDest" value={sel.destinoId} onChange={(e) => cambiar({ ...sel, destinoId: e.target.value })}>
          {dato.destinos.map((d) => <option key={d.id} value={d.id}>{d.nombre}</option>)}
        </select>
      </div>
      <div className={estilos.field}>
        <label htmlFor="barComp">Comprador</label>
        <select id="barComp" value={sel.exportador} onChange={(e) => cambiar({ ...sel, exportador: e.target.value })}>
          {compradores.map((c) => <option key={c} value={c}>{corto(c)}</option>)}
        </select>
      </div>
      <div className={estilos.field}>
        <label htmlFor="barProd">Producto</label>
        <select id="barProd" value={sel.solicitudId} onChange={(e) => cambiar({ ...sel, solicitudId: e.target.value })}>
          {productos.map((r) => <option key={r.solicitud.id} value={r.solicitud.id}>{NOMBRE_GRANO[r.solicitud.grano]}</option>)}
        </select>
      </div>
    </div>
  );
}
