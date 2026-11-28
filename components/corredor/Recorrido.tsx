"use client";
// El recorrido guiado de CupoLog.html (el `coach`), adaptado a los cupos y al
// barro de los caminos. Solo en la demo: al empezar, borra lo confirmado y
// vuelve al inicio. Los pasos que esperan una acción avanzan cuando la pantalla
// emite el evento (`emitir`).
import { useCallback, useEffect, useImperativeHandle, useLayoutEffect, useRef, useState, type CSSProperties, type Ref } from "react";
import estilos from "@/app/corredor/corredor.module.css";
import { ID_CONTENEDOR } from "./tema";

export type ControlRecorrido = { empezar: () => void; emitir: (evento: string) => void };

const CLAVE = "cupolog-tour-v1";

/**
 * El guion de la demo (escenario congelado del 17/08/2025): la solicitud de soja
 * de Agroexport Rosario en Puerto Gral. San Martín. Su ventana arranca el lunes
 * 18/08 y la tormenta del martes 19/08 deja los caminos de tierra con barro.
 */
type Paso = {
  modal?: boolean;
  sel?: string;
  t: string;
  p: string;
  /** Evento que hace avanzar el paso; sin `wait`, avanza con "Siguiente". */
  wait?: string;
  hint?: string;
  btn?: string;
};

const PASOS: Paso[] = [
  { modal: true, t: "Bienvenido a CupoLog", p: "Te dice a qué lotes darle los cupos de cada día, mirando el barro de los caminos, la lluvia que viene y la mercadería. Te lo mostramos en un minuto.", btn: "Empezar" },
  { sel: "#selDest", t: "Lugar de entrega", p: "Elegí a qué puerto va la mercadería.", wait: "destino", hint: "→ Elegí Terminal Puerto Gral. San Martín" },
  { sel: "#selComp", t: "Comprador", p: "Solo aparecen los que tienen solicitudes en ese puerto.", wait: "comprador", hint: "→ Elegí Agroexport Rosario" },
  { sel: "#selProd", t: "Producto", p: "El punto de color dice si la solicitud llega a tiempo: verde, amarillo o rojo.", wait: "producto", hint: "→ Elegí Soja" },
  { sel: "#verPlan", t: "Pedí el reparto", p: "CupoLog analiza los próximos 7 días.", wait: "plan", hint: "→ Hacé clic acá" },
  { sel: "#barraSel", t: "Cambiá de solicitud sin volver", p: "Desde acá podés pasar a otro puerto, comprador o producto, y el reparto se actualiza." },
  { sel: "#estado", t: "¿Llegás al vencimiento?", p: "Verde si se cubre en días firmes, amarillo si depende de días tentativos y rojo si no llega a tiempo." },
  { sel: "#sugerencia", t: "La sugerencia del día", p: "CupoLog te explica en una línea qué orden te sugiere y por qué." },
  { sel: "#cupobox", t: "Hasta dónde alcanzan los cupos", p: "El recuadro marca los lotes que reciben cupo ese día. Cada barrita es un cupo (un camión de 30 t): si alguno queda libre, el recuadro se pone rojo." },
  { sel: '[data-dia="3"]', t: "Cambiá de día", p: "El martes llega la tormenta: los caminos de tierra se llenan de barro. Mirá cómo cambia el orden.", wait: "dia", hint: "→ Tocá el martes" },
  { sel: "#rlist", t: "El orden cambió", p: "Los lotes con barro en el camino bajan al final y no cargan. Cada uno dice cuándo vuelve a salir, y las flechas muestran quién sube y quién baja." },
  { sel: '[data-dia="2"]', t: "Volvé al lunes", p: "Antes de la tormenta, los caminos todavía se pueden usar.", wait: "dia", hint: "→ Tocá el lunes" },
  { sel: "#mapPanel", t: "La ruta de cada lote", p: "El pin verde es el campo donde carga y el rojo, el puerto. Cada tramo del camino está en verde, amarillo o rojo según el barro de ese día." },
  { sel: '#rlist [data-grupo="cupo"][data-sel="0"]', t: "Elegí otro lote", p: "Tocá cualquier lote para ver su recorrido.", wait: "lote", hint: "→ Tocá este lote" },
  { sel: '#rlist [data-grupo="cupo"] button[data-d="-1"]:not(:disabled)', t: "Ajustá si hace falta", p: "Quitale un cupo: queda libre para dárselo a otro lote, y los días siguientes se recalculan.", wait: "editar", hint: "→ Tocá −" },
  { sel: "#reset", t: "Volver a la sugerencia", p: "Descartá tus cambios.", wait: "volver", hint: "→ Hacé clic acá" },
  { sel: "#vistaSeg", t: "Vista semanal", p: "Si preferís ver los 7 días juntos, cambiá a Semana. Los días rayados son tentativos." },
  { sel: "#confirmar", t: "Confirmá", p: "Cada productor recibe su cronograma de carga.", wait: "confirmar", hint: "→ Hacé clic en Confirmar" },
  { modal: true, t: "Listo", p: "Probá con el sorgo de Cerealera del Sur en Puerto Gral. San Martín: con los lotes que hay no llega a tiempo, y CupoLog te lo dice.", btn: "Terminar" },
];

