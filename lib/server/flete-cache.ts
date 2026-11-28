// El flete del día, una vez por escenario y conjunto de pins. Calcularlo pide
// unos 25 pedidos a Valhalla la primera vez; el recorrido de una carga usa los
// mismos cortes. Se guarda la promesa, así los pedidos simultáneos comparten
// el cálculo; un resultado con error se descarta para reintentarlo.
import { CARGAS, VIAJE } from "@/data/demo";
import type { EscenarioId, Pin } from "@/lib/tipos";
import { caminos, estadosDe } from "./datos";
import { calcularFlete, type ResultadoFlete } from "./flete";

const MAX_CLAVES = 30;
const guardados = new Map<string, Promise<ResultadoFlete>>();

export function claveFlete(escenario: EscenarioId, pins: Pin[]): string {
  return `${escenario}|${pins.map((p) => `${p.id}:${p.tipo}`).sort().join(",")}`;
}

export function fleteDelDia(escenario: EscenarioId, pins: Pin[]): Promise<ResultadoFlete> {
  const clave = claveFlete(escenario, pins);
  let promesa = guardados.get(clave);
  if (promesa) {
    // Al usarla, pasa al final: la más vieja es la primera en salir.
    guardados.delete(clave);
    guardados.set(clave, promesa);
    return promesa;
  }
  // Sin la señal de un pedido: el cálculo es compartido y no debe cortarse si se va uno.
  promesa = Promise.all([caminos(), estadosDe(escenario, pins)])
    .then(([tramos, estados]) => calcularFlete(VIAJE, CARGAS, tramos, estados, pins))
    .catch((error): ResultadoFlete => ({ tipo: "error", detalle: (error as Error).message }));
  promesa.then((r) => {
    if (r.tipo === "error") guardados.delete(clave);
  });
  guardados.set(clave, promesa);
  if (guardados.size > MAX_CLAVES) guardados.delete(guardados.keys().next().value!);
  return promesa;
}
