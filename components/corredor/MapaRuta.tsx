"use client";
// El panel del mapa (CupoLog.html, `mapa()`), con MapLibre en lugar del SVG
// esquemático: la ruta del lote elegido ese día, tramo por tramo según el
// estado típico (mediana) del camino, los pines de carga y entrega del diseño,
// la leyenda, la lista de tramos y por qué se sugiere ese lote.
import { LngLatBounds, Map as MapLibreMap, Marker, setWorkerUrl, type GeoJSONSource } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { useEffect, useRef, useState } from "react";
import estilos from "@/app/corredor/corredor.module.css";
import { corto, fDec, fKm, fTiempo } from "@/lib/cliente/formato-corredor";
import { useJson } from "@/lib/cliente/useJson";
import { celdaDe } from "@/lib/grilla";
import type { TramoCamino } from "@/lib/salida-por-dia";
import type { DiaPlan, ResultadoSolicitud } from "@/lib/sugerencias";
import type { ModoCorredor } from "@/lib/tipos";
import { climaDe, IcClima, IcKm, IcTiempo, TEXTO_CLIMA } from "./iconos";
import { ID_CONTENEDOR } from "./tema";
import type { RespuestaSugerencias } from "./tipos";
import { useTema } from "./useTema";

// Igual que components/Mapa.tsx: el worker lo copia scripts/copy-maplibre-worker.mjs.
setWorkerUrl("/maplibre/maplibre-gl-worker.mjs");

const ESTILO = { light: "https://tiles.openfreemap.org/styles/positron", dark: "https://tiles.openfreemap.org/styles/dark" };
const LLUVIA_MM = 10;
const TRAMO_LISTA_M = 150;
const ETIQUETA: Record<TramoCamino["estado"], string> = { verde: "Transitable", amarillo: "Con barro", rojo: "Intransitable" };
const PUNTO: Record<TramoCamino["estado"], string> = { verde: "tg", amarillo: "ty", rojo: "tr" };

type Camino = { tramos: TramoCamino[]; km: number; barroM: number; minutos: number; origen: [number, number]; destino: [number, number] };

type Props = {
  modo: ModoCorredor;
  dato: RespuestaSugerencias;
  r: ResultadoSolicitud;
  d: DiaPlan;
  loteId: string;
};

const vacia = { type: "FeatureCollection" as const, features: [] };
const token = (nombre: string) =>
  getComputedStyle(document.getElementById(ID_CONTENEDOR) ?? document.body).getPropertyValue(nombre).trim();

/** Un pin del diseño (gota con un ícono) y su etiqueta, como elemento para un Marker. */
function pin(tipo: "carga" | "entrega", texto: string): HTMLElement {
  const color = token(tipo === "carga" ? "--accent" : "--bad");
  const sobre = tipo === "carga" ? token("--on-accent") : "#fff";
  const borde = token("--surface");
  const glifo = tipo === "carga"
    ? '<path d="M3 14V7.2l5-4 5 4V14z"/><path d="M6.4 14v-4h3.2v4"/>'
    : '<circle cx="8" cy="3.6" r="1.6"/><path d="M8 5.2v8.3M4.6 7.6h6.8M2.6 9.6a5.4 5.4 0 0 0 10.8 0"/>';
  const el = document.createElement("div");
  el.style.cssText = "position:relative;width:28px;height:38px;pointer-events:none";
  el.innerHTML = `
    ${tipo === "entrega" ? `<span style="position:absolute;left:4px;bottom:-6px;width:20px;height:20px;border-radius:50%;background:${color};opacity:.18"></span>` : ""}
    <svg width="28" height="38" viewBox="0 0 28 38" style="position:absolute;inset:0;overflow:visible">
      <ellipse cx="14" cy="37" rx="6" ry="2.5" fill="#000" opacity=".18"/>
      <path d="M14 36 L7 25 A13 13 0 1 1 21 25 Z" fill="${color}" stroke="${borde}" stroke-width="2"/>
      <g transform="translate(6,6)" fill="none" stroke="${sobre}" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${glifo}</g>
    </svg>
    <span style="position:absolute;left:30px;top:4px;white-space:nowrap;background:${color};color:${sobre};font:700 11.5px var(--f-body),sans-serif;padding:4px 10px;border-radius:11px">${texto}</span>`;
  return el;
}

function lluvia(): HTMLElement {
  const el = document.createElement("div");
  el.style.cssText = `width:22px;height:20px;border-radius:5px;display:grid;place-items:center;background:${token("--surface")};border:1px solid ${token("--line")};color:${token("--rain")};pointer-events:none`;
  el.innerHTML = '<svg width="16" height="16" viewBox="0 0 16 16"><path d="M4.5 9h7a2.6 2.6 0 0 0 .3-5.2A3.6 3.6 0 0 0 4.3 4.5 2.3 2.3 0 0 0 4.5 9z" fill="currentColor"/><g stroke="currentColor" stroke-width="1.4" stroke-linecap="round"><path d="M5 11.2l-.8 2M8 11.2l-.8 2M11 11.2l-.8 2"/></g></svg>';
  return el;
}

