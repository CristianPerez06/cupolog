"use client";

// Mapa de transitabilidad: MapLibre con OpenFreeMap Positron, los caminos
// pintados por estado y las capas de rutas, recorrido, cortes, pins y
// marcadores que llenan los cambios siguientes.
import { useEffect, useRef, useState } from "react";
import type { GeoJSONSource, Map as MapaMapLibre, MapMouseEvent, Marker } from "maplibre-gl";
import type { FeatureCollection } from "geojson";
import "maplibre-gl/dist/maplibre-gl.css";
import type { CaminosGeoJSON } from "@/lib/caminos";
import { puntoMasCercano, type LngLat } from "@/lib/geo";
import type { Estado, Pin } from "@/lib/tipos";

export const ESTILO = "https://tiles.openfreemap.org/styles/positron";
export const CENTRO: LngLat = [-60.89, -32.78];
export const ZOOM = 10.2;

export const COLORES = {
  verde: "#2f9e5a",
  amarillo: "#e0a500",
  rojo: "#d23c2c",
  pavimento: "#9aa0a6",
} as const;

const AZUL = "#2b6cdf";
const VIOLETA = "#7048c8";

export type Modo = "normal" | "pin" | "campo";

export type TipoMarcador = "campo" | "acopio" | "A" | "O" | "D" | "B";

export type Marcador = {
  id: string;
  tipo: TipoMarcador;
  punto: LngLat;
  etiqueta: string;
};

export type Corte = { centro: LngLat };

export type PropsMapa = {
  caminos: CaminosGeoJSON | null;
  estados: Estado[] | null;
  rutaNormal?: LngLat[] | null;
  rutaAlternativa?: LngLat[] | null;
  recorrido?: LngLat[] | null;
  cortes?: Corte[];
  pins?: Pin[];
  marcadores?: Marcador[];
  /** Pin que el usuario está por poner. */
  borrador?: LngLat | null;
  modo?: Modo;
  /** Clave de encuadre: cuando cambia y no está vacía, se encuadran las líneas una vez. */
  encuadre?: string;
  /** Texto de la píldora mientras se calcula ("Calculando ruta…"); null si no. */
  calculando?: string | null;
  onClickMapa?: (punto: LngLat) => void;
  onClickPin?: (pin: Pin) => void;
};

// Grosor de las líneas según el zoom: [zoom, px] de a pares.
const grosor = (...pares: number[]) => ["interpolate", ["linear"], ["zoom"], ...pares] as unknown as number;

const CAPAS_RUTA = ["ruta-normal", "ruta-alt-borde", "ruta-alt", "recorrido-borde", "recorrido"] as const;
const OPACIDAD_RUTA: Record<(typeof CAPAS_RUTA)[number], number> = {
  "ruta-normal": 0.9,
  "ruta-alt-borde": 0.95,
  "ruta-alt": 1,
  "recorrido-borde": 0.95,
  recorrido: 1,
};
const CAPAS_IMAN_RUTA = ["ruta-alt", "ruta-normal", "recorrido"];
const CAPAS_IMAN_RED = ["caminos-tierra", "caminos-pavimento"];
const IMAN_PX = 8;

const VACIO: FeatureCollection = { type: "FeatureCollection", features: [] };

const linea = (coords: LngLat[] | null | undefined): FeatureCollection =>
  coords && coords.length > 1
    ? { type: "FeatureCollection", features: [{ type: "Feature", properties: {}, geometry: { type: "LineString", coordinates: coords } }] }
    : VACIO;

const puntos = <T,>(lista: T[], punto: (x: T) => LngLat, props: (x: T) => Record<string, unknown>): FeatureCollection => ({
  type: "FeatureCollection",
  features: lista.map((x) => ({ type: "Feature", properties: props(x), geometry: { type: "Point", coordinates: punto(x) } })),
});

