"use client";

// La pantalla única de Transitar: barra de escenarios, mapa y panel con el
// resumen de lluvia, las pestañas de herramientas, los reportes y el pie.
import { useMemo, useState, type KeyboardEvent } from "react";
import { ACOPIOS, ACOPIO_INICIAL, CAMPO_INICIAL, ESCENARIOS } from "@/data/demo";
import { aTramos, estados as calcularEstados, kmPorEstado, type CaminosGeoJSON } from "@/lib/caminos";
import { fMm } from "@/lib/cliente/formato";
import { useJson } from "@/lib/cliente/useJson";
import { firmaPins, usePins } from "@/lib/cliente/usePins";
import { indiceLluvia } from "@/lib/transitabilidad";
import type { LngLat } from "@/lib/geo";
import type { ResultadoRuta } from "@/lib/server/rutear";
import type { ArchivoLluvia, Campo, Estado, EscenarioId, Pin } from "@/lib/tipos";
import Mapa, { COLORES, type Marcador, type Modo } from "./Mapa";
import { HojaMarcar, HojaPin, SeccionReportes } from "./Reportes";
import { RutaAcopio } from "./RutaAcopio";
import { TarjetaError } from "./Tarjetas";

export type Pestana = "ruta" | "flete";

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

export default function App() {
  const [escenario, setEscenario] = useState<EscenarioId>("hoy");
  const [pestana, setPestana] = useState<Pestana>("ruta");
  const [modo, setModo] = useState<Modo>("normal");
  const [campo, setCampo] = useState<Campo>(CAMPO_INICIAL);
  const [acopioId, setAcopioId] = useState(ACOPIO_INICIAL);
  const [borrador, setBorrador] = useState<LngLat | null>(null);
  const [pinAbierto, setPinAbierto] = useState<Pin | null>(null);

  const { pins, crear, borrar, borrarTodos } = usePins();
  const firma = firmaPins(pins);
  const [verCortes, setVerCortes] = useState(false);
  const [panelAbierto, setPanelAbierto] = useState(true);

  const red = useJson<CaminosGeoJSON>("/caminos.geojson");
  const lluvia = useJson<ArchivoLluvia>(`/api/lluvia?escenario=${escenario}`);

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
  const acopio = ACOPIOS.find((a) => a.id === acopioId)!;

  const marcadores = useMemo<Marcador[]>(
    () =>
      pestana === "ruta"
        ? [
            { id: "campo", tipo: "campo", punto: [campo.lng, campo.lat], etiqueta: campo.nombre },
            { id: "acopio", tipo: "acopio", punto: [acopio.lon, acopio.lat], etiqueta: acopio.nombre },
          ]
        : [],
    [pestana, campo, acopio],
  );
  const cortes = useMemo(() => (verCortes && rutaOk ? rutaOk.cortes : []), [verCortes, rutaOk]);
  // Con alternativa, la de siempre va gris punteada; sin alternativa, la de siempre es la ruta.
  const rutaNormal = rutaOk?.alternativa ? rutaOk.normal.linea : null;
  const rutaAlternativa = rutaOk ? (rutaOk.alternativa ?? rutaOk.normal).linea : null;
  const encuadre =
    rutaOk && !ruta.cargando ? `ruta|${escenario}|${campo.lat},${campo.lng}|${acopioId}|${!!rutaOk.alternativa}` : "";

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
                  />
                ) : (
                  <p className="nota">Acá vas a ver las cargas de vuelta ordenadas por desvío, con el barro del día.</p>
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
            Umbrales de lluvia: hipótesis del modelo, se calibran con los reportes. Datos de ejemplo. Mapa ©{" "}
            <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> ·{" "}
            <a href="https://openfreemap.org" target="_blank" rel="noreferrer">OpenFreeMap</a> · Ruteo{" "}
            <a href="https://valhalla.openstreetmap.de" target="_blank" rel="noreferrer">Valhalla (FOSSGIS)</a> · Lluvia{" "}
            <a href="https://open-meteo.com" target="_blank" rel="noreferrer">Open-Meteo</a>.
          </footer>
        </aside>
      </main>
    </div>
  );
}
