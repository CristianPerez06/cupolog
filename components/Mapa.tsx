'use client'

// maplibre-gl v6 no tiene export por defecto: se importa por nombre.
import { type GeoJSONSource, LngLatBounds, Map as MapLibreMap, Marker, setWorkerUrl } from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
import { useEffect, useRef, useState } from 'react'

import type { CaminosGeoJSON as ColeccionTramos } from '@/lib/caminos'
import type { Estado, Pin } from '@/lib/tipos'

/** Un punto como objeto { lng, lat } (la lógica de lib/ usa tuplas [lng, lat]). */
export type LngLat = { lng: number; lat: number }

/**
 * Dónde está el worker de MapLibre. Sin esto el mapa no dibuja teselas y casi
 * no dice por qué: v6 calcula la URL del worker desde su propio
 * `import.meta.url`, que Turbopack reescribe. scripts/copy-maplibre-worker.mjs
 * lo copia a public/maplibre/ en cada `dev` y `build`.
 */
setWorkerUrl('/maplibre/maplibre-gl-worker.mjs')

const ESTILO = 'https://tiles.openfreemap.org/styles/positron'
const CENTRO: [number, number] = [-60.89, -32.78]

export const COLORES: Record<Estado | 'pavimento', string> = {
  verde: '#2f9e5a',
  amarillo: '#e0a500',
  rojo: '#d23c2c',
  pavimento: '#9aa0a6',
}

export interface Marcador {
  id: string
  lng: number
  lat: number
  tipo: 'campo' | 'acopio' | 'A' | 'B' | 'O' | 'D'
  etiqueta: string
}

export type Linea = [number, number][]

interface Props {
  caminos: ColeccionTramos | null
  estados: Estado[] | null
  rutaNormal: Linea | null
  rutaAlternativa: Linea | null
  recorrido: Linea[] | null
  cortes: { centro: LngLat }[]
  pins: Pin[]
  marcadores: Marcador[]
  borrador: LngLat | null
  modo: 'normal' | 'pin' | 'campo'
  /** Cambia cuando hay que volver a encuadrar las líneas. */
  encuadre: string
  /** Mientras se calcula: el texto de la píldora sobre el mapa, y las rutas viejas se atenúan. */
  calculando?: string | null
  onClickMapa: (p: LngLat) => void
  onClickPin: (pin: Pin) => void
}

const vacia = { type: 'FeatureCollection' as const, features: [] }

function lineas(ls: Linea[]) {
  return {
    type: 'FeatureCollection' as const,
    features: ls
      .filter((l) => l.length > 1)
      .map((coordinates, i) => ({ type: 'Feature' as const, id: i, properties: { i }, geometry: { type: 'LineString' as const, coordinates } })),
  }
}

function puntos(ps: { lng: number; lat: number; props?: Record<string, unknown> }[]) {
  return {
    type: 'FeatureCollection' as const,
    features: ps.map((p, i) => ({
      type: 'Feature' as const,
      id: i,
      properties: p.props ?? {},
      geometry: { type: 'Point' as const, coordinates: [p.lng, p.lat] },
    })),
  }
}

/**
 * El punto de camino más cercano al toque, a menos de 24 px.
 *
 * Un pin marcado con el dedo rara vez cae justo sobre el camino; pegado a la
 * ruta dibujada (o al camino de tierra más cercano) corta lo que tiene que
 * cortar. La ruta tiene prioridad sobre los demás caminos.
 */
const IMAN_PX = 24
function pegarAlCamino(m: MapLibreMap, x: number, y: number): LngLat | null {
  const caja: [[number, number], [number, number]] = [
    [x - IMAN_PX, y - IMAN_PX],
    [x + IMAN_PX, y + IMAN_PX],
  ]
  for (const capas of [['ruta-alt', 'ruta-normal', 'recorrido'], ['caminos-tierra', 'caminos-pavimento']]) {
    let mejor: { d: number; p: [number, number] } | null = null
    for (const f of m.queryRenderedFeatures(caja, { layers: capas })) {
      const g = f.geometry
      const lineas = g.type === 'LineString' ? [g.coordinates] : g.type === 'MultiLineString' ? g.coordinates : []
      for (const l of lineas) {
        for (let i = 1; i < l.length; i++) {
          const a = m.project(l[i - 1] as [number, number])
          const b = m.project(l[i] as [number, number])
          const dx = b.x - a.x
          const dy = b.y - a.y
          const l2 = dx * dx + dy * dy
          const t = l2 ? Math.max(0, Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / l2)) : 0
          const px = a.x + t * dx
          const py = a.y + t * dy
          const d = Math.hypot(x - px, y - py)
          if (d <= IMAN_PX && (!mejor || d < mejor.d)) mejor = { d, p: [px, py] }
        }
      }
    }
    if (mejor) {
      const ll = m.unproject(mejor.p)
      return { lng: ll.lng, lat: ll.lat }
    }
  }
  return null
}

