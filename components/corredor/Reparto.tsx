"use client";
// La vista `plan` de CupoLog.html: la solicitud elegida, la tira de días, el
// ranking del día con el mapa (o la vista Semana) y el pie para confirmar.
import estilos from "./corredor.module.css";
import { corto, fDdMm, fTn, plural } from "@/lib/cliente/formato-corredor";
import type { ResultadoSolicitud } from "@/lib/sugerencias";
import type { ModoCorredor } from "@/lib/tipos";
import { BarraSeleccion } from "./BarraSeleccion";
import { COLOR_GRANO, IcAviso, IcDia, IcGrano, IcOk, IcSemana, NOMBRE_GRANO } from "./iconos";
import { MapaRuta } from "./MapaRuta";
import { RankingDia } from "./RankingDia";
import type { Seleccion } from "./seleccion";
import { TiraDias } from "./TiraDias";
import type { RespuestaSugerencias } from "./tipos";
import { VistaSemana } from "./VistaSemana";

type Props = {
  modo: ModoCorredor;
  dato: RespuestaSugerencias;
  r: ResultadoSolicitud;
  sel: Seleccion;
  vista: "dia" | "semana";
  /** El día elegido; `null` si la solicitud no tiene cupos en ningún día. */
  dia: number | null;
  loteSel: string | null;
  editada: boolean;
  insistir: boolean;
  enviando: boolean;
  cargando: boolean;
  onSeleccion: (s: Seleccion) => void;
  onCambiar: () => void;
  onVista: (v: "dia" | "semana") => void;
  onDia: (d: number) => void;
  onLote: (loteId: string) => void;
  onEditar: (loteId: string, delta: number) => void;
  onVolver: () => void;
  onConfirmar: () => void;
};

/** El motivo del rojo, corto para el estado: "se juntan 4 de 6 cupos" o "entran 7 de 10 cupos". */
const motivoCorto = (motivo: string | null) =>
  motivo?.replace(/^Con los lotes que salen a tiempo se juntan /, "se juntan ").replace(/^Con \d+ cupos? por día, hasta el vencimiento /, "");

function Estado({ r }: { r: ResultadoSolicitud }) {
  if (r.confirmada) return <span className={`${estilos.status} ${estilos.ok}`} id="estado"><IcOk /> Plan confirmado</span>;
  if (r.semaforo === "verde") return <span className={`${estilos.status} ${estilos.ok}`} id="estado"><IcOk /> Se cubre</span>;
  if (r.semaforo === "amarillo") {
    return <span className={`${estilos.status} ${estilos.warn}`} id="estado" title="Algún cupo cae más adelante en la semana, con menos confianza o con un productor que se atrasa"><IcAviso /> Se cubre, con menos confianza</span>;
  }
  return (
    <span className={`${estilos.status} ${estilos.red}`} id="estado" title={r.motivo ?? ""}>
      <IcAviso /> No llega a tiempo: <b>{motivoCorto(r.motivo)}</b>
    </span>
  );
}

