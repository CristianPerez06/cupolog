// Formato de la app del corredor (CupoLog): días, cupos, tn, km y minutos, en es-AR.
import { fMin } from "./formato";

const utc = (f: string) => new Date(`${f}T12:00:00Z`);
const SEMANA_CORTA = ["dom", "lun", "mar", "mié", "jue", "vie", "sáb"];
const SEMANA = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];

/** "lun". */
export const fDiaCorto = (fecha: string) => SEMANA_CORTA[utc(fecha).getUTCDay()];
/** "18/8". */
export const fDiaNum = (fecha: string) => `${utc(fecha).getUTCDate()}/${utc(fecha).getUTCMonth() + 1}`;
/** "lunes". */
export const fDiaSemana = (fecha: string) => SEMANA[utc(fecha).getUTCDay()];
/** "18/08". */
export const fDdMm = (fecha: string) => `${fecha.slice(8, 10)}/${fecha.slice(5, 7)}`;

const ENTERO = new Intl.NumberFormat("es-AR", { maximumFractionDigits: 0 });
const UN_DECIMAL = new Intl.NumberFormat("es-AR", { maximumFractionDigits: 1 });

export const fTn = (t: number) => `${ENTERO.format(t)} tn`;
export const fKm = (km: number) => `${ENTERO.format(km)} km`;
export const fPct = (p: number) => `${ENTERO.format(Math.round(p * 100))} %`;
export const fDec = (n: number) => UN_DECIMAL.format(n);
/** "1 h 05" como en el diseño, o "45 min". */
export const fTiempo = (minutos: number) => fMin(minutos);

export const plural = (n: number, uno: string, varios: string) => (n === 1 ? uno : varios);
export const fCupos = (n: number) => `${n} ${plural(n, "cupo", "cupos")}`;

/** El nombre sin "(ejemplo)", para títulos y pines. */
export const corto = (n: string) => n.replace(/\s*\(ejemplo\)$/, "");
