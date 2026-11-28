// Los íconos de CupoLog.html como componentes: los de la interfaz (16×16, con
// el trazo en currentColor) y los de cada grano (24×24, con su color).
import type { ReactNode } from "react";
import estilos from "@/app/corredor/corredor.module.css";
import type { Grano } from "@/lib/tipos-corredor";

function Trazo({ children }: { children: ReactNode }) {
  return (
    <svg className={estilos.ico} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {children}
    </svg>
  );
}

export const IcStock = () => <Trazo><path d="M3 6.5 8 3l5 3.5V13H3z" /><path d="M6 13V9h4v4" /></Trazo>;
export const IcKm = () => <Trazo><circle cx="4" cy="12" r="1.6" /><circle cx="12" cy="4" r="1.6" /><path d="M5.5 11.2C9 10 6 6 10.5 4.8" /></Trazo>;
export const IcOk = () => <Trazo><circle cx="8" cy="8" r="6" /><path d="m5.5 8.2 1.8 1.8 3.4-3.6" /></Trazo>;
export const IcAviso = () => <Trazo><path d="M8 2.5 14 13H2z" /><path d="M8 6.5v3" /><circle cx="8" cy="11.2" r=".5" fill="currentColor" /></Trazo>;
export const IcTiempo = () => <Trazo><circle cx="8" cy="8" r="6" /><path d="M8 4.8V8l2.2 1.4" /></Trazo>;
export const IcRotar = () => <Trazo><path d="M13 8a5 5 0 1 1-1.5-3.6" /><path d="M13 2.5v2.5h-2.5" /></Trazo>;
export const IcMano = () => <Trazo><path d="M3 11.5 10.5 4l2 2L5 13.5H3z" /></Trazo>;
export const IcDia = () => <Trazo><rect x="2.5" y="3.5" width="11" height="10" rx="1.5" /><path d="M2.5 6.5h11M5.5 2v3M10.5 2v3" /></Trazo>;
export const IcSemana = () => <Trazo><rect x="2" y="3" width="12" height="10" rx="1.5" /><path d="M2 7h12M6 7v6M10 7v6" /></Trazo>;
export const IcHumedad = () => <Trazo><path d="M8 2.5c2.2 3 3.8 5 3.8 7a3.8 3.8 0 0 1-7.6 0c0-2 1.6-4 3.8-7z" /></Trazo>;
export const IcIdea = () => (
  <svg className={estilos.ico} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M8 1.5v1.2M3.4 3.4l.9.9M12.6 3.4l-.9.9M1.5 8h1.2M13.3 8h1.2" />
    <path d="M5.6 11.2a3.6 3.6 0 1 1 4.8 0c-.5.4-.8 1-.8 1.6V13H6.4v-.2c0-.6-.3-1.2-.8-1.6z" />
    <path d="M6.6 15h2.8" />
  </svg>
);
export const IcAyuda = () => (
  <svg className={estilos.ico} viewBox="0 0 16 16" aria-hidden="true">
    <circle cx="8" cy="8" r="6.5" fill="none" stroke="currentColor" strokeWidth="1.4" />
    <path d="M6.2 6.2a1.9 1.9 0 1 1 2.6 1.8c-.5.2-.8.6-.8 1.1v.4" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
    <circle cx="8" cy="11.6" r=".9" fill="currentColor" />
  </svg>
);

/** Clima del día: despejado (F), nublado (M) o lluvia (R), como en el diseño. */
export type Clima = "F" | "M" | "R";
export const climaDe = (mm: number): Clima => (mm < 1 ? "F" : mm < 10 ? "M" : "R");
export const TEXTO_CLIMA: Record<Clima, string> = { F: "despejado", M: "nublado, lluvias aisladas", R: "con lluvia" };

export function IcClima({ clima, tam }: { clima: Clima; tam?: number }) {
  const props = tam ? { width: tam, height: tam } : { className: estilos.ico };
  if (clima === "F") {
    return (
      <svg {...props} viewBox="0 0 16 16" aria-label="Despejado" role="img" style={{ color: "var(--sun)" }}>
        <circle cx="8" cy="8" r="3.2" fill="currentColor" />
        <g stroke="currentColor" strokeWidth="1.4" strokeLinecap="round">
          <path d="M8 1v1.8M8 13.2V15M1 8h1.8M13.2 8H15M3 3l1.2 1.2M11.8 11.8 13 13M3 13l1.2-1.2M11.8 4.2 13 3" />
        </g>
      </svg>
    );
  }
  if (clima === "M") {
    return (
      <svg {...props} viewBox="0 0 16 16" aria-label="Nublado, lluvias aisladas" role="img" style={{ color: "var(--muted)" }}>
        <path d="M4.5 12h7.2a2.8 2.8 0 0 0 .3-5.6A3.8 3.8 0 0 0 4.3 7 2.5 2.5 0 0 0 4.5 12z" fill="currentColor" />
      </svg>
    );
  }
  return (
    <svg {...props} viewBox="0 0 16 16" aria-label="Lluvia" role="img" style={{ color: "var(--rain)" }}>
      <path d="M4.5 9h7a2.6 2.6 0 0 0 .3-5.2A3.6 3.6 0 0 0 4.3 4.5 2.3 2.3 0 0 0 4.5 9z" fill="currentColor" />
      <g stroke="currentColor" strokeWidth="1.4" strokeLinecap="round">
        <path d="M5 11.2l-.8 2M8 11.2l-.8 2M11 11.2l-.8 2" />
      </g>
    </svg>
  );
}

