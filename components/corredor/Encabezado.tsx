"use client";
// El encabezado de CupoLog (`header.top` del diseño): el logo, la fecha del modo
// y el botón claro/oscuro. Sin pestañas mientras Planificación esté postergada.
import { useEffect, useState } from "react";
import estilos from "@/app/corredor/corredor.module.css";
import { IcAyuda } from "./iconos";
import { elegirTema, temaActual, temaGuardado, type Tema } from "./tema";

const SOL = (
  <svg className={estilos.ico} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true">
    <circle cx="8" cy="8" r="3" />
    <path d="M8 1.5v1.5M8 13v1.5M1.5 8H3M13 8h1.5M3.4 3.4l1 1M11.6 11.6l1 1M3.4 12.6l1-1M11.6 4.4l1-1" />
  </svg>
);
const LUNA = (
  <svg className={estilos.ico} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" aria-hidden="true">
    <path d="M13.5 9.6A5.8 5.8 0 0 1 6.4 2.5a5.8 5.8 0 1 0 7.1 7.1z" />
  </svg>
);

export function Logo() {
  return (
    <div className={estilos.logo}>
      <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true">
        <rect width="28" height="28" rx="7" fill="var(--accent)" />
        <rect x="5" y="9" width="11" height="8" rx="1.5" fill="var(--on-accent)" />
        <path d="M16 11h4l3 3v3h-7z" fill="var(--on-accent)" opacity=".85" />
        <circle cx="9" cy="19.5" r="2" fill="var(--on-accent)" />
        <circle cx="19.5" cy="19.5" r="2" fill="var(--on-accent)" />
      </svg>
      <span className={estilos.nm}>CupoLog</span>
    </div>
  );
}

/** `etiqueta`: "Demo · 17/08/2025" o "En vivo · {hoy}". `onRecorrido`: el botón del recorrido guiado (solo en la demo). */
export function Encabezado({ etiqueta, onRecorrido }: { etiqueta: string; onRecorrido?: () => void }) {
  // El tema solo se conoce en el navegador: hasta montar, el botón va sin ícono.
  const [tema, setTema] = useState<Tema | null>(null);

  useEffect(() => {
    setTema(temaActual());
    const sistema = matchMedia("(prefers-color-scheme: dark)");
    const alCambiar = () => {
      if (!temaGuardado()) setTema(temaActual());
    };
    sistema.addEventListener("change", alCambiar);
    return () => sistema.removeEventListener("change", alCambiar);
  }, []);

  const oscuro = tema === "dark";
  const cambiar = () => {
    const nuevo: Tema = oscuro ? "light" : "dark";
    elegirTema(nuevo);
    setTema(nuevo);
  };

  return (
    <header className={estilos.top}>
      <div className={estilos.wrap}>
        <Logo />
        <div className={estilos.right}>
          <span className={`${estilos.small} ${estilos.num}`}>{etiqueta}</span>
          <button
            type="button"
            className={estilos.themebtn}
            onClick={cambiar}
            aria-label={oscuro ? "Cambiar a modo claro" : "Cambiar a modo oscuro"}
            title={oscuro ? "Modo claro" : "Modo oscuro"}
          >
            {tema === null ? null : oscuro ? SOL : LUNA}
          </button>
          {onRecorrido ? (
            <button type="button" className={`${estilos.btn} ${estilos.sm}`} id="verTour" title="Ver recorrido guiado" onClick={onRecorrido}>
              <IcAyuda /> Recorrido
            </button>
          ) : null}
        </div>
      </div>
    </header>
  );
}
