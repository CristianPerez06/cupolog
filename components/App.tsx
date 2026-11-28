"use client";

// La pantalla única de Transitar: barra de escenarios, mapa y panel con el
// resumen de lluvia, las pestañas de herramientas, los reportes y el pie.
import { useMemo, useState, type KeyboardEvent } from "react";
import { ACOPIOS, CARGAS, DEMOS, ESCENARIOS, VIAJE, type DemoId } from "@/data/demo";
import { aTramos, estados as calcularEstados, kmPorEstado, type CaminosGeoJSON } from "@/lib/caminos";
import { fMm } from "@/lib/cliente/formato";
import { evaluarPiernas, puntoCardinal } from "@/lib/viento";
import { useJson } from "@/lib/cliente/useJson";
import { firmaPins, usePins } from "@/lib/cliente/usePins";
import { indiceLluvia } from "@/lib/transitabilidad";
import type { LngLat } from "@/lib/geo";
import type { Recorrido, ResultadoFlete } from "@/lib/server/flete";
import type { ResultadoRuta } from "@/lib/server/rutear";
import type { ArchivoLluvia, ArchivoViento, Campo, Estado, EscenarioId, Pin } from "@/lib/tipos";
import Mapa, { COLORES, type Marcador, type Modo } from "./Mapa";
import { AvisoViento } from "./AvisoViento";
import { FleteVuelta } from "./FleteVuelta";
import { HojaMarcar, HojaPin, SeccionReportes } from "./Reportes";
import { RutaAcopio } from "./RutaAcopio";
import { TarjetaError } from "./Tarjetas";

export type Pestana = "ruta" | "flete";

type RespuestaViento = { viento: ArchivoViento | null; maxima: { kmh: number; hora: string; direccion: number } | null };

/** La hora actual en Argentina, de 0 a 23. */
function horaActual(): number {
  const h = new Intl.DateTimeFormat("en-US", { hour: "numeric", hourCycle: "h23", timeZone: "America/Argentina/Buenos_Aires" }).format(new Date());
  return Number(h) % 24;
}

function ResumenViento({ pedido }: { pedido: { dato: RespuestaViento | null; cargando: boolean } }) {
  if (pedido.cargando && !pedido.dato) return <p className="resumen-viento">Cargando el viento…</p>;
  const m = pedido.dato?.maxima;
  if (!pedido.dato?.viento || !m) return <p className="resumen-viento">Sin datos de viento</p>;
  return (
    <p className="resumen-viento">
      Ráfaga máxima del día: {Math.round(m.kmh)} km/h a las {Number(m.hora.slice(11, 13))} h, del {puntoCardinal(m.direccion)}
    </p>
  );
}

function SelectorHora({ valor, onCambio }: { valor: number; onCambio: (h: number) => void }) {
  return (
    <label className="selector-hora">
      Salgo a las
      <select value={valor} onChange={(e) => onCambio(Number(e.target.value))}>
        {Array.from({ length: 24 }, (_, h) => (
          <option key={h} value={h}>
            {h} h
          </option>
        ))}
      </select>
      <span className="nota">para el aviso de viento</span>
    </label>
  );
}

const ETIQUETA_ESTADO: Record<Estado, string> = { verde: "Transitable", amarillo: "Regular", rojo: "Con barro" };
const ORDEN_ESTADOS: Estado[] = ["verde", "amarillo", "rojo"];
const KM = new Intl.NumberFormat("es-AR", { maximumFractionDigits: 0 });
const UN_DECIMAL = new Intl.NumberFormat("es-AR", { maximumFractionDigits: 1 });

