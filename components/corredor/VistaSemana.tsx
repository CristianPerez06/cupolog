"use client";
// La vista Semana de CupoLog.html: lotes × días con los cupos de cada uno.
import estilos from "@/app/corredor/corredor.module.css";
import { corto, fDiaCorto, fDiaNum, fKm } from "@/lib/cliente/formato-corredor";
import type { ResultadoSolicitud } from "@/lib/sugerencias";
import { IcAviso, IcClima, IcKm, IcOk } from "./iconos";
import type { RespuestaSugerencias } from "./tipos";

const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ");

export function VistaSemana({ dato, r, onElegir }: { dato: RespuestaSugerencias; r: ResultadoSolicitud; onElegir: (loteId: string) => void }) {
  // Los lotes del grano, los que tienen cupos primero.
  const lotes = dato.lotes.filter((l) => l.grano === r.solicitud.grano);
  const total = (loteId: string) => r.dias.reduce((t, d) => t + (d.ranking.find((f) => f.loteId === loteId)?.cupos ?? 0), 0);
  lotes.sort((a, b) => total(b.id) - total(a.id) || a.productor.localeCompare(b.productor));

  return (
    <section className={estilos.panel}>
      <div className={estilos.gridwrap}>
        <table className={cx(estilos.grid, estilos.num)} id="grid">
          <thead>
            <tr>
              <th><span className={estilos.small}>Lote</span></th>
              {r.dias.map((d) => (
                <th key={d.dia} className={d.firme ? "" : estilos.tent} title={d.firme ? "Día firme" : "Día tentativo"}>
                  <div className={estilos.gd}>{fDiaCorto(d.fecha)} <span>{fDiaNum(d.fecha)}</span></div>
                  <div className={estilos.gc}>{d.enVentana ? d.cupos : "–"}</div>
                </th>
              ))}
              <th><span className={estilos.small}>Total</span></th>
            </tr>
          </thead>
          <tbody>
            {lotes.map((l) => {
              const km = l.salida[r.solicitud.destinoId]?.dias.find((x) => x.largoM != null)?.largoM;
              const bajo = l.confiabilidad.puntaje < 0.7;
              return (
                <tr key={l.id} onClick={() => onElegir(l.id)}>
                  <td>
                    <div className={estilos.vn}>{corto(l.productor)}</div>
                    <div className={cx(estilos.meta, estilos.num)}>
                      {km != null ? <span><IcKm /> {fKm(km / 1000)}</span> : null}
                      <span className={bajo ? estilos.w : ""}>{bajo ? <IcAviso /> : <IcOk />} {Math.round(l.confiabilidad.puntaje * 100)} %</span>
                    </div>
                  </td>
                  {r.dias.map((d) => {
                    if (!d.enVentana) return <td key={d.dia} />;
                    const f = d.ranking.find((x) => x.loteId === l.id);
                    if (!f) return <td key={d.dia} />;
                    if (f.motivo === "barro") return <td key={d.dia}><div className={cx(estilos.cell, estilos.out)} title={f.nota ?? ""}><IcClima clima="R" /></div></td>;
                    if (f.grupo === "fuera") return <td key={d.dia}><div className={cx(estilos.cell, estilos.out)} title={f.nota ?? ""}>—</div></td>;
                    const mod = d.editado && f.cupos !== f.sugeridos;
                    return (
                      <td key={d.dia}>
                        <div className={cx(estilos.cell, f.cupos ? estilos.has : estilos.zero, mod && estilos.mod)}>{f.cupos}</div>
                      </td>
                    );
                  })}
                  <td className={estilos.tot}>{total(l.id)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className={estilos.small} style={{ padding: "10px 16px" }}>
        Tocá un lote para ver su ruta en la vista Por día. Los días rayados son tentativos.
      </div>
    </section>
  );
}