const mitad = (coords: [number, number][]) => coords[Math.floor(coords.length / 2)];

/**
 * La lista de tramos, corta como en el diseño: se juntan los tramos seguidos con
 * el mismo estado y el mismo tipo de camino (pavimento o no), con el nombre del
 * más largo, y se dejan afuera los pedazos de menos de 150 m.
 */
function agrupar(tramos: TramoCamino[]): TramoCamino[] {
  const grupos: { partes: TramoCamino[]; largoM: number }[] = [];
  for (const t of tramos) {
    const ultimo = grupos[grupos.length - 1];
    const mismo = ultimo && ultimo.partes[0].estado === t.estado && (ultimo.partes[0].clase === "pavimento") === (t.clase === "pavimento");
    if (mismo) {
      ultimo.partes.push(t);
      ultimo.largoM += t.largoM;
    } else grupos.push({ partes: [t], largoM: t.largoM });
  }
  return grupos
    .filter((g) => g.largoM >= TRAMO_LISTA_M)
    .map((g) => {
      const mayor = [...g.partes].sort((a, b) => b.largoM - a.largoM)[0];
      const conNombre = [...g.partes].filter((p) => p.nombre).sort((a, b) => b.largoM - a.largoM)[0];
      return { ...mayor, nombre: conNombre?.nombre ?? null, largoM: g.largoM, coords: g.partes.flatMap((p) => p.coords) };
    });
}

