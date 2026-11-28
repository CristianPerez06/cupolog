## Context

Ver proposal.md. La grilla de `scripts/grilla.mjs` (cambio 01) es la fuente; `lib/grilla.ts` la replica para TypeScript.

## Goals / Non-Goals

**Goals:** lluvia confiable para la demo aunque Open-Meteo falle.

**Non-Goals:** más escenarios, elegir fechas arbitrarias.

## Decisions

### Tipos (`lib/tipos.ts`)
- `Lluvias = [anteayer, ayer, hoy]` en mm.
- `ArchivoLluvia = { fecha, celdas: Record<string, Lluvias> }`.
- `EscenarioId = 'hoy' | '2025-08-20' | '2025-05-19'`.
- `Escenario = { id, nombre, fecha, descripcion }`.

Acá van también los tipos de caminos que usan los cambios siguientes:
- `Clase`
- `Estado`
- `PropsTramo`
- `Tramo = { props, coords, bbox [o, s, e, n] }`

### Escenarios (`data/demo.ts`)
```ts
export const ESCENARIOS: Escenario[] = [
  { id: 'hoy', nombre: 'Hoy', fecha: 'en vivo', descripcion: 'Lluvia de los últimos 3 días, Open-Meteo' },
  { id: '2025-08-20', nombre: 'Tormenta de agosto', fecha: '20/08/2025', descripcion: '86 mm el 19/08: toda la tierra en rojo' },
  { id: '2025-05-19', nombre: 'Lluvia de mayo', fecha: '19/05/2025', descripcion: 'Al día siguiente de 60 mm: mezcla de amarillo y rojo' },
]
```
**Lección:** "Lluvia de mayo" era el 18/05, pero ese día toda la tierra daba rojo (índice de 34 a 78 mm). El 19/05 va de 12 a 38 mm y mezcla amarillo y rojo, que es lo que el escenario quiere mostrar. Las fechas por defecto del script son `2025-08-20` y `2025-05-19`.

### Pedidos a Open-Meteo
Las 25 celdas van en un solo pedido, con `latitude` y `longitude` como listas separadas por coma. La respuesta es un array en el mismo orden. Parámetros: `daily=precipitation_sum` y `timezone=America/Argentina/Buenos_Aires`.
- **Hoy:** `api.open-meteo.com/v1/forecast` con `past_days=2&forecast_days=1`, timeout de 6 s y User-Agent.
- **Histórico:** `archive-api.open-meteo.com/v1/archive` con `start_date` igual a la fecha menos 2 días y `end_date` igual a la fecha.

### Servidor (`lib/server/datos.ts`)
- `lluviaDeHoy()` guarda el resultado en memoria una hora. Si Open-Meteo falla, devuelve el último resultado o `{ fecha, celdas: {} }`, que el modelo trata como seco.
- `lluvia(escenario)` lee el archivo histórico una vez y lo guarda en memoria.
- `esEscenario(x)` valida el id.
- El cambio 03 agrega `caminos()` y `estadosDe()`.

### Vercel
`next.config.ts`: `outputFileTracingIncludes: { '/api/**': ['./public/caminos.geojson', './public/lluvia/**'] }`. Los cambios siguientes suman `./public/viento/**` y `./data/valhalla-congelado.json`.

## Risks / Trade-offs

- [Open-Meteo caído] → "Hoy" se muestra seco, y la interfaz lo dice.