const TOTAL = PASOS.filter((x) => !x.modal).length;

type Lugar = { spot: CSSProperties | null; tip: CSSProperties };

export function Recorrido({ ref, listo, onEmpezar }: { ref: Ref<ControlRecorrido>; listo: boolean; onEmpezar: () => Promise<void> }) {
  const [i, setI] = useState(-1);
  const [lugar, setLugar] = useState<Lugar>({ spot: null, tip: { left: 16, top: 16 } });
  const [sacudir, setSacudir] = useState(0);
  const tip = useRef<HTMLDivElement>(null);
  const elevado = useRef<HTMLElement | null>(null);
  const actual = useRef(-1);
  actual.current = i;

  const contenedor = () => document.getElementById(ID_CONTENEDOR);

  const bajar = () => {
    elevado.current?.classList.remove(estilos["c-on"], estilos["c-rel"]);
    elevado.current = null;
  };

  const terminar = useCallback(() => {
    bajar();
    setI(-1);
    contenedor()?.classList.remove(estilos.touring);
    try {
      localStorage.setItem(CLAVE, "1");
    } catch {
      // Sin localStorage: se vuelve a mostrar la próxima vez.
    }
  }, []);

  const siguiente = useCallback(() => {
    setI((n) => {
      const k = n + 1;
      if (k >= PASOS.length) {
        queueMicrotask(terminar);
        return -1;
      }
      return k;
    });
  }, [terminar]);

  const empezar = useCallback(async () => {
    await onEmpezar();
    contenedor()?.classList.add(estilos.touring);
    setI(0);
  }, [onEmpezar]);

  useImperativeHandle(ref, () => ({
    empezar: () => void empezar(),
    emitir: (evento: string) => {
      const paso = PASOS[actual.current];
      if (paso?.wait === evento) setTimeout(siguiente, evento === "dia" ? 520 : 80);
    },
  }), [empezar, siguiente]);

  // La primera vez se abre solo.
  useEffect(() => {
    if (!listo) return;
    let visto = false;
    try {
      visto = localStorage.getItem(CLAVE) === "1";
    } catch {
      visto = true;
    }
    if (!visto) {
      const t = setTimeout(() => void empezar(), 400);
      return () => clearTimeout(t);
    }
  }, [listo]); // eslint-disable-line react-hooks/exhaustive-deps

  // Ubicar el foco y la tarjeta. Se repite mientras dura el recorrido, porque la
  // pantalla cambia (datos que llegan, scroll del contenedor, cambio de tamaño).
  const ubicar = useCallback(() => {
    const n = actual.current;
    if (n < 0) return;
    const paso = PASOS[n];
    const t = tip.current;
    const th = t?.offsetHeight ?? 160;
    const tw = t?.offsetWidth ?? 340;
    if (paso.modal) {
      bajar();
      setLugar({ spot: null, tip: { left: Math.max(16, (innerWidth - tw) / 2), top: Math.max(16, (innerHeight - th) / 2) } });
      return;
    }
    const el = document.querySelector<HTMLElement>(paso.sel!);
    if (!el) return;
    if (elevado.current !== el) {
      bajar();
      el.classList.add(estilos["c-on"]);
      if (getComputedStyle(el).position === "static") el.classList.add(estilos["c-rel"]);
      elevado.current = el;
    }
    const r = el.getBoundingClientRect();
    const pad = 6;
    let top: number;
    let left: number;
    if (innerHeight - r.bottom >= th + 24) { top = r.bottom + 16; left = r.left + r.width / 2 - tw / 2; }
    else if (r.top >= th + 24) { top = r.top - th - 16; left = r.left + r.width / 2 - tw / 2; }
    else if (innerWidth - r.right >= tw + 24) { left = r.right + 16; top = r.top; }
    else if (r.left >= tw + 24) { left = r.left - tw - 16; top = r.top; }
    else { top = innerHeight - th - 16; left = r.left + r.width / 2 - tw / 2; }
    setLugar({
      spot: { left: r.left - pad, top: r.top - pad, width: r.width + pad * 2, height: r.height + pad * 2 },
      tip: { top: Math.min(Math.max(16, top), innerHeight - th - 16), left: Math.min(Math.max(16, left), innerWidth - tw - 16) },
    });
  }, []);

  // Al cambiar de paso: si el elemento no está, se saltea; si está, se lo trae a la vista.
  useLayoutEffect(() => {
    if (i < 0) return;
    const paso = PASOS[i];
    if (!paso.modal) {
      const el = document.querySelector<HTMLElement>(paso.sel!);
      if (!el) {
        // Puede no haberse pintado todavía: se espera un poco antes de saltearlo.
        const t = setTimeout(() => {
          if (actual.current === i && !document.querySelector(paso.sel!)) siguiente();
        }, 900);
        return () => clearTimeout(t);
      }
      el.scrollIntoView({ block: "center", behavior: "instant" as ScrollBehavior });
    }
    ubicar();
    (tip.current?.querySelector<HTMLElement>("[data-siguiente]") ?? tip.current)?.focus();
  }, [i, ubicar, siguiente]);

  useEffect(() => {
    if (i < 0) return;
    const intervalo = setInterval(ubicar, 250);
    const c = contenedor();
    c?.addEventListener("scroll", ubicar, { passive: true });
    addEventListener("resize", ubicar);
    const tecla = (e: KeyboardEvent) => { if (e.key === "Escape") terminar(); };
    addEventListener("keydown", tecla);
    return () => {
      clearInterval(intervalo);
      c?.removeEventListener("scroll", ubicar);
      removeEventListener("resize", ubicar);
      removeEventListener("keydown", tecla);
    };
  }, [i, ubicar, terminar]);

  if (i < 0) return null;
  const paso = PASOS[i];
  const n = PASOS.slice(0, i + 1).filter((x) => !x.modal).length;

  return (
    <>
      <div className={`${estilos.cBlock} ${paso.modal ? estilos.dim : ""}`} onClick={() => setSacudir((k) => k + 1)} />
      {paso.modal || !lugar.spot ? null : <div className={`${estilos.cSpot} ${paso.wait ? estilos.wait : ""}`} style={lugar.spot} />}
      <div
        key={`${i}-${sacudir}`}
        ref={tip}
        className={`${estilos.cTip} ${paso.modal ? estilos.modal : ""} ${sacudir ? estilos.shake : ""}`}
        role="dialog"
        aria-live="polite"
        tabIndex={-1}
        style={lugar.tip}
      >
        {paso.modal ? (
          <>
            <h4>{paso.t}</h4>
            <p>{paso.p}</p>
            <div className={estilos.ctl}>
              {i === 0 ? <button type="button" className={estilos.linkbtn} onClick={terminar}>Saltar</button> : <span />}
              <button type="button" className={`${estilos.btn} ${estilos.primary}`} data-siguiente onClick={siguiente}>{paso.btn}</button>
            </div>
          </>
        ) : (
          <>
            <div className={estilos.cnt}>Paso {n} de {TOTAL}</div>
            <h4>{paso.t}</h4>
            <p>{paso.p}</p>
            {paso.wait ? <div className={estilos.do}>{paso.hint}</div> : null}
            <div className={estilos.ctl}>
              <button type="button" className={estilos.linkbtn} onClick={terminar}>Salir del recorrido</button>
              {paso.wait ? (
                <div className={estilos.dots}>{Array.from({ length: TOTAL }, (_, k) => <i key={k} className={k < n ? estilos.on : ""} />)}</div>
              ) : (
                <button type="button" className={`${estilos.btn} ${estilos.primary} ${estilos.sm}`} data-siguiente onClick={siguiente}>Siguiente</button>
              )}
            </div>
          </>
        )}
      </div>
    </>
  );
}
