## Context

Ver proposal.md y `docs/plan-corredor.md` (secciones 4.1, 4.2 y 4.6). Lo que ya hay:

- `lib/grilla.ts`: 25 celdas `r<fila>c<columna>` (`celdasGrilla()`, `celdaDe()`).
- `lib/transitabilidad.ts`: `indiceLluvia([anteayer, ayer, hoy])` y `estadoTramo(clase, lluvias, pin)`.
- `lib/caminos.ts`: `estados(tramos, archivo: ArchivoLluvia, pins)` calcula el estado de cada tramo desde un `ArchivoLluvia` (`{ fecha, celdas: Record<id, Lluvias> }`).
- `lib/server/datos.ts`: `lluviaDeHoy()` pide a Open-Meteo `past_days=2, forecast_days=1` y lo guarda una hora, compartiendo el pedido en curso. Si falla, devuelve lo último que obtuvo o un archivo seco.
- `scripts/lluvia.mjs`: baja el archivo histórico de Open-Meteo y escribe `public/lluvia/<fecha>.json`.

## Goals / Non-Goals

**Goals:** la serie de 9 días por celda en N escenarios, en vivo y congelada, con la misma grilla y el mismo modelo que la app del productor, y ajustes simples para el simulador.

**Non-Goals:** cambiar el modelo de transitabilidad, calibrar el secado, pronóstico por hora o modelar cuánto llueve durante el viaje (eso es un aviso, en el cambio 15).

## Decisions

### Días
- `dias` tiene 9 fechas AAAA-MM-DD: `[anteayer, ayer, d1, …, d7]`. **El día 1 es hoy.**
- La ventana del día `d` (1 a 7) es `[serie[d-1], serie[d], serie[d+1]]`: anteayer, ayer y el día mismo, como hoy usa `Lluvias`. Así, el día 1 da exactamente lo que la app del productor muestra hoy.

### Tipos (en `lib/tipos.ts`)
```ts
export type ModoCorredor = "demo" | "vivo";

export type ArchivoPronostico = {
  /** El día 1 (hoy), AAAA-MM-DD. */
  fecha: string;
  /** 9 fechas: anteayer, ayer y los días 1 a 7. */
  dias: string[];
  fuente: "ensamble" | "sin-ensamble" | "congelado";
  /** Cantidad de escenarios: todas las series de una celda tienen este largo. */
  escenarios: number;
  /** mm por celda: [escenario][índice en dias], con un decimal. Los 2 días pasados son iguales en todos los escenarios. */
  celdas: Record<string, number[][]>;
};

/** Ajuste del simulador: suma `mm` (puede ser negativo) al día `dia`, en una celda o en todas. */
export type AjusteLluvia = { dia: number; mm: number; celda?: string };
```

### `lib/pronostico.ts` (puro)
- `lluviasDelDia(serie: number[], dia: number): Lluvias`.
- `archivoLluviaDelDia(p, dia, escenario): ArchivoLluvia`, con `fecha = p.dias[dia + 1]`. Con esto se llama a `estados()` sin tocarlo.
- `medianaDelDia(p, celda, dia): number`: la lluvia típica del día, para los textos ("el miércoles llueve 18 mm") y para pintar el mapa.
- `archivoLluviaMediano(p, dia): ArchivoLluvia`: la ventana armada con las medianas, para el mapa de apoyo.
- `aplicarAjustes(p, ajustes): ArchivoPronostico`: devuelve una copia. Suma `mm` en todos los escenarios del día (y de la celda, si viene) y deja todo en ≥ 0. Con `ajustes` vacío devuelve el mismo objeto, para que las cachés por identidad sigan sirviendo.
- `firmaPronostico(p)`: `fecha|fuente|escenarios` más un hash corto de los números, como clave de caché del cambio 12.

### Modo vivo: ensamble de Open-Meteo
`GET https://ensemble-api.open-meteo.com/v1/ensemble` con las 25 coordenadas, `models=gfs025`, `hourly=precipitation`, `forecast_days=7` y `timezone=America/Argentina/Buenos_Aires`. Devuelve `precipitation` (el control) y `precipitation_member01` … `_member30`: son 31 escenarios. Las horas se suman por fecha local (`time.slice(0, 10)`), y del resultado se toman las 7 fechas desde hoy.

- **Por qué GFS:** tiene unos 30 miembros, como pide el plan, y 0,25° alcanza para una grilla de 0,1°. Alternativas: ICON (40 miembros, pero solo llega a 7,5 días) y ECMWF IFS (51 miembros, más pesado).
- **Días pasados:** salen de `lluviaDeHoy()` (anteayer y ayer), que ya está en caché y es lo mismo que ve el productor. Se copian en todos los escenarios.
- **Caché:** una hora en memoria, compartiendo el pedido en curso, con el mismo patrón que `lluviaDeHoy()`.
- **Si el ensamble falla:** se usa el pronóstico determinístico (`api.open-meteo.com/v1/forecast`, `daily=precipitation_sum`, `past_days=2`, `forecast_days=7`) como **un solo escenario**, con `fuente: "sin-ensamble"`. Las probabilidades quedan en 0 o 1, y la interfaz lo tiene que aclarar. Si eso también falla, se devuelve la última respuesta buena o, si no hay, un pronóstico seco de 1 escenario con aviso en el log.
- Los nombres exactos de los campos (`precipitation_memberNN`) se verifican con `spike/pronostico.ts` antes de escribir el parser.