export function Mapa(props: Props) {
  const contenedor = useRef<HTMLDivElement>(null)
  const mapa = useRef<MapLibreMap | null>(null)
  const [listo, setListo] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const marcadores = useRef<Marker[]>([])
  const borrador = useRef<Marker | null>(null)
  const handlers = useRef(props)
  handlers.current = props

  useEffect(() => {
    if (!contenedor.current) return
    const m = new MapLibreMap({
      container: contenedor.current,
      style: ESTILO,
      center: CENTRO,
      zoom: 10.2,
      attributionControl: { compact: true, customAttribution: 'Ruteo: Valhalla · FOSSGIS · Lluvia: Open-Meteo' },
    })
    mapa.current = m
    m.on('error', (e) => {
      if (!m.isStyleLoaded()) setError((e.error as Error | undefined)?.message ?? 'No se pudo cargar el mapa')
    })
    m.on('load', () => {
      m.addSource('caminos', { type: 'geojson', data: vacia })
      m.addLayer({
        id: 'caminos-pavimento',
        type: 'line',
        source: 'caminos',
        filter: ['==', ['get', 'clase'], 'pavimento'],
        paint: { 'line-color': COLORES.pavimento, 'line-width': ['interpolate', ['linear'], ['zoom'], 9, 0.6, 14, 2.5] },
      })
      m.addLayer({
        id: 'caminos-tierra',
        type: 'line',
        source: 'caminos',
        filter: ['!=', ['get', 'clase'], 'pavimento'],
        layout: { 'line-cap': 'round' },
        paint: {
          // Repintar es cambiar datos, no capas: el color sale de la propiedad `estado`.
          'line-color': ['match', ['get', 'estado'], 'rojo', COLORES.rojo, 'amarillo', COLORES.amarillo, COLORES.verde],
          'line-width': ['interpolate', ['linear'], ['zoom'], 9, 1, 12, 2.2, 15, 5],
          'line-opacity': 0.85,
        },
      })

      m.addSource('ruta-normal', { type: 'geojson', data: vacia })
      m.addSource('ruta-alt', { type: 'geojson', data: vacia })
      m.addSource('recorrido', { type: 'geojson', data: vacia })
      m.addLayer({
        id: 'ruta-normal',
        type: 'line',
        source: 'ruta-normal',
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': '#1d1d1f', 'line-width': 3, 'line-opacity': 0.55, 'line-dasharray': [1.5, 1.5] },
      })
      m.addLayer({
        id: 'ruta-alt-borde',
        type: 'line',
        source: 'ruta-alt',
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': '#ffffff', 'line-width': 8 },
      })
      m.addLayer({
        id: 'ruta-alt',
        type: 'line',
        source: 'ruta-alt',
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': '#1f5fd1', 'line-width': 4.5 },
      })
      m.addLayer({
        id: 'recorrido-borde',
        type: 'line',
        source: 'recorrido',
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': '#ffffff', 'line-width': 8 },
      })
      m.addLayer({
        id: 'recorrido',
        type: 'line',
        source: 'recorrido',
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: {
          'line-color': ['match', ['get', 'i'], 0, '#7a7a85', 1, '#1f5fd1', '#7a7a85'],
          'line-width': ['match', ['get', 'i'], 1, 5, 3.5],
        },
      })

      m.addSource('cortes', { type: 'geojson', data: vacia })
      m.addLayer({
        id: 'cortes',
        type: 'circle',
        source: 'cortes',
        minzoom: 11,
        paint: { 'circle-radius': 3, 'circle-color': '#ffffff', 'circle-stroke-color': COLORES.rojo, 'circle-stroke-width': 2 },
      })

      m.addSource('pins', { type: 'geojson', data: vacia })
      m.addLayer({
        id: 'pins-halo',
        type: 'circle',
        source: 'pins',
        paint: { 'circle-radius': 14, 'circle-color': ['match', ['get', 'tipo'], 'cortado', COLORES.rojo, COLORES.amarillo], 'circle-opacity': 0.2 },
      })
      m.addLayer({
        id: 'pins',
        type: 'circle',
        source: 'pins',
        paint: {
          'circle-radius': 7,
          'circle-color': ['match', ['get', 'tipo'], 'cortado', COLORES.rojo, COLORES.amarillo],
          'circle-stroke-color': '#ffffff',
          'circle-stroke-width': 2.5,
        },
      })

      m.on('click', (e) => {
        const enPin = m.queryRenderedFeatures(e.point, { layers: ['pins', 'pins-halo'] })[0]
        const h = handlers.current
        if (enPin && h.modo === 'normal') {
          const pin = h.pins.find((p) => p.id === enPin.properties?.id)
          if (pin) h.onClickPin(pin)
          return
        }
        if (h.modo === 'pin') {
          h.onClickMapa(pegarAlCamino(m, e.point.x, e.point.y) ?? { lng: e.lngLat.lng, lat: e.lngLat.lat })
          return
        }
        h.onClickMapa({ lng: e.lngLat.lng, lat: e.lngLat.lat })
      })
      m.on('mouseenter', 'pins', () => (m.getCanvas().style.cursor = 'pointer'))
      m.on('mouseleave', 'pins', () => (m.getCanvas().style.cursor = ''))
      setListo(true)
    })
    return () => {
      m.remove()
      mapa.current = null
    }
  }, [])

  // Caminos coloreados por estado.
  useEffect(() => {
    const m = mapa.current
    if (!listo || !m || !props.caminos) return
    const est = props.estados
    for (const f of props.caminos.features) {
      ;(f.properties as unknown as Record<string, unknown>).estado = est ? est[f.properties.id] : 'verde'
    }
    ;(m.getSource('caminos') as GeoJSONSource).setData(props.caminos as unknown as Parameters<GeoJSONSource["setData"]>[0])
  }, [listo, props.caminos, props.estados])

  useEffect(() => {
    const m = mapa.current
    if (!listo || !m) return
    ;(m.getSource('ruta-normal') as GeoJSONSource).setData(lineas(props.rutaNormal ? [props.rutaNormal] : []))
    ;(m.getSource('ruta-alt') as GeoJSONSource).setData(lineas(props.rutaAlternativa ? [props.rutaAlternativa] : []))
    ;(m.getSource('recorrido') as GeoJSONSource).setData(lineas(props.recorrido ?? []))
  }, [listo, props.rutaNormal, props.rutaAlternativa, props.recorrido])

  useEffect(() => {
    const m = mapa.current
    if (!listo || !m) return
    ;(m.getSource('cortes') as GeoJSONSource).setData(puntos(props.cortes.map((c) => c.centro)))
  }, [listo, props.cortes])

  useEffect(() => {
    const m = mapa.current
    if (!listo || !m) return
    ;(m.getSource('pins') as GeoJSONSource).setData(
      puntos(props.pins.map((p) => ({ lng: p.lon, lat: p.lat, props: { id: p.id, tipo: p.tipo } }))),
    )
  }, [listo, props.pins])

  // Campo, acopio y paradas del flete, como marcadores DOM.
  useEffect(() => {
    const m = mapa.current
    if (!listo || !m) return
    for (const mk of marcadores.current) mk.remove()
    marcadores.current = props.marcadores.map((d) => {
      const el = document.createElement('div')
      el.className = `marcador marcador-${d.tipo}`
      el.title = d.etiqueta
      const letra = document.createElement('span')
      letra.textContent = d.tipo === 'campo' ? '' : d.tipo === 'acopio' ? '' : d.tipo
      el.appendChild(letra)
      const etiqueta = document.createElement('em')
      etiqueta.textContent = d.etiqueta
      el.appendChild(etiqueta)
      return new Marker({ element: el, anchor: 'center' }).setLngLat([d.lng, d.lat]).addTo(m)
    })
  }, [listo, props.marcadores])

  useEffect(() => {
    const m = mapa.current
    if (!listo || !m) return
    borrador.current?.remove()
    borrador.current = null
    if (props.borrador) {
      const el = document.createElement('div')
      el.className = 'marcador-borrador'
      borrador.current = new Marker({ element: el }).setLngLat([props.borrador.lng, props.borrador.lat]).addTo(m)
    }
  }, [listo, props.borrador])

  // Encuadrar lo que se está mostrando.
  useEffect(() => {
    const m = mapa.current
    if (!listo || !m || !props.encuadre) return
    const ls = [props.rutaAlternativa, props.rutaNormal, ...(props.recorrido ?? [])].filter(Boolean) as Linea[]
    const coords = ls.flat()
    if (coords.length < 2) return
    const b = new LngLatBounds(coords[0], coords[0])
    for (const c of coords) b.extend(c)
    const ancho = window.innerWidth
    const padding = ancho > 900 ? { top: 80, bottom: 60, left: 440, right: 60 } : { top: 70, bottom: Math.round(window.innerHeight * 0.48), left: 30, right: 30 }
    m.fitBounds(b, { padding, duration: 700, maxZoom: 13 })
    // Solo cuando cambia la clave de encuadre, no en cada repintado.
  }, [listo, props.encuadre])

  // Mientras se calcula, las rutas que están son las viejas: se atenúan.
  useEffect(() => {
    const m = mapa.current
    if (!listo || !m) return
    const f = props.calculando ? 0.3 : 1
    m.setPaintProperty('ruta-normal', 'line-opacity', 0.55 * f)
    for (const capa of ['ruta-alt', 'ruta-alt-borde', 'recorrido', 'recorrido-borde']) m.setPaintProperty(capa, 'line-opacity', f)
  }, [listo, props.calculando])

  return (
    <div className={`mapa modo-${props.modo}`}>
      <div ref={contenedor} className="mapa-lienzo" />
      {/* Oscurece solo el mapa mientras se calcula; el panel y la barra quedan por encima. */}
      <div className={`mapa-velo ${props.calculando ? 'visible' : ''}`} aria-hidden="true" />
      {props.calculando && (
        <div className="mapa-calculando" role="status" aria-live="polite">
          <span className="girador" aria-hidden="true" />
          {props.calculando}
        </div>
      )}
      {error && <div className="mapa-error">El mapa base no cargó: {error}</div>}
    </div>
  )
}
