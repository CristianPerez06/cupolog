"use client";

// Aviso de viento cruzado de una ruta o del recorrido de una carga.
import type { AlertaViento, ArchivoViento } from "@/lib/tipos";
import { puntoCardinal } from "@/lib/viento";

const KMH = new Intl.NumberFormat("es-AR", { maximumFractionDigits: 0 });

/** "15 h", o "mañana a las 3 h" si la hora es del día siguiente (el pronóstico de hoy trae 48 h). */
export function horaDe(viento: ArchivoViento, indice: number, conArticulo = true): string {
  const hora = viento.horas[indice];
  if (!hora) return "";
  const h = Number(hora.slice(11, 13));
  const otroDia = hora.slice(0, 10) !== viento.horas[0]?.slice(0, 10);
  if (otroDia) return `mañana a las ${h} h`;
  return conArticulo ? `a las ${h} h` : `${h} h`;
}

const PIERNAS = ["la ida al origen", "el viaje cargado", "la vuelta"];

export function AvisoViento({
  alerta,
  viento,
  flete = false,
}: {
  alerta: AlertaViento;
  viento: ArchivoViento | null;
  /** En el flete se nombra la pierna y si va vacío. */
  flete?: boolean;
}) {
  if (!alerta.hayDatos || !viento) return <p className="aviso-viento sin-datos">Sin datos de viento.</p>;
  if (alerta.nivel === "ninguno") return null;

  const kmh = KMH.format(alerta.cruzadoMaxKmh);
  const cuando = horaDe(viento, alerta.hora);
  const desde = puntoCardinal(alerta.direccion);
  const hastaCuando = alerta.ventana != null ? horaDe(viento, alerta.ventana, false) : null;
  const ventana =
    hastaCuando == null
      ? "No hay una hora con menos viento en los datos disponibles."
      : hastaCuando.startsWith("mañana")
        ? `Con menos viento desde ${hastaCuando}.`
        : `Con menos viento desde las ${hastaCuando}.`;

  const texto = flete
    ? `Viento cruzado de ${kmh} km/h ${cuando} en ${PIERNAS[alerta.pierna] ?? "el recorrido"}${alerta.vacio ? ", con el camión vacío" : ""}, del ${desde}.`
    : `Ráfagas de ${kmh} km/h de costado ${cuando}, del ${desde}.`;

  return (
    <p className={`aviso-viento ${alerta.nivel}`} role="note">
      <strong>{alerta.nivel === "peligro" ? "Peligro de vuelco por viento" : "Aviso de viento"}:</strong> {texto} {ventana}
    </p>
  );
}