function SelectorEscenario({ valor, onCambio }: { valor: EscenarioId; onCambio: (id: EscenarioId) => void }) {
  const alTeclear = (e: KeyboardEvent<HTMLDivElement>) => {
    const paso = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
    if (!paso) return;
    e.preventDefault();
    const i = ESCENARIOS.findIndex((x) => x.id === valor);
    const siguiente = ESCENARIOS[(i + paso + ESCENARIOS.length) % ESCENARIOS.length];
    onCambio(siguiente.id);
    (e.currentTarget.querySelector(`[data-id="${siguiente.id}"]`) as HTMLElement | null)?.focus();
  };
  return (
    <div className="escenarios" role="radiogroup" aria-label="Escenario de lluvia" onKeyDown={alTeclear}>
      {ESCENARIOS.map((e) => (
        <button
          key={e.id}
          type="button"
          role="radio"
          data-id={e.id}
          aria-checked={valor === e.id}
          tabIndex={valor === e.id ? 0 : -1}
          title={e.descripcion}
          className="escenario"
          onClick={() => onCambio(e.id)}
        >
          <span className="escenario-nombre">{e.nombre}</span>
          <span className="escenario-fecha">{e.fecha}</span>
        </button>
      ))}
    </div>
  );
}

function ResumenLluvia({ lluvia }: { lluvia: ArchivoLluvia | null }) {
  if (!lluvia) return <p className="resumen-lluvia">Cargando la lluvia…</p>;
  const centro = lluvia.celdas.r2c2;
  if (!centro) return <p className="resumen-lluvia">Sin datos de lluvia de hoy: se muestra seco</p>;
  const [anteayer, ayer, hoy] = centro;
  return (
    <p className="resumen-lluvia" title="Lluvia de anteayer · ayer · hoy en el centro del departamento">
      Centro del depto.: {fMm(anteayer)} · {fMm(ayer)} · {fMm(hoy)}{" "}
      <span className="indice">(índice {UN_DECIMAL.format(indiceLluvia(centro))} mm)</span>
    </p>
  );
}

function BarraKm({ km }: { km: Record<Estado, number> | null }) {
  const total = km ? km.verde + km.amarillo + km.rojo : 0;
  return (
    <div className="resumen-km">
      <div
        className="barra-km"
        role="img"
        aria-label={
          km ? ORDEN_ESTADOS.map((e) => `${ETIQUETA_ESTADO[e]}: ${KM.format(km[e])} km`).join(", ") : "Calculando km por estado"
        }
      >
        {km && total > 0
          ? ORDEN_ESTADOS.map((e) => <span key={e} style={{ flexGrow: km[e], background: COLORES[e] }} />)
          : <span className="barra-vacia" />}
      </div>
      <ul className="leyenda">
        {ORDEN_ESTADOS.map((e) => (
          <li key={e}>
            <span className="leyenda-color" style={{ background: COLORES[e] }} />
            {ETIQUETA_ESTADO[e]} <strong>{km ? `${KM.format(km[e])} km` : "…"}</strong>
          </li>
        ))}
      </ul>
      <p className="nota">Km de caminos de tierra y ripio. El asfalto no cambia con la lluvia.</p>
    </div>
  );
}