function agregarCapas(mapa: MapaMapLibre) {
  mapa.addSource("caminos", { type: "geojson", data: VACIO, promoteId: "id" });
  for (const id of ["ruta-normal", "ruta-alt", "recorrido", "cortes", "pins"]) {
    mapa.addSource(id, { type: "geojson", data: VACIO });
  }

  mapa.addLayer({
    id: "caminos-pavimento",
    type: "line",
    source: "caminos",
    filter: ["==", ["get", "clase"], "pavimento"],
    layout: { "line-cap": "round", "line-join": "round" },
    paint: { "line-color": COLORES.pavimento, "line-width": grosor(9, 0.4, 12, 1.4, 15, 3), "line-opacity": 0.75 },
  });
  mapa.addLayer({
    id: "caminos-tierra",
    type: "line",
    source: "caminos",
    filter: ["!=", ["get", "clase"], "pavimento"],
    layout: { "line-cap": "round", "line-join": "round" },
    paint: {
      "line-color": [
        "match",
        ["coalesce", ["feature-state", "estado"], "verde"],
        "rojo", COLORES.rojo,
        "amarillo", COLORES.amarillo,
        COLORES.verde,
      ],
      "line-width": grosor(9, 0.7, 12, 2, 15, 4.5),
    },
  });

  mapa.addLayer({
    id: "ruta-normal",
    type: "line",
    source: "ruta-normal",
    layout: { "line-cap": "round", "line-join": "round" },
    paint: { "line-color": "#5f6368", "line-width": grosor(9, 2, 13, 4, 16, 7), "line-dasharray": [1.5, 1.5], "line-opacity": OPACIDAD_RUTA["ruta-normal"] },
  });
  mapa.addLayer({
    id: "ruta-alt-borde",
    type: "line",
    source: "ruta-alt",
    layout: { "line-cap": "round", "line-join": "round" },
    paint: { "line-color": "#ffffff", "line-width": grosor(9, 5, 13, 8, 16, 12), "line-opacity": OPACIDAD_RUTA["ruta-alt-borde"] },
  });
  mapa.addLayer({
    id: "ruta-alt",
    type: "line",
    source: "ruta-alt",
    layout: { "line-cap": "round", "line-join": "round" },
    paint: { "line-color": AZUL, "line-width": grosor(9, 3, 13, 5, 16, 8), "line-opacity": OPACIDAD_RUTA["ruta-alt"] },
  });
  mapa.addLayer({
    id: "recorrido-borde",
    type: "line",
    source: "recorrido",
    layout: { "line-cap": "round", "line-join": "round" },
    paint: { "line-color": "#ffffff", "line-width": grosor(9, 5, 13, 8, 16, 12), "line-opacity": OPACIDAD_RUTA["recorrido-borde"] },
  });
  mapa.addLayer({
    id: "recorrido",
    type: "line",
    source: "recorrido",
    layout: { "line-cap": "round", "line-join": "round" },
    paint: { "line-color": VIOLETA, "line-width": grosor(9, 3, 13, 5, 16, 8), "line-opacity": OPACIDAD_RUTA.recorrido },
  });

  mapa.addLayer({
    id: "cortes",
    type: "circle",
    source: "cortes",
    minzoom: 11,
    paint: {
      "circle-color": "#ffffff",
      "circle-stroke-color": COLORES.rojo,
      "circle-stroke-width": 2,
      "circle-radius": grosor(11, 3, 14, 6, 16, 9),
    },
  });

  const colorPin = ["match", ["get", "tipo"], "cortado", COLORES.rojo, COLORES.amarillo] as unknown as string;
  mapa.addLayer({
    id: "pins-halo",
    type: "circle",
    source: "pins",
    paint: { "circle-color": colorPin, "circle-opacity": 0.25, "circle-radius": grosor(9, 9, 14, 16) },
  });
  mapa.addLayer({
    id: "pins",
    type: "circle",
    source: "pins",
    paint: { "circle-color": colorPin, "circle-stroke-color": "#ffffff", "circle-stroke-width": 2, "circle-radius": grosor(9, 5, 14, 8) },
  });
}

/** El punto más cercano de las líneas dibujadas a pocos px del clic: primero las rutas, después la red. */
function imantar(mapa: MapaMapLibre, e: MapMouseEvent): LngLat {
  const clic: LngLat = [e.lngLat.lng, e.lngLat.lat];
  const caja: [[number, number], [number, number]] = [
    [e.point.x - IMAN_PX, e.point.y - IMAN_PX],
    [e.point.x + IMAN_PX, e.point.y + IMAN_PX],
  ];
  for (const capas of [CAPAS_IMAN_RUTA, CAPAS_IMAN_RED]) {
    const features = mapa.queryRenderedFeatures(caja, { layers: capas.filter((c) => mapa.getLayer(c)) });
    let mejor: { punto: LngLat; distM: number } | null = null;
    for (const f of features) {
      const lineas =
        f.geometry.type === "LineString" ? [f.geometry.coordinates] : f.geometry.type === "MultiLineString" ? f.geometry.coordinates : [];
      for (const l of lineas) {
        if (l.length < 2) continue;
        const candidato = puntoMasCercano(clic, l as LngLat[]);
        if (!mejor || candidato.distM < mejor.distM) mejor = candidato;
      }
    }
    if (mejor) return mejor.punto;
  }
  return clic;
}