export const COLOR_GRANO: Record<Grano, string> = {
  soja: "var(--c-soja)", maiz: "var(--c-maiz)", trigo: "var(--c-trigo)", sorgo: "var(--c-sorgo)",
};
export const NOMBRE_GRANO: Record<Grano, string> = { soja: "Soja", maiz: "Maíz", trigo: "Trigo", sorgo: "Sorgo" };

const DIBUJO: Record<Grano, ReactNode> = {
  soja: (
    <>
      <path d="M5.5 19.5c-1.6-1.6-1.2-4.4 1-6.6l6.4-6.4c2.2-2.2 5-2.6 6.6-1s1.2 4.4-1 6.6l-6.4 6.4c-2.2 2.2-5 2.6-6.6 1z" fill="currentColor" opacity=".25" />
      <path d="M5.5 19.5c-1.6-1.6-1.2-4.4 1-6.6l6.4-6.4c2.2-2.2 5-2.6 6.6-1s1.2 4.4-1 6.6l-6.4 6.4c-2.2 2.2-5 2.6-6.6 1z" fill="none" stroke="currentColor" strokeWidth="1.5" />
      <circle cx="8.6" cy="15.4" r="2" fill="currentColor" /><circle cx="12" cy="12" r="2" fill="currentColor" /><circle cx="15.4" cy="8.6" r="2" fill="currentColor" />
    </>
  ),
  trigo: (
    <>
      <path d="M12 22V6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      <g fill="currentColor">
        <ellipse cx="12" cy="4.2" rx="1.5" ry="2.4" />
        <ellipse cx="9.4" cy="8" rx="1.5" ry="2.6" transform="rotate(-30 9.4 8)" /><ellipse cx="14.6" cy="8" rx="1.5" ry="2.6" transform="rotate(30 14.6 8)" />
        <ellipse cx="9.4" cy="12" rx="1.5" ry="2.6" transform="rotate(-30 9.4 12)" /><ellipse cx="14.6" cy="12" rx="1.5" ry="2.6" transform="rotate(30 14.6 12)" />
        <ellipse cx="9.4" cy="16" rx="1.5" ry="2.6" transform="rotate(-30 9.4 16)" /><ellipse cx="14.6" cy="16" rx="1.5" ry="2.6" transform="rotate(30 14.6 16)" />
      </g>
    </>
  ),
  maiz: (
    <>
      <path d="M12 2.5c2.6 0 4 3.2 4 8.5s-1.4 8-4 8-4-2.7-4-8 1.4-8.5 4-8.5z" fill="currentColor" />
      <path d="M9 7.5h6M8.4 11h7.2M8.7 14.5h6.6M12 3v15.5" stroke="var(--surface)" strokeWidth="1" opacity=".7" />
      <path d="M12 21.5c-3-1-5.5-4-6-9 2 1.6 3.5 4 4 6.8M12 21.5c3-1 5.5-4 6-9-2 1.6-3.5 4-4 6.8" fill="none" stroke="var(--c-soja)" strokeWidth="1.5" strokeLinecap="round" />
    </>
  ),
  sorgo: (
    <>
      <path d="M12 22V10M12 15c-2-1-3.5-1-5 0M12 18c2-1 3.5-1 5 0" stroke="var(--c-soja)" strokeWidth="1.5" strokeLinecap="round" fill="none" />
      <g fill="currentColor">
        <circle cx="12" cy="3.5" r="1.7" /><circle cx="9.8" cy="5.8" r="1.7" /><circle cx="14.2" cy="5.8" r="1.7" /><circle cx="12" cy="7" r="1.7" />
        <circle cx="8.6" cy="8.6" r="1.6" /><circle cx="15.4" cy="8.6" r="1.6" /><circle cx="11" cy="10" r="1.6" /><circle cx="13.4" cy="10" r="1.6" />
      </g>
    </>
  ),
};

export function IcGrano({ grano }: { grano: Grano }) {
  return (
    <svg className={estilos.pi} viewBox="0 0 24 24" aria-hidden="true" style={{ color: COLOR_GRANO[grano] }}>
      {DIBUJO[grano]}
    </svg>
  );
}
