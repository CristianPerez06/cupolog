"use client";
// La tira de días de CupoLog.html, con 7 días: firmes (1 y 2) y tentativos (3 a 7, rayados).
// Los días fuera de la ventana y los que no tienen cupos están deshabilitados.
import estilos from "./corredor.module.css";
import { fDiaCorto, fDiaNum, plural } from "@/lib/cliente/formato-corredor";
import type { ResultadoSolicitud } from "@/lib/sugerencias";
import { IcAviso, IcOk } from "./iconos";
import { tieneCupos } from "./seleccion";

const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ");

export function TiraDias({ r, dia, onDia }: { r: ResultadoSolicitud; dia: number | null; onDia: (d: number) => void }) {
  // "completo": la solicitud ya se cubre con los días anteriores.
  let acumulado = 0;
  return (
    <div className={estilos.days} id="dias" role="group" aria-label="Días">
      {r.dias.map((d) => {
        const asignados = d.ranking.reduce((t, f) => t + f.cupos, 0);
        const completo = d.enVentana && d.cupos === 0 && acumulado >= r.cupos && r.semaforo !== "rojo";
        acumulado += asignados;
        const elegible = tieneCupos(r, d.dia);
        return (
          <button
            key={d.dia}
            type="button"
            className={cx(estilos.dbtn, !elegible && estilos.past, !d.firme && estilos.tent)}
            data-dia={d.dia}
            aria-pressed={dia === d.dia}
            disabled={!elegible}
            onClick={() => onDia(d.dia)}
          >
            <span className={estilos.dn}>{fDiaCorto(d.fecha)} <span className={estilos.dd}>{fDiaNum(d.fecha)}</span></span>
            <span className={`${estilos.cu} ${estilos.num}`}>
              {d.enVentana ? d.cupos : "–"} <small>{d.enVentana ? plural(d.cupos, "cupo", "cupos") : "fuera de ventana"}</small>
            </span>
            <span className={estilos.fl}>
              {d.libres ? <span className={estilos.lib}><IcAviso /> {d.libres} {plural(d.libres, "libre", "libres")}</span>
                : completo ? <><IcOk /> completo</>
                : <span className={estilos.etq}>{d.firme ? "firme" : "tentativo"}</span>}
            </span>
          </button>
        );
      })}
    </div>
  );
}
