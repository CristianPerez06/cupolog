"use client";
// El panel del ranking del día (CupoLog.html, `vistaDia`): la sugerencia, el
// recuadro de los que reciben cupo con sus barritas, los cupos libres, los que
// no reciben cupo ese día y las notas.
import { useLayoutEffect, useRef, type ReactNode } from "react";
import estilos from "@/app/corredor/corredor.module.css";
import { corto, fCupos, fDiaNum, fDiaSemana, fKm, fTiempo, fTn, plural } from "@/lib/cliente/formato-corredor";
import type { DiaPlan, FilaRanking, ResultadoSolicitud } from "@/lib/sugerencias";
import { climaDe, IcAviso, IcClima, IcHumedad, IcIdea, IcKm, IcMano, IcOk, IcRotar, IcStock } from "./iconos";
import type { RespuestaSugerencias } from "./tipos";

type Props = {
  dato: RespuestaSugerencias;
  r: ResultadoSolicitud;
  d: DiaPlan;
  loteSel: string | null;
  onElegir: (loteId: string) => void;
  onEditar: (loteId: string, delta: number) => void;
};

const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ");

/** Color del punto del camino: verde si sale, amarillo si es dudoso, rojo si no. */
const puntoCamino = (prob: number, umbral: number) => (prob >= umbral ? "tg" : prob >= 0.5 ? "ty" : "tr");

