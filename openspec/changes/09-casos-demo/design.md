## Context

Ver proposal.md. Hasta acá el campo inicial está fijo en `App.tsx` (cambio 06).

## Goals / Non-Goals

**Goals:** dos casos que muestren los dos veredictos importantes, y una demo que ande sin FOSSGIS.

**Non-Goals:** guardar casos desde la interfaz o mover los datos a Supabase.

## Decisions

### Casos
```ts
export const DEMOS = {
  realista: { campo: { nombre: 'Campo La Esperanza (ejemplo)', lat: -32.87129, lon: -61.06793 }, acopioId: 'puerto-sl' },
  optimista: { campo: { nombre: 'Campo Los Aromos (ejemplo)', lat: -32.90552, lon: -60.81286 }, acopioId: 'puerto-sl' },
} as const
export type DemoId = keyof typeof DEMOS
export function esDemo(x: unknown): x is DemoId { return typeof x === 'string' && Object.hasOwn(DEMOS, x) }
```
- **Realista:** sale por tierra al oeste de San Jerónimo Sud. En la tormenta, la normal tiene 5,8 km de barro y la de menos barro 2,8 km.
- **Optimista:** está sobre una calle asfaltada entre Roldán y Funes, y la ruta de siempre toma un atajo de tierra. En la tormenta pasa de 56 min con 5,2 km de barro a 61 min sin barro.

Las cifras son las del 27/11/2026 y pueden moverse un poco si OSM cambió: verificarlas después de aplicar. El caso optimista se encontró barriendo puntos sobre calles de asfalto con un spike. Si deja de dar una alternativa limpia, buscar otro de la misma forma.

### Página
`app/page.tsx`: `export default async function Page({ searchParams })` → `const { demo } = await searchParams` → `<App demo={esDemo(demo) ? demo : 'realista'} />`. El parámetro se lee en el servidor y no hay que leer `window.location`.

### Congelar
Con `TRANSITAR_GRABAR=1`, `scripts/congelar.ts` recorre cada escenario:
- calcula `estadosDe(e, [])`;
- calcula `rutear` desde cada caso de demo a cada uno de los 8 acopios;
- calcula `calcularFlete`;
- llama a `guardarRespaldo()`.

Tarda varios minutos (1 pedido/s). Imprime un resumen por caso y las estadísticas. Hay que volver a grabarlo cada vez que cambia la red o el algoritmo de ruteo.

## Risks / Trade-offs

- [Respaldo viejo] → las respuestas de Valhalla no coinciden con los cuerpos nuevos y se pide en vivo. No rompe nada, pero se pierde la protección de la demo: volver a grabar.
