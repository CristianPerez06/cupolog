"use client";
// La tira de días de CupoLog.html, con los 7 días iguales. Lo único que los
// distingue: los días fuera de la ventana y los que no tienen cupos están
// deshabilitados.
import estilos from "./corredor.module.css";
import { fDiaCorto, fDiaNum, plural } from "@/lib/cliente/formato-corredor";
import type { ResultadoSolicitud } from "@/lib/sugerencias";
import { IcAviso } from "./iconos";
import { tieneCupos } from "./seleccion";

const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ");

export function TiraDias({ r, dia, onDia }: { r: ResultadoSolicitud; dia: number | null; onDia: (d: number) => void }) {
  return (
    <div className={estilos.days} id="dias" role="group" aria-label="Días">
      {r.dias.map((d) => {
        const elegible = tieneCupos(r, d.dia);
        return (
          <button
            key={d.dia}
            type="button"
            className={cx(estilos.dbtn, !elegible && estilos.past)}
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
              {d.libres ? <span className={estilos.lib}><IcAviso /> {d.libres} {plural(d.libres, "libre", "libres")}</span> : null}
            </span>
          </button>
        );
      })}
    </div>
  );
}
