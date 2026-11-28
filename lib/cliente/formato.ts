// Formatos es-AR para la interfaz.

const UN_DECIMAL = new Intl.NumberFormat("es-AR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const ENTERO = new Intl.NumberFormat("es-AR", { maximumFractionDigits: 0 });
const PESOS = new Intl.NumberFormat("es-AR", { style: "currency", currency: "ARS", maximumFractionDigits: 0, minimumFractionDigits: 0 });
const MENOS = "−"; // signo menos tipográfico

/** "5,8 km" */
export const fKm = (km: number) => `${UN_DECIMAL.format(km)} km`;

/** "45 min", "1 h" o "1 h 15 min" */
export function fMin(minutos: number): string {
  const total = Math.round(minutos);
  if (total < 60) return `${total} min`;
  const h = Math.floor(total / 60);
  const m = total % 60;
  return m === 0 ? `${h} h` : `${h} h ${m} min`;
}

/** Diferencia con signo: "+12 min", "−3 min", "0 min" */
export function fMas(minutos: number): string {
  const total = Math.round(minutos);
  if (total === 0) return "0 min";
  const texto = fMin(Math.abs(total));
  return total > 0 ? `+${texto}` : `${MENOS}${texto}`;
}

/** Pesos sin decimales: "$ 1.250.000" */
export const fArs = (pesos: number) => PESOS.format(Math.round(pesos));

/** mm enteros: "59 mm" */
export const fMm = (mm: number) => `${ENTERO.format(Math.round(mm))} mm`;

const FECHA = new Intl.DateTimeFormat("es-AR", {
  day: "2-digit",
  month: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
  timeZone: "America/Argentina/Buenos_Aires",
});

/** "dd/mm hh:mm" en hora de Argentina. */
export function fFechaHora(iso: string): string {
  const partes = Object.fromEntries(FECHA.formatToParts(new Date(iso)).map((p) => [p.type, p.value]));
  return `${partes.day}/${partes.month} ${partes.hour}:${partes.minute}`;
}
