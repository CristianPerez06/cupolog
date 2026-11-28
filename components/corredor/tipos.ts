// La respuesta de POST /api/corredor/sugerencias, como la usa la pantalla.
import type { SalidaLote } from "@/lib/salida-por-dia";
import type { Confiabilidad, ResultadoSolicitud } from "@/lib/sugerencias";
import type { Lote } from "@/lib/tipos-corredor";

export type LoteInfo = Lote & {
  /** Cupos libres después de lo confirmado. */
  libres: number;
  celda: string | null;
  salida: Record<string, SalidaLote | null>;
  confiabilidad: Confiabilidad;
  merma: number;
};

export type RespuestaSugerencias = {
  fecha: string;
  dias: { dia: number; fecha: string; firme: boolean }[];
  umbral: number;
  tnCamion: number;
  fuente: string;
  provisorio: boolean;
  destinos: { id: string; nombre: string }[];
  clima: Record<string, number[]>;
  solicitudes: ResultadoSolicitud[];
  lotes: LoteInfo[];
};