export function MapaRuta({ modo, dato, r, d, loteId }: Props) {
  const lote = dato.lotes.find((l) => l.id === loteId)!;
  const destino = dato.destinos.find((x) => x.id === r.solicitud.destinoId);
  const url = `/api/corredor/ruta?modo=${modo}&loteId=${loteId}&destinoId=${r.solicitud.destinoId}&dia=${d.dia}`;
  const { dato: camino, cargando, error } = useJson<Camino>(url, undefined, [url]);
  const tema = useTema();

  const contenedor = useRef<HTMLDivElement>(null);
  const mapa = useRef<MapLibreMap | null>(null);
  const marcadores = useRef<Marker[]>([]);
  const [estiloListo, setEstiloListo] = useState(0);

  // El mapa se crea una vez; al cambiar el tema, se cambia el estilo y se vuelven a poner las capas.
  useEffect(() => {
    if (!contenedor.current) return;
    const m = new MapLibreMap({
      container: contenedor.current,
      style: ESTILO.light,
      center: [-60.89, -32.78],
      zoom: 9.5,
      attributionControl: { compact: true },
    });
    mapa.current = m;
    m.on("style.load", () => setEstiloListo((n) => n + 1));
    return () => {
      m.remove();
      mapa.current = null;
    };
  }, []);

  useEffect(() => {
    mapa.current?.setStyle(ESTILO[tema]);
  }, [tema]);

  // Las capas de la ruta (se repiten después de cada cambio de estilo).
  useEffect(() => {
    const m = mapa.current;
    if (!m || !estiloListo || m.getSource("ruta")) return;
    m.addSource("ruta", { type: "geojson", data: vacia });
    m.addLayer({ id: "ruta-borde", type: "line", source: "ruta", layout: { "line-cap": "round", "line-join": "round" }, paint: { "line-color": token("--surface"), "line-width": 10 } });
    m.addLayer({
      id: "ruta", type: "line", source: "ruta", layout: { "line-cap": "round", "line-join": "round" },
      paint: {
        "line-color": ["match", ["get", "estado"], "rojo", token("--t-red"), "amarillo", token("--t-yellow"), token("--t-green")],
        "line-width": 6,
      },
    });
  }, [estiloListo]);

  // Pintar la ruta, los pines y la lluvia, y encuadrar.
  useEffect(() => {
    const m = mapa.current;
    const fuente = m?.getSource("ruta") as GeoJSONSource | undefined;
    if (!m || !fuente) return;
    for (const mk of marcadores.current) mk.remove();
    marcadores.current = [];
    if (!camino) {
      fuente.setData(vacia);
      return;
    }
    fuente.setData({
      type: "FeatureCollection",
      features: camino.tramos.map((t) => ({ type: "Feature", properties: { estado: t.estado }, geometry: { type: "LineString", coordinates: t.coords } })),
    });
    marcadores.current.push(
      new Marker({ element: pin("carga", `${corto(lote.productor).replace(/\s(SA|SRL)$/, "")} · carga`), anchor: "bottom-left", offset: [-14, 0] }).setLngLat(camino.origen).addTo(m),
      new Marker({ element: pin("entrega", `${destino?.nombre.replace(/^Terminal (portuaria )?/, "") ?? ""} · entrega`), anchor: "bottom-left", offset: [-14, 0] }).setLngLat(camino.destino).addTo(m),
    );
    for (const t of camino.tramos) {
      if (t.largoM < 1000) continue;
      const [lon, lat] = mitad(t.coords);
      if ((dato.clima[celdaDe(lon, lat)]?.[d.dia - 1] ?? 0) >= LLUVIA_MM) {
        marcadores.current.push(new Marker({ element: lluvia() }).setLngLat([lon, lat]).addTo(m));
      }
    }
    const caja = new LngLatBounds();
    for (const t of camino.tramos) for (const c of t.coords) caja.extend(c);
    if (!caja.isEmpty()) m.fitBounds(caja, { padding: { top: 60, bottom: 30, left: 40, right: 140 }, duration: 400, maxZoom: 13 });
  }, [camino, estiloListo, dato.clima, d.dia, lote.productor, destino?.nombre]);

  const sd = lote.salida[r.solicitud.destinoId]?.dias[d.dia - 1];
  const mm = lote.celda ? dato.clima[lote.celda]?.[d.dia - 1] ?? 0 : 0;
  const clima = climaDe(mm);
  const sug = d.sugeridas.find((s) => s.loteId === loteId);
  const filaRanking = d.ranking.find((f) => f.loteId === loteId);
  const lista = agrupar(camino?.tramos ?? []);
  const nombreTramo = (t: TramoCamino) =>
    t.nombre ?? (t.clase === "pavimento" ? "Camino pavimentado" : t.clase === "consolidado" ? "Camino consolidado" : "Camino de tierra");

  return (
    <section className={`${estilos.panel} ${estilos["map-panel"]}`} id="mapPanel">
      <div className={estilos.mhead}>
        <div className={estilos.rt}>
          {corto(lote.productor)} <span className={estilos.small} style={{ fontWeight: 400 }}>→ {destino?.nombre}</span>
        </div>
        <div className={`${estilos.rs} ${estilos.num}`}>
          <span><IcKm /> <b>{camino ? fKm(camino.km) : sd?.largoM != null ? fKm(sd.largoM / 1000) : "–"}</b></span>
          <span><IcTiempo /> <b>{camino ? fTiempo(camino.minutos) : sd?.minutos != null ? fTiempo(sd.minutos) : "–"}</b></span>
          <span><IcClima clima={clima} /> origen {TEXTO_CLIMA[clima]}</span>
          <span>{Math.round((sd?.prob ?? 0) * 100)} % sin barro</span>
        </div>
      </div>
      <div className={estilos.mapbox}>
        <div ref={contenedor} className={estilos.mapgl} role="img" aria-label={`Ruta de ${corto(lote.productor)} a ${destino?.nombre}`} />
      </div>
      <div className={estilos.mlegend}>
        <span><svg className={estilos.ico} viewBox="0 0 16 16"><circle cx="8" cy="8" r="6" fill="var(--accent)" /></svg>Carga</span>
        <span><svg className={estilos.ico} viewBox="0 0 16 16"><circle cx="8" cy="8" r="6" fill="var(--bad)" /></svg>Entrega</span>
        <span><i style={{ background: "var(--t-green)" }} />Transitable</span>
        <span><i style={{ background: "var(--t-yellow)" }} />Con barro</span>
        <span><i style={{ background: "var(--t-red)" }} />Intransitable</span>
        <span><IcClima clima="R" /> Lluvia</span>
      </div>
      {cargando && !camino ? <div className={estilos.mnote}>Buscando el camino…</div> : null}
      {error ? <div className={estilos.mnote}>{error}</div> : null}
      <ul className={estilos.tramos} id="tramos">
        {lista.map((t, i) => {
          const [lon, lat] = mitad(t.coords);
          const llueve = (dato.clima[celdaDe(lon, lat)]?.[d.dia - 1] ?? 0) >= LLUVIA_MM;
          return (
            <li key={i}>
              <i className={`${estilos.tdot} ${estilos[PUNTO[t.estado]]}`} title={ETIQUETA[t.estado]} />
              <span><b>{nombreTramo(t)}</b> <span className={estilos.small}>· {fDec(t.largoM / 1000)} km</span></span>
              <span className={estilos.tw}>{llueve ? <IcClima clima="R" /> : null}{ETIQUETA[t.estado]}</span>
            </li>
          );
        })}
      </ul>
      {sug ? (
        <>
          <div className={estilos.sinhead} style={{ padding: "4px 16px 0" }}>Por qué</div>
          <ul className={estilos.porque}>{sug.motivos.map((m, i) => <li key={i}>{m}</li>)}</ul>
        </>
      ) : filaRanking?.nota ? (
        <div className={estilos.mnote}>{filaRanking.nota}.</div>
      ) : null}
      <div className={estilos.mnote}>
        Estado típico del camino ese día (mediana de los escenarios).
        {dato.provisorio ? " Probabilidades provisorias: el cálculo por camino llega con el cambio 12." : ""}
      </div>
    </section>
  );
}