export function RankingDia({ dato, r, d, loteSel, onElegir, onEditar }: Props) {
  const lotes = new Map(dato.lotes.map((l) => [l.id, l]));
  const sugerida = new Map(d.sugeridas.map((s) => [s.loteId, s]));
  const conCupo = d.ranking.filter((f) => f.grupo === "cupo");
  const sinCupo = d.ranking.filter((f) => f.grupo !== "cupo");
  const asignados = d.ranking.reduce((t, f) => t + f.cupos, 0);
  const barro = d.ranking.filter((f) => f.motivo === "barro").length;

  // Animación FLIP: al cambiar de día, los lotes se reacomodan al nuevo orden.
  const lista = useRef<HTMLDivElement>(null);
  const antes = useRef<{ dia: number; tops: Map<string, number> } | null>(null);
  useLayoutEffect(() => {
    const filas = [...(lista.current?.querySelectorAll<HTMLElement>("[data-v]") ?? [])];
    const previo = antes.current;
    const quieto = matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (previo && previo.dia !== d.dia && !quieto) {
      for (const li of filas) {
        const top = previo.tops.get(li.dataset.v!);
        if (top === undefined) continue;
        const dy = top - li.getBoundingClientRect().top;
        if (!dy) continue;
        li.style.transition = "none";
        li.style.transform = `translateY(${dy}px)`;
        requestAnimationFrame(() => {
          li.style.transition = "transform .45s cubic-bezier(.2,.8,.2,1)";
          li.style.transform = "";
        });
      }
    }
    antes.current = { dia: d.dia, tops: new Map(filas.map((li) => [li.dataset.v!, li.getBoundingClientRect().top])) };
  });

  const fila = (f: FilaRanking) => {
    const l = lotes.get(f.loteId)!;
    const s = sugerida.get(f.loteId);
    const fuera = f.grupo === "fuera";
    const editables = f.cupos - (f.confirmado ? (d.confirmados.find((c) => c.loteId === f.loteId)?.cupos ?? 0) : 0);
    const mod = d.editado && f.cupos !== f.sugeridos;
    const sd = l.salida[r.solicitud.destinoId]?.dias[d.dia - 1];
    const mm = l.celda ? dato.clima[l.celda]?.[d.dia - 1] ?? 0 : 0;
    const bajo = l.confiabilidad.puntaje < 0.7;
    const sel = loteSel === f.loteId;
    const elegir = () => onElegir(f.loteId);
    return (
      <li
        key={f.loteId}
        data-v={f.loteId}
        data-grupo={f.grupo}
        data-sel={sel ? "1" : "0"}
        className={cx(estilos.rrow, f.cupos > 0 && estilos.has, fuera && estilos.out, mod && estilos.mod, sel && estilos.sel)}
        tabIndex={0}
        aria-label={`${corto(l.productor)}, ver ruta`}
        onClick={(e) => { if (!(e.target as HTMLElement).closest("button")) elegir(); }}
        onKeyDown={(e) => { if (e.key === "Enter" && !(e.target as HTMLElement).closest("button")) elegir(); }}
      >
        <div>
          <div className={cx(estilos.rk, estilos.num)}>{fuera ? "–" : f.rank}</div>
          {f.mov > 0 ? <span className={cx(estilos.mv, estilos.up)} title={`Sube ${f.mov} respecto del día anterior`}>▲{f.mov}</span> : null}
          {f.mov < 0 ? <span className={cx(estilos.mv, estilos.dn)} title={`Baja ${-f.mov} respecto del día anterior`}>▼{-f.mov}</span> : null}
        </div>
        <div style={{ minWidth: 0 }}>
          <div className={estilos.vn}>{corto(l.productor)}</div>
          <div className={cx(estilos.meta, estilos.num)}>
            <span title={`Clima en su zona: ${mm.toLocaleString("es-AR")} mm`}><IcClima clima={climaDe(mm)} /></span>
            <span title={`Sale sin barro en el ${Math.round(f.prob * 100)} % de los escenarios`}>
              <i className={cx(estilos.tdot, estilos[puntoCamino(f.prob, dato.umbral)])} /> {sd?.minutos != null ? fTiempo(sd.minutos) : "sin salida"}
            </span>
            {sd?.largoM != null ? <span title="Distancia por camino"><IcKm /> {fKm(sd.largoM / 1000)}</span> : null}
            <span className={bajo ? estilos.w : ""} title="Entregas cumplidas a tiempo">
              {bajo ? <IcAviso /> : <IcOk />} {Math.round(l.confiabilidad.puntaje * 100)} %
            </span>
            <span title="Mercadería libre"><IcStock /> {fTn(l.libres * dato.tnCamion)}</span>
            <span className={l.merma > 0 ? estilos.w : ""} title={l.merma > 0 ? `Merma estimada ${l.merma.toLocaleString("es-AR")} %` : "Humedad"}>
              <IcHumedad /> {l.humedad.toLocaleString("es-AR")} %
            </span>
          </div>
          {fuera ? <div className={estilos.why}>{f.nota}</div> : null}
          {!fuera && f.cupos === 0 && f.nota ? (
            <div className={estilos.small}>{f.nota === "Le quitaste el cupo" ? <IcMano /> : <IcRotar />} {f.nota}</div>
          ) : null}
          {s?.planB ? (
            <div className={estilos.small}>
              Plan B: {corto(s.planB.productor)}, {s.planB.dia === 1 ? "hoy" : s.planB.dia === 2 ? "mañana" : fDiaSemana(dato.dias[s.planB.dia - 1].fecha)} · {Math.round(s.planB.prob * 100)} %
            </div>
          ) : null}
          {f.confirmado ? <div className={estilos.small}><IcOk /> Confirmado</div> : null}
        </div>
        <div className={estilos.stp}>
          {fuera || f.confirmado && editables <= 0 ? null : (
            <button type="button" data-d="-1" disabled={editables <= 0} aria-label={`Quitar un cupo a ${corto(l.productor)}`} onClick={() => onEditar(f.loteId, -1)}>−</button>
          )}
          <span className={cx(estilos.n, estilos.num)} title={mod ? `Sugerido: ${f.sugeridos}` : ""}>{fuera ? "—" : f.cupos}</span>
          {fuera || f.confirmado && editables <= 0 ? null : (
            <button
              type="button"
              data-d="1"
              disabled={d.libres <= 0}
              title={d.libres <= 0 ? "No hay cupos libres: quitale uno a otro lote" : ""}
              aria-label={`Sumar un cupo a ${corto(l.productor)}`}
              onClick={() => onEditar(f.loteId, 1)}
            >+</button>
          )}
        </div>
      </li>
    );
  };

  // La sugerencia del día: con qué lote empieza y por qué.
  const primera = conCupo.map((f) => sugerida.get(f.loteId)).find(Boolean);
  const diaNombre = fDiaSemana(d.fecha);
  const notas: ReactNode[] = [];
  if (barro) notas.push(<><IcClima clima="R" /><span>{barro} {plural(barro, "lote tiene", "lotes tienen")} barro en el camino: {plural(barro, "baja", "bajan")} al final y no {plural(barro, "carga", "cargan")}.</span></>);
  if (d.editado) notas.push(<><IcMano /><span>Cambiaste este día{d.libres ? <>: <b style={{ color: "var(--bad)" }}>{d.libres} {plural(d.libres, "cupo libre", "cupos libres")}</b></> : null}. Los días siguientes se recalcularon.</span></>);
  for (const a of d.avisos) notas.push(<><IcAviso /><span>{a}.</span></>);

  return (
    <section className={cx(estilos.panel, estilos["rank-panel"])}>
      <div className={estilos.rhead}>
        <h2 style={{ textTransform: "capitalize" }}>{diaNombre} {fDiaNum(d.fecha)}</h2>
        <span className={cx(estilos.small, estilos.num)}>{asignados} de {d.cupos} {plural(d.cupos, "cupo asignado", "cupos asignados")}</span>
      </div>
      <div className={estilos.sugbox} id="sugerencia">
        <IcIdea />
        <div>
          <b>Te sugerimos este orden de asignación para el {diaNombre}.</b>{" "}
          {r.semaforo === "rojo" && !r.confirmadosCupos
            ? `${r.motivo}: esta solicitud no llega a tiempo, así que no se le reservan lotes.`
            : d.cupos === 0
              ? "Este día no hay cupos para repartir."
              : <>
                  {d.libres ? `Hay ${d.libres} ${plural(d.libres, "cupo libre", "cupos libres")} por tu cambio. ` : ""}
                  Repartimos {asignados} de {fCupos(d.cupos)} entre {conCupo.length} {plural(conCupo.length, "lote", "lotes")}
                  {primera ? <>, empezando por <b>{corto(primera.productor)}</b>: {primera.motivos[0]}.</> : "."}
                </>}
          {barro ? " Los que tienen barro en el camino quedan al final." : ""}
        </div>
      </div>
      <div className={estilos.rlist} id="rlist" ref={lista}>
        {d.cupos > 0 ? (
          <div className={cx(estilos.cupobox, d.libres > 0 && estilos.short)} id="cupobox">
            <div className={estilos.cbhead}>
              <span><IcOk /> Reciben cupo · {asignados} de {fCupos(d.cupos)}</span>
              <span className={cx(estilos.meta, estilos.slots)} aria-hidden="true">
                {Array.from({ length: d.cupos }, (_, i) => <i key={i} className={i < asignados ? "" : estilos.free} />)}
              </span>
            </div>
            <ol className={estilos.rgroup}>
              {conCupo.map(fila)}
              {Array.from({ length: d.libres }, (_, i) => (
                <li key={`libre-${i}`} className={estilos.freerow}><IcAviso /> Cupo libre: asignalo con + a un lote</li>
              ))}
            </ol>
          </div>
        ) : null}
        {sinCupo.length ? (
          <>
            <div className={estilos.sinhead}>{d.cupos ? "Sin cupo este día" : "Lotes"}</div>
            <ol className={estilos.rgroup}>{sinCupo.map(fila)}</ol>
          </>
        ) : null}
      </div>
      {notas.length ? (
        <div className={estilos.dnotes} id="dnotas">
          {notas.map((n, i) => <div key={i}>{n}</div>)}
        </div>
      ) : null}
    </section>
  );
}

