'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'

import { ACOPIOS, CARGAS, DEMOS, ESCENARIOS, VIAJE, type DemoId } from '@/data/demo'
import { aTramos, estados as calcularEstados, type CaminosGeoJSON as ColeccionTramos } from '@/lib/caminos'
import { fArs, fKm, fMas, fMin, fMm } from '@/lib/cliente/formato'
import { usePins } from '@/lib/cliente/usePins'
import { useJson } from '@/lib/cliente/useJson'
import { indiceLluvia } from '@/lib/transitabilidad'
import { evaluarPiernas, puntoCardinal } from '@/lib/viento'
import type { AlertaViento, ArchivoLluvia, ArchivoViento, EscenarioId, Estado, Pin, TipoPin } from '@/lib/tipos'
import type { ResultadoRuta } from '@/lib/server/rutear'
import type { ResultadoFlete } from '@/lib/server/flete'

import { COLORES, Mapa, type Linea, type LngLat, type Marcador } from './Mapa'

type Pestana = 'ruta' | 'flete'
type Modo = 'normal' | 'pin' | 'campo'

interface Recorrido {
  km: number
  minutos: number
  piernas: Linea[]
  /** Km y minutos de cada pierna (A→O, O→D, D→B). */
  tramos?: { km: number; minutos: number }[]
}

interface RespuestaViento {
  viento: ArchivoViento | null
  maxima: { kmh: number; hora: string; direccion: number } | null
}

/** La hora actual en Argentina, de 0 a 23. */
function horaArgentina(): number {
  const h = new Intl.DateTimeFormat('es-AR', { hour: 'numeric', hourCycle: 'h23', timeZone: 'America/Argentina/Buenos_Aires' }).format(new Date())
  return Number(h) % 24
}

/** "a las 15 h", o "mañana a las 3 h" si el índice cae en el segundo día del pronóstico. */
function aLaHora(viento: ArchivoViento | null, i: number): string {
  const iso = viento?.horas[i]
  const h = iso ? Number(iso.slice(11, 13)) : i % 24
  const otroDia = iso && viento?.horas[0] && iso.slice(0, 10) !== viento.horas[0].slice(0, 10)
  return `${otroDia ? 'mañana ' : ''}a las ${h} h`
}

const PIERNAS = ['la ida a buscar la carga (A → O)', 'el traslado de la carga (O → D)', 'la vuelta a la base (D → B)']

