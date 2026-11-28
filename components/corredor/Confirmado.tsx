"use client";
// La vista `ok` de CupoLog.html: el plan confirmado y el cronograma de cada productor.
import estilos from "@/app/corredor/corredor.module.css";
import { corto, fDiaCorto, plural } from "@/lib/cliente/formato-corredor";
import { IcOk } from "./iconos";
import type { RespuestaSugerencias } from "./tipos";

export type Confirmacion = { solicitudId: string; items: { loteId: string; dia: number; cupos: number }[] };

export function Confirmado({ dato, conf, onOtro, onVer }: { dato: RespuestaSugerencias; conf: Confirmacion; onOtro: () => void; onVer: () => void }) {
  const r = dato.solicitudes.find((x) => x.solicitud.id === conf.solicitudId);
  const destino = dato.destinos.find((d) => d.id === r?.solicitud.destinoId);
  const total = conf.items.reduce((t, i) => t + i.cupos, 0);
  const porLote = new Map<string, { dia: number; cupos: number }[]>();
  for (const i of conf.items) porLote.set(i.loteId, [...(porLote.get(i.loteId) ?? []), i].sort((a, b) => a.dia - b.dia));

  return (
    <section className={`${estilos.panel} ${estilos.okview}`}>
      <span className={`${estilos.status} ${estilos.ok}`} style={{ justifySelf: "start" }}><IcOk /> Plan confirmado</span>
      <h1>{total} {plural(total, "cupo", "cupos")} para {corto(r?.solicitud.exportador ?? "")} en {destino?.nombre}</h1>
      <p className={estilos.small} style={{ margin: 0 }}>Cada productor recibe su cronograma de carga (simulado).</p>
      <table className={estilos.num}>
        <tbody>
          {[...porLote].map(([loteId, dias]) => {
            const lote = dato.lotes.find((l) => l.id === loteId);
            const n = dias.reduce((t, d) => t + d.cupos, 0);
            return (
              <tr key={loteId}>
                <td className={estilos.strong}>{corto(lote?.productor ?? loteId)}</td>
                <td className={estilos.small}>{dias.map((d) => `${fDiaCorto(dato.dias[d.dia - 1].fecha)} ${d.cupos}`).join(" · ")}</td>
                <td className={`${estilos.r} ${estilos.strong}`}>{n} cam.</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        <button type="button" className={`${estilos.btn} ${estilos.primary}`} id="otro" onClick={onOtro}>Repartir otra solicitud</button>
        <button type="button" className={estilos.btn} id="ver" onClick={onVer}>Ver el plan</button>
      </div>
    </section>
  );
}