export function Reparto(p: Props) {
  const { dato, r } = p;
  const d = p.dia == null ? null : r.dias[p.dia - 1];
  const destino = dato.destinos.find((x) => x.id === r.solicitud.destinoId);
  const items = r.dias.flatMap((x) => x.sugeridas);
  const total = r.dias.reduce((t, x) => t + x.ranking.reduce((s, f) => s + f.cupos, 0), 0);
  const lotes = new Set(r.dias.flatMap((x) => x.ranking.filter((f) => f.cupos > 0).map((f) => f.loteId))).size;
  const libres = r.dias.reduce((t, x) => t + (x.enVentana ? x.libres : 0), 0);
  const loteMapa = !d ? null : p.loteSel && d.ranking.some((f) => f.loteId === p.loteSel) ? p.loteSel : d.ranking[0]?.loteId ?? null;

  return (
    <>
      <BarraSeleccion dato={dato} sel={p.sel} onCambiar={p.onSeleccion} />
      <div className={estilos.phead}>
        <div className={estilos.ptitle}>
          <span className={estilos.pbadge} title={NOMBRE_GRANO[r.solicitud.grano]}><IcGrano grano={r.solicitud.grano} /></span>
          <div>
            <h1>{corto(r.solicitud.exportador)} · {destino?.nombre}</h1>
            <div className={`${estilos.sub} ${estilos.num}`}>
              <span style={{ color: COLOR_GRANO[r.solicitud.grano], fontWeight: 600 }}>{NOMBRE_GRANO[r.solicitud.grano]}</span>
              <span><b>{fTn(r.faltan * dato.tnCamion)}</b> pendientes</span>
              {r.confirmadosCupos ? <span><b>{r.confirmadosCupos}</b> {plural(r.confirmadosCupos, "cupo confirmado", "cupos confirmados")}</span> : null}
              {r.solicitud.cuposPorDia ? <span><b>{r.solicitud.cuposPorDia}</b> {plural(r.solicitud.cuposPorDia, "cupo", "cupos")} por día</span> : null}
              <span>Vence <b>{fDdMm(r.solicitud.hasta)}</b></span>
              <Estado r={r} />
            </div>
          </div>
        </div>
        <button type="button" className={`${estilos.btn} ${estilos.sm}`} id="cambiar" onClick={p.onCambiar}>Cambiar</button>
      </div>

      <div className={estilos.toolbar}>
        <div className={estilos.seg} role="radiogroup" aria-label="Vista" id="vistaSeg">
          <button type="button" role="radio" aria-checked={p.vista === "dia"} onClick={() => p.onVista("dia")}><IcDia /> Por día</button>
          <button type="button" role="radio" aria-checked={p.vista === "semana"} onClick={() => p.onVista("semana")}><IcSemana /> Semana</button>
        </div>
        <div className={estilos.seg} role="radiogroup" aria-label="Cómo repartir" id="modo">
          <button type="button" role="radio" aria-checked={false} disabled title="Próximamente" style={{ cursor: "not-allowed", opacity: 0.5 }}>Prorrateo</button>
          <button type="button" role="radio" aria-checked title="Más cupos a los lotes con mejor puntaje">Por puntaje</button>
        </div>
      </div>

      <div className={p.cargando ? estilos.cargando : undefined} style={{ display: "grid", gap: 14 }}>
        {p.vista === "dia" ? (
          <>
            <TiraDias r={r} dia={p.dia} onDia={p.onDia} />
            {d ? (
              <div className={estilos.dayview}>
                <RankingDia dato={dato} r={r} d={d} loteSel={loteMapa} onElegir={p.onLote} onEditar={p.onEditar} />
                {loteMapa ? <MapaRuta modo={p.modo} dato={dato} r={r} d={d} loteId={loteMapa} /> : <section className={estilos.panel} />}
              </div>
            ) : (
              <section className={estilos.panel} id="sinCupos" style={{ padding: 16 }}>
                <p style={{ margin: 0, display: "flex", gap: 8, alignItems: "center", color: "var(--bad)" }}><IcAviso /> {r.motivo ?? "Esta solicitud no tiene cupos en ningún día."}</p>
              </section>
            )}
          </>
        ) : (
          <VistaSemana dato={dato} r={r} onElegir={p.onLote} />
        )}
      </div>

      <div className={estilos.foot} id="foot">
        <div className={`${estilos.info} ${estilos.num}`}>
          <b>{total}</b> {plural(total, "cupo", "cupos")} en 7 días · {lotes} {plural(lotes, "lote", "lotes")}
          {libres ? <> · <span style={{ color: "var(--bad)" }}>{libres} {plural(libres, "libre", "libres")}</span></> : null}
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button type="button" className={estilos.btn} id="reset" disabled={!p.editada} onClick={p.onVolver}>Volver a la sugerencia</button>
          <button
            type="button"
            className={`${estilos.btn} ${p.insistir ? estilos.danger : estilos.primary}`}
            id="confirmar"
            disabled={r.confirmada || items.length === 0 || p.enviando}
            onClick={p.onConfirmar}
          >
            {r.confirmada ? "Plan confirmado" : p.insistir ? "Confirmar igual" : r.confirmadosCupos ? "Confirmar lo que falta" : "Confirmar y avisar"}
          </button>
        </div>
      </div>
    </>
  );
}
