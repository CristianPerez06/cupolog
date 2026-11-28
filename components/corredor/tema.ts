// Modo claro/oscuro de CupoLog. Sin elección, sigue a `prefers-color-scheme`; la
// elección se guarda en localStorage y se pone en `data-theme` del contenedor.
export type Tema = "light" | "dark";

export const CLAVE_TEMA = "cupolog-tema";
export const ID_CONTENEDOR = "cupolog";

/** El tema elegido por el usuario, o null si sigue al sistema. */
export function temaGuardado(): Tema | null {
  try {
    const t = localStorage.getItem(CLAVE_TEMA);
    return t === "light" || t === "dark" ? t : null;
  } catch {
    return null;
  }
}

/** El tema que se ve: el elegido o el del sistema. */
export function temaActual(): Tema {
  return temaGuardado() ?? (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
}

/** Elige un tema, lo guarda y lo aplica al contenedor. */
export function elegirTema(tema: Tema) {
  try {
    localStorage.setItem(CLAVE_TEMA, tema);
  } catch {
    // Sin localStorage (modo privado): vale solo para esta visita.
  }
  document.getElementById(ID_CONTENEDOR)?.setAttribute("data-theme", tema);
}

/**
 * Script en línea que pone `data-theme` antes de pintar, para no ver un
 * parpadeo del tema del sistema cuando el usuario eligió el otro.
 */
export const SCRIPT_TEMA = `try{var t=localStorage.getItem(${JSON.stringify(CLAVE_TEMA)});if(t==="light"||t==="dark")document.getElementById(${JSON.stringify(ID_CONTENEDOR)}).setAttribute("data-theme",t)}catch(e){}`;