export function App({ demo = 'realista' }: { demo?: DemoId }) {
  const [escenario, setEscenario] = useState<EscenarioId>('hoy')
  const [pestana, setPestana] = useState<Pestana>('ruta')
  const [modo, setModo] = useState<Modo>('normal')
  const caso = DEMOS[demo]
  const [campo, setCampo] = useState<LngLat & { nombre: string }>({ lng: caso.campo.lng, lat: caso.campo.lat, nombre: caso.campo.nombre })
  const [acopioId, setAcopioId] = useState<string>(caso.acopioId)
  const [borrador, setBorrador] = useState<LngLat | null>(null)
  const [tipoPin, setTipoPin] = useState<TipoPin>('cortado')
  const [notaPin, setNotaPin] = useState('')
  const [pinElegido, setPinElegido] = useState<Pin | null>(null)
  const [cargaElegida, setCargaElegida] = useState<string | null>(null)
  const [interesados, setInteresados] = useState<Set<string>>(new Set())
  const [verCortes, setVerCortes] = useState(false)
  const [panelAbierto, setPanelAbierto] = useState(true)
  const [horaSalida, setHoraSalida] = useState<number>(horaArgentina)

  const [caminos, setCaminos] = useState<ColeccionTramos | null>(null)
  useEffect(() => {
    fetch('/caminos.geojson')
      .then((r) => r.json())
      .then((fc: ColeccionTramos) => setCaminos(fc))
  }, [])
  const tramos = useMemo(() => (caminos ? aTramos(caminos) : null), [caminos])

  const { pins, crear, borrar, borrarTodos } = usePins()
  const firmaPins = pins.map((p) => `${p.id}:${p.tipo}`).join(',')

  const lluvia = useJson<ArchivoLluvia>(`/api/lluvia?escenario=${escenario}`, undefined, [])
  const lluviaActual = lluvia.dato
  const viento = useJson<RespuestaViento>(`/api/viento?escenario=${escenario}`, undefined, [])
  const vientoActual = viento.dato?.viento ?? null

  const estados: Estado[] | null = useMemo(
    () => (tramos && lluviaActual ? calcularEstados(tramos, lluviaActual, pins) : null),
    [tramos, lluviaActual, pins],
  )

  const resumen = useMemo(() => {
    if (!tramos || !estados) return null
    const km = { verde: 0, amarillo: 0, rojo: 0 }
    for (const t of tramos) if (t.props.clase !== 'pavimento') km[estados[t.props.id]] += t.props.km
    return km
  }, [tramos, estados])

  const acopio = ACOPIOS.find((a) => a.id === acopioId)!
  const ruta = useJson<ResultadoRuta>(
    pestana === 'ruta' ? '/api/ruta' : null,
    { escenario, origen: { lat: campo.lat, lng: campo.lng }, acopioId },
    [escenario, campo.lat, campo.lng, acopioId, firmaPins],
  )
  const flete = useJson<ResultadoFlete | { tipo: 'error'; detalle: string }>(
    pestana === 'flete' ? '/api/flete' : null,
    { escenario },
    [escenario, firmaPins],
  )
  const recorrido = useJson<Recorrido>(
    pestana === 'flete' && cargaElegida ? '/api/flete/recorrido' : null,
    { escenario, cargaId: cargaElegida },
    [escenario, cargaElegida, firmaPins],
  )

  const onClickMapa = useCallback(
    (p: LngLat) => {
      setPinElegido(null)
      if (modo === 'pin') setBorrador(p)
      else if (modo === 'campo') {
        setCampo({ ...p, nombre: 'Campo elegido en el mapa' })
        setModo('normal')
      }
    },
    [modo],
  )

  const guardarPin = async () => {
    if (!borrador) return
    await crear([borrador.lng, borrador.lat], tipoPin, notaPin.trim())
    setBorrador(null)
    setNotaPin('')
    setModo('normal')
  }

  // Lo que se dibuja según la pestaña.
  const r = pestana === 'ruta' && ruta.dato?.tipo === 'ok' ? ruta.dato : null
  const f = pestana === 'flete' && flete.dato?.tipo === 'ok' ? flete.dato : null
  const carga = CARGAS.find((c) => c.id === cargaElegida) ?? null
  const puerto = ACOPIOS.find((a) => a.id === VIAJE.desde_acopio_id)!

  const marcadores: Marcador[] = useMemo(() => {
    if (pestana === 'ruta') {
      return [
        { id: 'campo', tipo: 'campo', lng: campo.lng, lat: campo.lat, etiqueta: campo.nombre },
        { id: 'acopio', tipo: 'acopio', lng: acopio.lon, lat: acopio.lat, etiqueta: acopio.nombre },
      ]
    }
    const ms: Marcador[] = [
      { id: 'A', tipo: 'A', lng: puerto.lon, lat: puerto.lat, etiqueta: puerto.nombre },
      { id: 'B', tipo: 'B', lng: VIAJE.hasta_lon, lat: VIAJE.hasta_lat, etiqueta: VIAJE.hasta_nombre },
    ]
    if (carga) {
      ms.push({ id: 'O', tipo: 'O', lng: carga.origen_lon, lat: carga.origen_lat, etiqueta: carga.origen_nombre })
      ms.push({ id: 'D', tipo: 'D', lng: carga.destino_lon, lat: carga.destino_lat, etiqueta: carga.destino_nombre })
    }
    return ms
  }, [pestana, campo, acopio, puerto, carga])

  const cortes = (verCortes ? (pestana === 'ruta' ? r?.cortes ?? [] : f?.cortes ?? []) : []).map((c) => ({ centro: { lng: c.centro[0], lat: c.centro[1] } }))
  const rutaNormal = r ? r.normal.linea : null
  const rutaAlt = r?.alternativa ? r.alternativa.linea : null
  const recorridoLineas = pestana === 'flete' && cargaElegida ? recorrido.dato?.piernas ?? null : null
  const encuadre =
    pestana === 'ruta'
      ? r
        ? `ruta|${escenario}|${campo.lat}|${acopioId}|${r.alternativa ? 1 : 0}`
        : ''
      : recorridoLineas
        ? `flete|${cargaElegida}|${escenario}`
        : ''

  // El viento se evalúa acá, sobre la ruta que ya llegó: cambiar la hora no vuelve a rutear.
  const alertaRuta: AlertaViento | null = useMemo(() => {
    if (!r || viento.cargando) return null
    const elegida = r.alternativa ?? r.normal
    // A la ruta al acopio se va cargado: es sacar la cosecha.
    return evaluarPiernas([{ linea: elegida.linea, minutos: elegida.minutos, vacio: false }], vientoActual, horaSalida)
  }, [r, vientoActual, viento.cargando, horaSalida])

  const rec = cargaElegida ? recorrido.dato : null
  const alertaRecorrido: AlertaViento | null = useMemo(() => {
    if (!rec || viento.cargando) return null
    // A → O vacío, O → D cargado, D → B vacío.
    const piernas = rec.piernas.map((linea, i) => ({ linea, minutos: rec.tramos?.[i]?.minutos ?? rec.minutos / rec.piernas.length, vacio: i !== 1 }))
    return evaluarPiernas(piernas, vientoActual, horaSalida)
  }, [rec, vientoActual, viento.cargando, horaSalida])

  const maxima = viento.dato?.maxima ?? null
  const centro = lluviaActual?.celdas.r2c2
  const escenarioActual = ESCENARIOS.find((e) => e.id === escenario)!

  return (
    <div className="app">
      <Mapa
        caminos={caminos}
        estados={estados}
        rutaNormal={rutaNormal}
        rutaAlternativa={rutaAlt}
        recorrido={recorridoLineas}
        cortes={cortes}
        pins={pins}
        marcadores={marcadores}
        borrador={borrador}
        modo={modo}
        encuadre={encuadre}
        calculando={
          pestana === 'ruta' && ruta.cargando
            ? 'Calculando ruta…'
            : pestana === 'flete' && (flete.cargando || recorrido.cargando)
              ? 'Calculando desvíos…'
              : null
        }
        onClickMapa={onClickMapa}
        onClickPin={setPinElegido}
      />

      <header className="barra">
        <div className="marca">
          <strong>Transitar</strong>
          <span>¿Llego hoy al acopio? · Depto. San Lorenzo</span>
        </div>
        <div className="escenarios" role="radiogroup" aria-label="Escenario de lluvia">
          {ESCENARIOS.map((e) => (
            <button
              key={e.id}
              role="radio"
              aria-checked={e.id === escenario}
              className={e.id === escenario ? 'activo' : ''}
              onClick={() => setEscenario(e.id)}
              title={e.descripcion}
            >
              {e.nombre}
              <small>{e.fecha}</small>
            </button>
          ))}
        </div>
      </header>

      <aside className={`panel ${panelAbierto ? 'abierto' : 'cerrado'}`}>
        <button className="panel-asa" onClick={() => setPanelAbierto((x) => !x)} aria-label={panelAbierto ? 'Bajar panel' : 'Subir panel'}>
          <span />
        </button>

        <section className="lluvia">
          <div>
            <h3>{escenarioActual.nombre}</h3>
            <p>
              {lluvia.cargando && !lluviaActual
                ? 'Cargando lluvia…'
                : centro
                  ? `Centro del depto.: ${fMm(centro[0])} · ${fMm(centro[1])} · ${fMm(centro[2])} (índice ${fMm(indiceLluvia(centro))})`
                  : escenario === 'hoy'
                    ? 'Sin datos de lluvia de hoy: se muestra seco'
                    : ''}
            </p>
            <p>
              {viento.cargando && !viento.dato
                ? 'Cargando viento…'
                : maxima
                  ? `Ráfagas de hasta ${Math.round(maxima.kmh)} km/h, a las ${Number(maxima.hora.slice(11, 13))} h, del ${puntoCardinal(maxima.direccion)}`
                  : 'Sin datos de viento'}
            </p>
          </div>
          <div className="campo-fila salida">
            <div>
              <label htmlFor="hora-salida">Salgo a las</label>
              <select id="hora-salida" value={horaSalida} onChange={(e) => setHoraSalida(Number(e.target.value))}>
                {Array.from({ length: 24 }, (_, h) => (
                  <option key={h} value={h}>
                    {String(h).padStart(2, '0')}:00
                  </option>
                ))}
              </select>
            </div>
          </div>
          {resumen && (
            <div className="barra-estados" title="Km de caminos de tierra y ripio por estado">
              {(['verde', 'amarillo', 'rojo'] as const).map((k) => (
                <span key={k} style={{ flexGrow: resumen[k], background: COLORES[k] }} />
              ))}
            </div>
          )}
          {resumen && (
            <p className="leyenda-km">
              <i style={{ background: COLORES.verde }} /> {Math.round(resumen.verde)} km
              <i style={{ background: COLORES.amarillo }} /> {Math.round(resumen.amarillo)} km
              <i style={{ background: COLORES.rojo }} /> {Math.round(resumen.rojo)} km
            </p>
          )}
        </section>

        <nav className="pestanas">
          <button className={pestana === 'ruta' ? 'activo' : ''} onClick={() => setPestana('ruta')}>
            Ruta al acopio
          </button>
          <button className={pestana === 'flete' ? 'activo' : ''} onClick={() => setPestana('flete')}>
            Flete de vuelta
          </button>
        </nav>

        {pestana === 'ruta' ? (
          <section className="contenido">
            <div className="campo-fila">
              <div>
                <label>Desde</label>
                <strong>{campo.nombre}</strong>
              </div>
              <button className={`chico ${modo === 'campo' ? 'activo' : ''}`} onClick={() => setModo(modo === 'campo' ? 'normal' : 'campo')}>
                {modo === 'campo' ? 'Tocá el mapa…' : 'Cambiar'}
              </button>
            </div>
            <div className="campo-fila">
              <div>
                <label htmlFor="acopio">Hasta</label>
                <select id="acopio" value={acopioId} onChange={(e) => setAcopioId(e.target.value)}>
                  {ACOPIOS.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.nombre}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <VeredictoRuta ruta={ruta.dato} cargando={ruta.cargando} error={ruta.error} reintentar={ruta.reintentar} alerta={alertaRuta} viento={vientoActual} />
          </section>
        ) : (
          <section className="contenido">
            <div className="viaje">
              <strong>{VIAJE.camion}</strong>
              <span>
                Descargó en <b>{puerto.nombre}</b> y vuelve vacío a <b>{VIAJE.hasta_nombre}</b>
                {f?.directoHoy != null && <> · directo {fMin(f.directoHoy)}</>}
              </span>
            </div>
            <ListaFlete
              flete={flete.dato}
              cargando={flete.cargando}
              error={flete.error}
              reintentar={flete.reintentar}
              elegida={cargaElegida}
              elegir={(id) => setCargaElegida(id === cargaElegida ? null : id)}
              interesados={interesados}
              alternarInteres={(id) =>
                setInteresados((s) => {
                  const n = new Set(s)
                  if (n.has(id)) n.delete(id)
                  else n.add(id)
                  return n
                })
              }
              recorrido={recorrido.dato && cargaElegida ? recorrido.dato : null}
              cargandoRecorrido={recorrido.cargando}
              alerta={alertaRecorrido}
              viento={vientoActual}
            />
          </section>
        )}

        <section className="reportes">
          <div className="reportes-cabeza">
            <h3>Reportes de caminos</h3>
            <span>{pins.length ? `${pins.length} en el mapa` : 'Ninguno todavía'}</span>
          </div>
          <div className="reportes-acciones">
            <button
              className={`principal ${modo === 'pin' ? 'activo' : ''}`}
              onClick={() => {
                setModo(modo === 'pin' ? 'normal' : 'pin')
                setBorrador(null)
              }}
            >
              {modo === 'pin' ? 'Cancelar' : 'Marcar camino cortado'}
            </button>
            {pins.length > 0 && (
              <button className="chico" onClick={() => void borrarTodos()}>
                Borrar todos
              </button>
            )}
          </div>
          <label className="ver-cortes">
            <input type="checkbox" checked={verCortes} onChange={(e) => setVerCortes(e.target.checked)} /> Mostrar dónde se corta el ruteo
          </label>
        </section>

        <footer className="pie">
          Umbrales de lluvia y de viento: hipótesis del modelo, se calibran con los reportes. Datos de ejemplo. Mapa ©
          OpenStreetMap · OpenFreeMap · Ruteo Valhalla (FOSSGIS) · Lluvia y viento Open-Meteo.
        </footer>
      </aside>

      {modo === 'pin' && (
        <div className="hoja-pin">
          {!borrador ? (
            <p>Tocá el camino en el mapa donde está cortado o con barro.</p>
          ) : (
            <>
              <div className="tipo-pin">
                <button className={tipoPin === 'cortado' ? 'activo rojo' : ''} onClick={() => setTipoPin('cortado')}>
                  Cortado
                </button>
                <button className={tipoPin === 'barro' ? 'activo amarillo' : ''} onClick={() => setTipoPin('barro')}>
                  Con barro
                </button>
              </div>
              <input placeholder="Nota (opcional): “se hunde en el bajo”" value={notaPin} onChange={(e) => setNotaPin(e.target.value)} maxLength={200} />
              <div className="hoja-acciones">
                <button className="chico" onClick={() => setBorrador(null)}>
                  Otro lugar
                </button>
                <button className="principal" onClick={() => void guardarPin()}>
                  Guardar reporte
                </button>
              </div>
            </>
          )}
        </div>
      )}

      {pinElegido && modo === 'normal' && (
        <div className="hoja-pin">
          <p>
            <b>{pinElegido.tipo === 'cortado' ? 'Camino cortado' : 'Camino con barro'}</b>
            {pinElegido.nota && <> · “{pinElegido.nota}”</>}
            <br />
            <small>Reportado {new Date(pinElegido.creado_en).toLocaleString('es-AR', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' })}</small>
          </p>
          <div className="hoja-acciones">
            <button className="chico" onClick={() => setPinElegido(null)}>
              Cerrar
            </button>
            <button
              className="principal"
              onClick={() => {
                void borrar(pinElegido.id)
                setPinElegido(null)
              }}
            >
              Ya se puede pasar
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

/** La tarjeta que ocupa el lugar del resultado mientras se calcula. */
function Calculando({ titulo, detalle }: { titulo: string; detalle: string }) {
  return (
    <div className="veredicto gris calculando" role="status" aria-live="polite">
      <div className="calculando-fila">
        <span className="girador" aria-hidden="true" />
        <div>
          <strong>{titulo}</strong>
          <p>{detalle}</p>
        </div>
      </div>
      <div className="progreso-indeterminado" aria-hidden="true" />
    </div>
  )
}

/** El aviso de viento cruzado de un recorrido; nada si no hay alerta. */
function AvisoViento({ alerta, viento, conPierna }: { alerta: AlertaViento | null; viento: ArchivoViento | null; conPierna: boolean }) {
  if (!alerta) return null
  if (!alerta.hayDatos) return <p className="detalle">Sin datos de viento</p>
  if (alerta.nivel === 'ninguno') return null
  const donde = conPierna ? `, en ${PIERNAS[alerta.pierna] ?? 'el recorrido'}` : ''
  const vacio = alerta.vacio ? ', con el camión vacío' : ''
  const ventana =
    alerta.ventana !== null
      ? ` Con menos viento si salís ${aLaHora(viento, alerta.ventana)}.`
      : ' No hay una hora con menos viento en el pronóstico.'
  return (
    <p className={`aviso viento ${alerta.nivel === 'peligro' ? 'rojo' : 'amarillo'}`} role="alert">
      {alerta.nivel === 'peligro' ? '⚠ Peligro de vuelco: ' : '⚠ Viento fuerte: '}
      ráfagas de {Math.round(alerta.cruzadoMaxKmh)} km/h de costado {aLaHora(viento, alerta.hora)}, del {puntoCardinal(alerta.direccion)}
      {donde}
      {vacio}.{ventana}
    </p>
  )
}

export function VeredictoRuta({
  ruta,
  cargando,
  error,
  reintentar,
  alerta,
  viento,
}: {
  ruta: ResultadoRuta | null
  cargando: boolean
  error: string | null
  reintentar: () => void
  alerta: AlertaViento | null
  viento: ArchivoViento | null
}) {
  // Con un resultado viejo en pantalla no se sabe que se está recalculando: se reemplaza.
  if (cargando) return <Calculando titulo="Buscando la ruta con menos barro…" detalle="Si hay barro, prueba desvíos: puede tardar unos segundos." />
  // El error va antes que "sin resultado": si el primer pedido falla, no hay resultado y hay que decirlo.
  if (error || ruta?.tipo === 'error') {
    return (
      <div className="veredicto gris">
        <h2>No pudimos calcular la ruta</h2>
        <p>{ruta?.tipo === 'error' ? ruta.detalle : error}</p>
        <button className="chico" onClick={reintentar}>
          Reintentar
        </button>
      </div>
    )
  }
  if (!ruta) return <Calculando titulo="Buscando la ruta con menos barro…" detalle="Si hay barro, prueba desvíos: puede tardar unos segundos." />
  if (ruta.tipo === 'sin-camino') {
    return (
      <div className="veredicto rojo">
        <h2>No hay camino</h2>
        <p>Valhalla no encuentra cómo llegar en camión desde ese punto.</p>
      </div>
    )
  }
  const { normal, alternativa: alt } = ruta
  const final = alt ?? normal
  const clase = ruta.sinCaminoLimpio ? 'rojo' : alt ? 'amarillo' : 'verde'
  return (
    <div className={`veredicto ${clase}`}>
      {ruta.sinCaminoLimpio ? (
        <>
          <h2>No se llega hoy sin pasar por barro</h2>
          <p>
            La ruta con menos barro tiene <b>{fKm(final.rojoKm + final.rojoExtremoKm)}</b> en rojo
            {alt && <> (la normal, {fKm(normal.rojoKm + normal.rojoExtremoKm)})</>}.
          </p>
        </>
      ) : alt ? (
        <>
          <h2>Se llega, con desvío: {fMas(ruta.extraMin)}</h2>
          <p>
            La ruta de siempre pasa por{' '}
            {[
              normal.rojoKm > 0.05 ? `${fKm(normal.rojoKm + normal.rojoExtremoKm)} de camino en rojo` : null,
              ruta.normalPasaPorPin ? 'un camino reportado como cortado' : null,
            ]
              .filter(Boolean)
              .join(' y ')}
            . La alternativa los esquiva.
          </p>
        </>
      ) : (
        <>
          <h2>Hoy se llega</h2>
          <p>La ruta de siempre está transitable.</p>
        </>
      )}
      <table className="comparacion">
        <tbody>
          <tr className={alt ? 'tachada' : ''}>
            <th>
              <i className="linea-normal" /> {alt ? 'De siempre' : 'Ruta'}
            </th>
            <td>{fMin(normal.minutos)}</td>
            <td>{fKm(normal.km)}</td>
            <td className={normal.rojoKm + normal.rojoExtremoKm > 0.05 ? 'barro' : ''}>
              {normal.rojoKm + normal.rojoExtremoKm > 0.05 ? `${fKm(normal.rojoKm + normal.rojoExtremoKm)} barro` : 'sin barro'}
            </td>
          </tr>
          {alt && (
            <tr>
              <th>
                <i className="linea-alt" /> Alternativa
              </th>
              <td>{fMin(alt.minutos)}</td>
              <td>{fKm(alt.km)}</td>
              <td className={alt.rojoKm + alt.rojoExtremoKm > 0.05 ? 'barro' : ''}>
                {alt.rojoKm + alt.rojoExtremoKm > 0.05 ? `${fKm(alt.rojoKm + alt.rojoExtremoKm)} barro` : 'sin barro'}
              </td>
            </tr>
          )}
        </tbody>
      </table>
      {final.amarilloKm > 0.1 && <p className="aviso amarillo">⚠ {fKm(final.amarilloKm)} en estado regular</p>}
      {final.rojoExtremoKm >= 0.3 && !ruta.sinCaminoLimpio && (
        <p className="aviso rojo">La salida del campo tiene {fKm(final.rojoExtremoKm)} de barro</p>
      )}
      <AvisoViento alerta={alerta} viento={viento} conPierna={false} />
      {ruta.cortes.length > 0 && (
        <p className="detalle">
          {ruta.cortes.length} cortes en el ruteo · {ruta.vueltas} {ruta.vueltas === 1 ? 'vuelta' : 'vueltas'} a Valhalla
        </p>
      )}
    </div>
  )
}

function ListaFlete({
  flete,
  cargando,
  error,
  reintentar,
  elegida,
  elegir,
  interesados,
  alternarInteres,
  recorrido,
  cargandoRecorrido,
  alerta,
  viento,
}: {
  flete: ResultadoFlete | { tipo: 'error'; detalle: string } | null
  cargando: boolean
  error: string | null
  reintentar: () => void
  elegida: string | null
  elegir: (id: string) => void
  interesados: Set<string>
  alternarInteres: (id: string) => void
  recorrido: Recorrido | null
  cargandoRecorrido: boolean
  alerta: AlertaViento | null
  viento: ArchivoViento | null
}) {
  if (cargando) return <Calculando titulo="Calculando los desvíos de cada carga…" detalle="La primera vez tarda unos segundos." />
  if (error || flete?.tipo === 'error') {
    return (
      <div className="veredicto gris">
        <h2>No pudimos calcular el flete</h2>
        <p>{flete?.tipo === 'error' ? flete.detalle : error}</p>
        <button className="chico" onClick={reintentar}>
          Reintentar
        </button>
      </div>
    )
  }
  if (!flete) return <Calculando titulo="Calculando los desvíos de cada carga…" detalle="La primera vez tarda unos segundos." />
  const retirables = flete.cargas.filter((c) => c.estado === 'retirable').length
  return (
    <div>
      <p className="resumen-flete">
        <b>{retirables}</b> de {flete.cargas.length} cargas se pueden levantar hoy, ordenadas por cuánto le agregan al viaje.
      </p>
      <ul className="cargas">
        {flete.cargas.map((rc) => {
          const c = CARGAS.find((x) => x.id === rc.id)!
          const desvio = rc.desvioHoy ?? rc.desvioBase
          return (
            <li key={c.id} className={`carga ${rc.estado} ${elegida === c.id ? 'elegida' : ''}`}>
              <button className="carga-cuerpo" onClick={() => elegir(c.id)}>
                <div className="carga-cabeza">
                  <strong>{c.productor}</strong>
                  <span className="desvio">{desvio != null ? fMas(desvio) : '—'}</span>
                </div>
                <div className="carga-detalle">
                  {c.toneladas} t · {c.detalle} · {fArs(c.tarifa_ars)}
                </div>
                <div className="carga-detalle">
                  {c.origen_nombre} → {c.destino_nombre}
                </div>
                <div className="carga-pie">
                  {rc.estado === 'retirable' && <span className="badge verde">Retirable hoy</span>}
                  {rc.estado === 'demora' && <span className="badge amarillo">Con desvíos</span>}
                  {rc.estado === 'cortado' && <span className="badge gris">{rc.motivo ?? 'Camino cortado al destino'}</span>}
                  <span className="ventana">hasta las {c.ventana_hasta}</span>
                </div>
                {elegida === c.id && (
                  <div className="carga-recorrido">
                    {cargandoRecorrido && !recorrido
                      ? 'Dibujando recorrido…'
                      : recorrido
                        ? `Recorrido A → O → D → B: ${fMin(recorrido.minutos)}, ${fKm(recorrido.km)}`
                        : ''}
                    {rc.desvioBase != null && rc.desvioHoy != null && Math.abs(rc.desvioHoy - rc.desvioBase) >= 1 && (
                      <> · en un día seco serían {fMas(rc.desvioBase)}</>
                    )}
                    {recorrido && <AvisoViento alerta={alerta} viento={viento} conPierna />}
                  </div>
                )}
              </button>
              {rc.estado !== 'cortado' && (
                <button className={`chico interes ${interesados.has(c.id) ? 'activo' : ''}`} onClick={() => alternarInteres(c.id)}>
                  {interesados.has(c.id) ? '✓ Te interesa' : 'Me interesa'}
                </button>
              )}
            </li>
          )
        })}
      </ul>
    </div>
  )
}