function elementoMarcador(m: Marcador): HTMLElement {
  const el = document.createElement("div");
  el.className = `marcador marcador-${m.tipo === "campo" || m.tipo === "acopio" ? m.tipo : "letra"}`;
  const punto = document.createElement("span");
  punto.className = "marcador-punto";
  punto.textContent = m.tipo.length === 1 ? m.tipo : "";
  const etiqueta = document.createElement("span");
  etiqueta.className = "marcador-etiqueta";
  etiqueta.textContent = m.etiqueta;
  el.append(punto, etiqueta);
  return el;
}

export default function Mapa(props: PropsMapa) {
  const {
    caminos, estados, rutaNormal, rutaAlternativa, recorrido, cortes = [], pins = [], marcadores = [],
    borrador = null, modo = "normal", encuadre = "", calculando = null,
  } = props;

  const contenedor = useRef<HTMLDivElement>(null);
  const mapaRef = useRef<MapaMapLibre | null>(null);
  const libRef = useRef<typeof import("maplibre-gl") | null>(null);
  const [listo, setListo] = useState(false);
  // Los handlers leen siempre los props actuales sin volver a registrarse.
  const actuales = useRef(props);
  actuales.current = props;

  // Crear el mapa (maplibre-gl usa window: se importa en el navegador).
  useEffect(() => {
    let cancelado = false;
    let mapa: MapaMapLibre | null = null;
    (async () => {
      const lib = await import("maplibre-gl");
      if (cancelado || !contenedor.current) return;
      // Ver scripts/copy-maplibre-worker.mjs.
      lib.setWorkerUrl("/maplibre/maplibre-gl-worker.mjs");
      libRef.current = lib;
      mapa = new lib.Map({
        container: contenedor.current,
        style: ESTILO,
        center: CENTRO,
        zoom: ZOOM,
        attributionControl: { compact: true },
      });
      mapa.addControl(new lib.NavigationControl({ showCompass: false }), "bottom-right");
      mapaRef.current = mapa;
      mapa.on("load", () => {
        if (cancelado || !mapa) return;
        agregarCapas(mapa);
        setListo(true);
      });
      mapa.on("click", (e) => {
        if (!mapa) return;
        const { modo: m = "normal", onClickMapa, onClickPin, pins: ps = [] } = actuales.current;
        if (m === "normal" && mapa.getLayer("pins")) {
          const tocado = mapa.queryRenderedFeatures(
            [[e.point.x - 6, e.point.y - 6], [e.point.x + 6, e.point.y + 6]],
            { layers: ["pins"] },
          )[0];
          const pin = tocado && ps.find((p) => p.id === tocado.properties?.id);
          if (pin) {
            onClickPin?.(pin);
            return;
          }
        }
        onClickMapa?.(m === "pin" ? imantar(mapa, e) : [e.lngLat.lng, e.lngLat.lat]);
      });
    })();
    return () => {
      cancelado = true;
      mapa?.remove();
      mapaRef.current = null;
      setListo(false);
    };
  }, []);

  // La red se carga una sola vez.
  useEffect(() => {
    const fuente = listo ? (mapaRef.current?.getSource("caminos") as GeoJSONSource | undefined) : undefined;
    if (fuente && caminos) fuente.setData(caminos as unknown as FeatureCollection);
  }, [listo, caminos]);

  // Los estados van como feature-state: repintar no reenvía los 7 MB.
  useEffect(() => {
    const mapa = mapaRef.current;
    if (!listo || !mapa || !caminos || !estados) return;
    const pintar = () => {
      for (const f of caminos.features) {
        const { id, clase } = f.properties;
        if (clase !== "pavimento") mapa.setFeatureState({ source: "caminos", id }, { estado: estados[id] ?? "verde" });
      }
    };
    if (mapa.isSourceLoaded("caminos")) pintar();
    else {
      const alCargar = (e: { sourceId?: string; isSourceLoaded?: boolean }) => {
        if (e.sourceId === "caminos" && e.isSourceLoaded) {
          mapa.off("sourcedata", alCargar);
          pintar();
        }
      };
      mapa.on("sourcedata", alCargar);
      return () => {
        mapa.off("sourcedata", alCargar);
      };
    }
  }, [listo, caminos, estados]);

  // Rutas y recorrido.
  useEffect(() => {
    const mapa = mapaRef.current;
    if (!listo || !mapa) return;
    (mapa.getSource("ruta-normal") as GeoJSONSource).setData(linea(rutaNormal));
    (mapa.getSource("ruta-alt") as GeoJSONSource).setData(linea(rutaAlternativa));
    (mapa.getSource("recorrido") as GeoJSONSource).setData(linea(recorrido));
  }, [listo, rutaNormal, rutaAlternativa, recorrido]);

  useEffect(() => {
    const mapa = mapaRef.current;
    if (!listo || !mapa) return;
    (mapa.getSource("cortes") as GeoJSONSource).setData(puntos(cortes, (c) => c.centro, () => ({})));
  }, [listo, cortes]);

  useEffect(() => {
    const mapa = mapaRef.current;
    if (!listo || !mapa) return;
    (mapa.getSource("pins") as GeoJSONSource).setData(puntos(pins, (p) => [p.lon, p.lat], (p) => ({ id: p.id, tipo: p.tipo })));
  }, [listo, pins]);

  // Marcadores del DOM, con etiqueta.
  const marcadoresRef = useRef(new Map<string, { marker: Marker; clave: string }>());
  useEffect(() => {
    const mapa = mapaRef.current;
    const lib = libRef.current;
    if (!listo || !mapa || !lib) return;
    const vivos = marcadoresRef.current;
    const lista: Marcador[] = borrador ? [...marcadores, { id: "__borrador", tipo: "campo", punto: borrador, etiqueta: "" }] : marcadores;
    const ids = new Set(lista.map((m) => m.id));
    for (const [id, { marker }] of vivos) {
      if (!ids.has(id)) {
        marker.remove();
        vivos.delete(id);
      }
    }
    for (const m of lista) {
      const clave = `${m.tipo}|${m.etiqueta}`;
      const vivo = vivos.get(m.id);
      if (vivo && vivo.clave === clave) {
        vivo.marker.setLngLat(m.punto);
        continue;
      }
      vivo?.marker.remove();
      const el = m.id === "__borrador" ? Object.assign(document.createElement("div"), { className: "marcador-borrador" }) : elementoMarcador(m);
      vivos.set(m.id, { marker: new lib.Marker({ element: el, anchor: m.id === "__borrador" ? "center" : "bottom" }).setLngLat(m.punto).addTo(mapa), clave });
    }
  }, [listo, marcadores, borrador]);

  // Encuadre: una vez por clave, sobre las líneas dibujadas.
  const encuadrado = useRef("");
  useEffect(() => {
    const mapa = mapaRef.current;
    const lib = libRef.current;
    if (!listo || !mapa || !lib || !encuadre || encuadrado.current === encuadre) return;
    const coords = [rutaNormal, rutaAlternativa, recorrido].flatMap((l) => l ?? []);
    if (coords.length < 2) return;
    const caja = new lib.LngLatBounds(coords[0], coords[0]);
    for (const c of coords) caja.extend(c);
    const ancho = typeof window !== "undefined" && window.innerWidth >= 720;
    mapa.fitBounds(caja, {
      padding: ancho ? { top: 70, bottom: 50, left: 420, right: 60 } : { top: 70, bottom: 260, left: 30, right: 30 },
      duration: 700,
      maxZoom: 13,
    });
    encuadrado.current = encuadre;
  }, [listo, encuadre, rutaNormal, rutaAlternativa, recorrido]);

  // Mientras se calcula, las rutas se atenúan al 30 %.
  useEffect(() => {
    const mapa = mapaRef.current;
    if (!listo || !mapa) return;
    for (const capa of CAPAS_RUTA) {
      mapa.setPaintProperty(capa, "line-opacity", OPACIDAD_RUTA[capa] * (calculando ? 0.3 : 1));
    }
  }, [listo, calculando]);

  return (
    <div className={`mapa mapa-modo-${modo}`}>
      <div ref={contenedor} className="mapa-lienzo" aria-label="Mapa de transitabilidad de los caminos" role="region" />
      <div className={`mapa-velo${calculando ? " visible" : ""}`} aria-hidden="true" />
      {calculando && (
        <div className="mapa-calculando" role="status" aria-live="polite">
          <span className="girador" aria-hidden="true" />
          {calculando}
        </div>
      )}
    </div>
  );
}