export default function App({ demo = "realista" }: { demo?: DemoId }) {
  const [escenario, setEscenario] = useState<EscenarioId>("hoy");
  const [pestana, setPestana] = useState<Pestana>("ruta");
  const [modo, setModo] = useState<Modo>("normal");
  const [campo, setCampo] = useState<Campo>(DEMOS[demo].campo);
  const [acopioId, setAcopioId] = useState<string>(DEMOS[demo].acopioId);
  const [borrador, setBorrador] = useState<LngLat | null>(null);
  const [pinAbierto, setPinAbierto] = useState<Pin | null>(null);
  const [cargaId, setCargaId] = useState<string | null>(null);
  // Hora de salida para el viento: por defecto la actual; en un escenario, esa hora del día del escenario.
  const [horaSalida, setHoraSalida] = useState(horaActual);
  // "Me interesa" queda solo en este navegador.
  const [interesadas, setInteresadas] = useState<Set<string>>(() => new Set());

  const { pins, crear, borrar, borrarTodos } = usePins();
  const firma = firmaPins(pins);
  const [verCortes, setVerCortes] = useState(false);
  const [panelAbierto, setPanelAbierto] = useState(true);

  const red = useJson<CaminosGeoJSON>("/caminos.geojson");
  const lluvia = useJson<ArchivoLluvia>(`/api/lluvia?escenario=${escenario}`);
  const viento = useJson<RespuestaViento>(`/api/viento?escenario=${escenario}`);
  const datosViento = viento.dato?.viento ?? null;

  const tramos = useMemo(() => (red.dato ? aTramos(red.dato) : null), [red.dato]);
  const estados = useMemo(
    () => (tramos && lluvia.dato ? calcularEstados(tramos, lluvia.dato, pins) : null),
    [tramos, lluvia.dato, pins],
  );
  const km = useMemo(() => (tramos && estados ? kmPorEstado(tramos, estados) : null), [tramos, estados]);

  // Solo se calcula lo de la pestaña abierta.
  const ruta = useJson<ResultadoRuta>(
    pestana === "ruta" ? "/api/ruta" : null,
    { escenario, origen: { lat: campo.lat, lng: campo.lng }, acopioId },
    // Los pins los lee el servidor; la firma hace que se recalcule cuando cambian.
    [escenario, campo.lat, campo.lng, acopioId, firma],
  );
  const rutaOk = pestana === "ruta" && ruta.dato?.tipo === "ok" ? ruta.dato : null;

  const flete = useJson<ResultadoFlete>(pestana === "flete" ? "/api/flete" : null, { escenario }, [escenario, firma]);
  const fleteOk = pestana === "flete" && flete.dato?.tipo === "ok" ? flete.dato : null;
  const recorrido = useJson<Recorrido | { tipo: "error"; detalle: string }>(
    pestana === "flete" && cargaId && fleteOk ? "/api/flete/recorrido" : null,
    { escenario, cargaId },
    [escenario, cargaId, firma, !!fleteOk],
  );
  const recorridoOk = pestana === "flete" && cargaId && recorrido.dato?.tipo === "ok" ? recorrido.dato : null;
  const lineaRecorrido = useMemo(
    () => recorridoOk?.piernas.flatMap((p, i) => (i === 0 ? p : p.slice(1))) ?? null,
    [recorridoOk],
  );
  const cargaElegida = CARGAS.find((c) => c.id === cargaId) ?? null;
  const acopioViaje = ACOPIOS.find((a) => a.id === VIAJE.desde_acopio_id)!;

  // Alertas de viento: se calculan acá, sobre lo que ya llegó, así cambiar la hora no vuelve a rutear.
  const alertaRuta = useMemo(() => {
    if (!rutaOk) return null;
    const elegida = rutaOk.alternativa ?? rutaOk.normal;
    // Ruta al acopio: el camión va cargado.
    return evaluarPiernas([{ linea: elegida.linea, minutos: elegida.minutos, vacio: false }], datosViento, horaSalida);
  }, [rutaOk, datosViento, horaSalida]);
  const alertaRecorrido = useMemo(() => {
    if (!recorridoOk) return null;
    // Flete: vacío de A a O, cargado de O a D y vacío de D a B.
    const piernas = recorridoOk.piernas.map((linea, i) => ({ linea, minutos: recorridoOk.tramos[i]?.minutos ?? 0, vacio: i !== 1 }));
    return evaluarPiernas(piernas, datosViento, horaSalida);
  }, [recorridoOk, datosViento, horaSalida]);
  const acopio = ACOPIOS.find((a) => a.id === acopioId)!;

  const marcadores = useMemo<Marcador[]>(
    () =>
      pestana === "ruta"
        ? [
            { id: "campo", tipo: "campo", punto: [campo.lng, campo.lat], etiqueta: campo.nombre },
            { id: "acopio", tipo: "acopio", punto: [acopio.lon, acopio.lat], etiqueta: acopio.nombre },
          ]
        : [
            { id: "A", tipo: "A", punto: [acopioViaje.lon, acopioViaje.lat], etiqueta: acopioViaje.nombre },
            ...(cargaElegida
              ? ([
                  { id: "O", tipo: "O", punto: [cargaElegida.origen_lon, cargaElegida.origen_lat], etiqueta: cargaElegida.origen_nombre },
                  { id: "D", tipo: "D", punto: [cargaElegida.destino_lon, cargaElegida.destino_lat], etiqueta: cargaElegida.destino_nombre },
                ] as Marcador[])
              : []),
            { id: "B", tipo: "B", punto: [VIAJE.hasta_lon, VIAJE.hasta_lat], etiqueta: VIAJE.hasta_nombre },
          ],
    [pestana, campo, acopio, acopioViaje, cargaElegida],
  );
  const cortes = useMemo(
    () => (!verCortes ? [] : rutaOk ? rutaOk.cortes : fleteOk ? fleteOk.cortes : []),
    [verCortes, rutaOk, fleteOk],
  );
  // Con alternativa, la de siempre va gris punteada; sin alternativa, la de siempre es la ruta.
  const rutaNormal = rutaOk?.alternativa ? rutaOk.normal.linea : null;
  const rutaAlternativa = rutaOk ? (rutaOk.alternativa ?? rutaOk.normal).linea : null;
  const encuadre =
    pestana === "ruta"
      ? rutaOk && !ruta.cargando ? `ruta|${escenario}|${campo.lat},${campo.lng}|${acopioId}|${!!rutaOk.alternativa}` : ""
      : recorridoOk && !recorrido.cargando ? `flete|${cargaId}|${escenario}` : "";

  const onClickMapa = (punto: LngLat) => {
    if (modo === "campo") {
      setCampo({ nombre: "Campo elegido en el mapa", lng: punto[0], lat: punto[1] });
      setModo("normal");
    } else if (modo === "pin") {
      // El punto ya viene pegado al camino más cercano (Mapa lo imanta).
      setBorrador(punto);
    }
  };

  const terminarMarcado = () => {
    setBorrador(null);
    setModo("normal");
  };

  const calculandoMapa =
    pestana === "ruta" && ruta.cargando
      ? "Calculando ruta…"
      : pestana === "flete" && flete.cargando
        ? "Calculando desvíos…"
        : pestana === "flete" && recorrido.cargando
          ? "Calculando ruta…"
          : red.cargando
        ? "Cargando caminos…"
        : lluvia.cargando
          ? "Cargando lluvia…"
          : null;

  return (
    <div className="app">
      <header className="barra">
        <div className="marca">
          <span className="marca-nombre">Transitar</span>
          <span className="marca-lema">¿Llego hoy al acopio?</span>
        </div>
        <SelectorEscenario valor={escenario} onCambio={setEscenario} />
      </header>

      <main className="contenido">
        <Mapa
          caminos={red.dato}
          estados={estados}
          rutaNormal={rutaNormal}
          rutaAlternativa={rutaAlternativa}
          recorrido={pestana === "flete" ? lineaRecorrido : null}
          cortes={cortes}
          marcadores={marcadores}
          pins={pins}
          borrador={borrador}
          modo={modo}
          encuadre={encuadre}
          calculando={calculandoMapa}
          onClickMapa={onClickMapa}
          onClickPin={setPinAbierto}
        />

        {modo === "pin" && (
          <HojaMarcar
            borrador={borrador}
            onGuardar={async (tipo, nota) => {
              if (!borrador) return;
              await crear(borrador, tipo, nota);
              terminarMarcado();
            }}
            onOtroLugar={() => setBorrador(null)}
            onCancelar={terminarMarcado}
          />
        )}
        {modo === "normal" && pinAbierto && (
          <HojaPin
            pin={pinAbierto}
            onCerrar={() => setPinAbierto(null)}
            onBorrar={async () => {
              await borrar(pinAbierto.id);
              setPinAbierto(null);
            }}
          />
        )}

        <aside className={`panel${panelAbierto ? " abierto" : ""}`} aria-label="Panel de herramientas">
          <button
            type="button"
            className="panel-asa"
            aria-expanded={panelAbierto}
            aria-label={panelAbierto ? "Bajar el panel" : "Subir el panel"}
            onClick={() => setPanelAbierto((a) => !a)}
          >
            <span aria-hidden="true" />
          </button>

          <div className="panel-cuerpo">
            <section className="seccion">
              <h2>Estado de los caminos</h2>
              <ResumenLluvia lluvia={lluvia.dato} />
              <ResumenViento pedido={viento} />
              <SelectorHora valor={horaSalida} onCambio={setHoraSalida} />
              {red.error && <TarjetaError titulo="No pudimos cargar los caminos" detalle={red.error} onReintentar={red.reintentar} />}
              {lluvia.error && <TarjetaError titulo="No pudimos cargar la lluvia" detalle={lluvia.error} onReintentar={lluvia.reintentar} />}
              <BarraKm km={km} />
            </section>

            <section className="seccion">
              <div className="pestanas" role="tablist" aria-label="Herramientas">
                {(
                  [
                    ["ruta", "Ruta al acopio"],
                    ["flete", "Flete de vuelta"],
                  ] as const
                ).map(([id, nombre]) => (
                  <button
                    key={id}
                    type="button"
                    role="tab"
                    id={`pestana-${id}`}
                    aria-selected={pestana === id}
                    aria-controls={`contenido-${id}`}
                    className="pestana"
                    onClick={() => setPestana(id)}
                  >
                    {nombre}
                  </button>
                ))}
              </div>
              <div role="tabpanel" id={`contenido-${pestana}`} aria-labelledby={`pestana-${pestana}`} className="pestana-contenido">
                {pestana === "ruta" ? (
                  <RutaAcopio
                    campo={campo}
                    acopioId={acopioId}
                    eligiendoCampo={modo === "campo"}
                    onCambiarCampo={(eligiendo) => setModo(eligiendo ? "campo" : "normal")}
                    onAcopio={setAcopioId}
                    pedido={ruta}
                    avisoViento={alertaRuta && <AvisoViento alerta={alertaRuta} viento={datosViento} />}
                  />
                ) : (
                  <FleteVuelta
                    pedido={flete}
                    cargaId={cargaId}
                    onElegir={setCargaId}
                    interesadas={interesadas}
                    onInteresa={(id) =>
                      setInteresadas((previas) => {
                        const nuevas = new Set(previas);
                        if (nuevas.has(id)) nuevas.delete(id);
                        else nuevas.add(id);
                        return nuevas;
                      })
                    }
                    recorrido={recorrido}
                    avisoViento={alertaRecorrido && <AvisoViento alerta={alertaRecorrido} viento={datosViento} flete />}
                  />
                )}
              </div>
              <label className="casilla">
                <input type="checkbox" checked={verCortes} onChange={(e) => setVerCortes(e.target.checked)} />
                Mostrar dónde se corta el ruteo
              </label>
            </section>

            <SeccionReportes
              cantidad={pins.length}
              marcando={modo === "pin"}
              onMarcar={() => {
                setPinAbierto(null);
                setBorrador(null);
                setModo("pin");
              }}
              onBorrarTodos={borrarTodos}
            />
          </div>

          <footer className="pie">
            Umbrales de lluvia y de viento (60 y 80 km/h de ráfaga cruzada): hipótesis del modelo, se calibran con los reportes. El
            aviso de viento es orientativo. Datos de ejemplo. Mapa ©{" "}
            <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> ·{" "}
            <a href="https://openfreemap.org" target="_blank" rel="noreferrer">OpenFreeMap</a> · Ruteo{" "}
            <a href="https://valhalla.openstreetmap.de" target="_blank" rel="noreferrer">Valhalla (FOSSGIS)</a> · Lluvia y viento{" "}
            <a href="https://open-meteo.com" target="_blank" rel="noreferrer">Open-Meteo</a>.
          </footer>
        </aside>
      </main>
    </div>
  );
}