### Modo demo: escenario congelado
`scripts/pronostico.mjs <fecha>`, con la misma estructura que `scripts/lluvia.mjs`:
1. Baja del archivo histórico (`archive-api.open-meteo.com/v1/archive`, `daily=precipitation_sum`) la lluvia real desde `fecha − 2` hasta `fecha + 6`, para las 25 celdas.
2. El escenario 0 es la lluvia real, sin tocar. Así el "control" coincide con lo que pasó.
3. Los escenarios 1 a 29 (**N = 30**) se generan con un PRNG con semilla (mulberry32, sembrado con un hash de la fecha), para que el archivo salga igual cada vez:
   - **Intensidad:** se multiplica por `exp(σ·z − σ²/2)`, con `σ = 0,2 + 0,1·(d − 1)` (0,2 el día 1 y 0,8 el día 7). `z ~ N(0,1)` es común a todas las celdas en ese (escenario, día), porque la lluvia está correlacionada en el espacio, y se le suma un ruido por celda de `exp(0,2·z_c)`.
   - **Corrimiento:** con probabilidad `0,05·(d − 1)`, la lluvia del día pasa al día anterior o al siguiente (mitad y mitad), dentro de los días 1 a 7.
   - **Chaparrón sorpresa:** con probabilidad `0,03·d`, se suman entre 5 y 20 mm en una fila de celdas elegida al azar.
   - Lo que queda por debajo de 0,1 mm vale 0.
4. Escribe `public/pronostico/<fecha>.json` con `fuente: "congelado"` e imprime, por día, la mediana y el rango de `r2c2`.

**Fecha base propuesta: 2025-08-17.** El 18/08 llovieron unos 20 mm y el 19/08 la tormenta de 86 mm, que caen en los días 2 y 3: hay días firmes antes de la tormenta, un corte en el medio y un secado distinto según el camino hacia el final de la semana. Es lo que necesita el semáforo de la demo. Si al generarlo no salen los tres colores (se verifica en el cambio 14), se prueba con 2025-08-16 o 2025-08-18.

**Resultado con 2025-08-17** (`pnpm datos:pronostico`, 30 escenarios, 25,7 kB; dos corridas dan el mismo archivo, y el escenario 0 coincide con `public/lluvia/2025-08-20.json` en las 25 celdas los días 18 a 20). En `r2c2`, la lluvia real, la mediana y el rango entre escenarios:

| Día | Fecha | Real | Mediana | Rango |
|---|---|---|---|---|
| 1 | 17/08 | 0 | 0 | 0 a 7,6 |
| 2 | 18/08 | 8,8 | 8,5 | 0 a 20,9 |
| 3 | 19/08 | 86,5 | 74,3 | 30,3 a 175 |
| 4 | 20/08 | 4,5 | 4,3 | 0 a 10,8 |
| 5 | 21/08 | 0 | 0 | 0 a 16,9 |
| 6 | 22/08 | 0 | 0 | 0 a 15,3 |
| 7 | 23/08 | 0 | 0 | 0 a 6,7 |

El archivo va en `public/pronostico/` y no en `public/lluvia/` porque tiene otro formato: `lluvia()` en `datos.ts` lee `public/lluvia/<escenario>.json` como `ArchivoLluvia`, y mezclarlos invita a errores.

### Servidor y API
- `lib/server/pronostico.ts`: `pronostico(modo: ModoCorredor): Promise<ArchivoPronostico>`. Demo: lee `public/pronostico/2025-08-17.json` una vez, como hace `lluvia()` con los históricos. Vivo: lo de arriba. La fecha del demo es la constante `FECHA_DEMO`, exportada para el cambio 13.
- `GET /api/corredor/pronostico?modo=demo|vivo` (por defecto `demo`) devuelve el archivo. Un modo desconocido da 400 `{ error: 'Modo desconocido' }`. Se usa para depurar y para el gráfico de lluvia por día de la pantalla.

## Risks / Trade-offs

- [Límites de Open-Meteo] → el ensamble cuenta como varias llamadas por miembro y por coordenada. Con un pedido por hora sobra para el plan gratuito, pero no hay que pedirlo por usuario: la caché es del servidor.
- [Ensamble con poca dispersión los primeros días] → GFS suele dar las mismas probabilidades en los días 1 y 2. Está bien: son los días "firmes".
- [Perturbación inventada] → el demo no es un pronóstico real. El archivo lo dice (`fuente: "congelado"`) y la interfaz lo tiene que mostrar.
- [Una hora en memoria en Vercel] → cada instancia tiene su propia caché, como la lluvia de hoy. Se acepta.
