## Context

Ver proposal.md. Usa el cliente de Valhalla (05), la medición y los cortes de la ruta (06) y los pins (07).

## Goals / Non-Goals

**Goals:** ordenar 14 cargas por desvío con el barro del día, dentro de los límites de FOSSGIS.

**Non-Goals:**
- Publicar cargas reales, contactar al dador o calcular el costo del viaje.
- Persistir "Me interesa": queda solo en el navegador.

## Decisions

### Fórmulas (`lib/flete.ts`)
- `desvio(tAO, tOD, tDB, tAB)`.
- `ACCESO_CORTADO_KM = 0.3` y `DESVIO_MINIMO_MIN = 10`.
- `estadoCarga({ desvioBase, desvioHoy, accesoRojoKm })`:
  - si falta alguno de los dos desvíos, `cortado`;
  - si el acceso tiene 0,3 km o más de rojo, `cortado`;
  - si `desvioHoy` es menor o igual a `max(desvioBase, 10) × 1.5`, `retirable`;
  - si no, `demora`.

### Análisis de cortes (`lib/server/flete.ts`)
- Se miran las rutas de un día seco, sin exclusiones, porque no cambian con la lluvia y quedan en caché: A→B y A→O→D→B de cada carga.
- `sumar(linea)` mide solapes rojos:
  - acumula el barro cortable por tramo, como peso;
  - devuelve los metros rojos en los extremos.
  - En la pierna O→D (índice 1) esos metros son el acceso a los campos.
- Cortes:
  - primero los pins `cortado` a 80 m o menos de alguna de esas rutas, como triángulos de 60 m;
  - después `puntosDeCorte` de los solapes, de mayor a menor peso;
  - sin repetir a menos de 100 m, hasta 75.

### Tiempos
Las matrices se arman para no pasar de 100 celdas:
- A contra [O…, B] (1 × 15);
- [D…] contra B (14 × 1);
- O contra D en bloques de 10 × 10, tomando la diagonal.

Se calculan una vez sin cortes (base) y otra con `excluir(cortes)` (hoy); sin cortes, hoy es igual a base.

Motivos:
- "No hay camino sin barro hasta el destino", cuando falta el desvío de hoy;
- "Camino cortado al destino", cuando el acceso está en rojo;
- "Se llega, pero con desvíos por barro", para la demora.

Orden: retirable, demora y cortado; dentro de cada grupo, por desvío de hoy (o base) ascendente.

Resultado: `{ tipo: 'ok', directoBase, directoHoy, cargas, cortes, perimetroKm }`.

### Recorrido
`recorrido(viaje, carga, cortes)`:
- pide A→O→D→B con los cortes del flete, tratando como pin los de lado mayor a 30;
- si da "sin camino", pide el de un día seco;
- devuelve `{ km, minutos, piernas: [[lng, lat]…] }`.

### Caché (`lib/server/flete-cache.ts`)
- La clave es `escenario|id:tipo ordenados` de los pins, con hasta 30 claves.
- Se guarda la promesa, para que pedidos concurrentes compartan el cálculo.
- Si el resultado es un error, se borra la clave.

### API e interfaz
- `POST /api/flete` recibe `{ escenario }`. `POST /api/flete/recorrido` recibe `{ escenario, cargaId }` y usa los cortes del flete en caché. Los dos tienen `maxDuration = 60`.
- La pestaña muestra:
  - el camión, "Descargó en … y vuelve vacío a …", y el directo de hoy;
  - "N de M cargas se pueden levantar hoy";
  - por cada carga: productor, desvío, toneladas, detalle, tarifa, origen → destino, badge ("Retirable hoy", "Con desvíos" o el motivo) y "hasta las HH:MM".
- Al tocar una carga:
  - se elige, se dibuja el recorrido y la clave de encuadre es `flete|carga|escenario`;
  - se ve "Recorrido A → O → D → B: X min, Y km", más "en un día seco serían +N min" si difiere en 1 min o más.
- "Me interesa" se alterna en un `Set` del cliente.
- Mientras se calcula, la píldora dice "Calculando desvíos…".

### Datos de ejemplo (`data/demo.ts`)
Todos los nombres son genéricos, las tarifas no son de mercado y los productores no existen.
```ts
/** El viaje de vuelta del camionero: descargó en el puerto y vuelve vacío a su base. */
export const VIAJE: Viaje = {
  id: 'viaje-demo',
  camion: 'Camión AA 000 AA (ejemplo)',
  desde_acopio_id: 'puerto-sl',
  hasta_nombre: 'Base en San Jerónimo Sud',
  hasta_lat: -32.8789,
  hasta_lon: -61.023,
}

const DEP_SL = { origen_nombre: 'Depósito de insumos, San Lorenzo', origen_lat: -32.758, origen_lon: -60.742 }
const DEP_RIC = { origen_nombre: 'Depósito de insumos, Ricardone', origen_lat: -32.7707, origen_lon: -60.7842 }
const DEP_TIM = { origen_nombre: 'Depósito de insumos, Timbúes', origen_lat: -32.6675, origen_lon: -60.7957 }
const DEP_PGSM = { origen_nombre: 'Depósito de insumos, Pto. Gral. San Martín', origen_lat: -32.7116, origen_lon: -60.7341 }
const SEM_FLB = { origen_nombre: 'Semillero, Fray Luis Beltrán', origen_lat: -32.7874, origen_lon: -60.7295 }

export const CARGAS: Carga[] = [
  {
    id: 'c01',
    productor: 'Establecimiento El Ombú',
    ...DEP_SL,
    destino_nombre: 'Campo al sur de Luis Palacios',
    destino_lat: -32.81793,
    destino_lon: -60.91929,
    toneladas: 28,
    tipo: 'insumo',
    detalle: 'Urea granulada',
    ventana_hasta: '18:00',
    tarifa_ars: 640_000,
  },
  {
    id: 'c02',
    productor: 'Agropecuaria Los Talas',
    ...DEP_RIC,
    destino_nombre: 'Campo al este de San Jerónimo Sud',
    destino_lat: -32.8631,
    destino_lon: -61.00908,
    toneladas: 30,
    tipo: 'insumo',
    detalle: 'Fosfato monoamónico',
    ventana_hasta: '17:00',
    tarifa_ars: 720_000,
  },
  {
    id: 'c03',
    productor: 'La Ganadera del Sur',
    ...SEM_FLB,
    destino_nombre: 'Campo sobre Nápoles, San Jerónimo Sud',
    destino_lat: -32.87288,
    destino_lon: -61.02289,
    toneladas: 12,
    tipo: 'insumo',
    detalle: 'Semilla de trigo, bolsas',
    ventana_hasta: '19:00',
    tarifa_ars: 410_000,
  },
  {
    id: 'c04',
    productor: 'Hnos. Benítez',
    ...DEP_SL,
    destino_nombre: 'Campo sobre Camino de los Gauchos',
    destino_lat: -32.86252,
    destino_lon: -60.98044,
    toneladas: 25,
    tipo: 'insumo',
    detalle: 'UAN líquido',
    ventana_hasta: '16:00',
    tarifa_ars: 590_000,
  },
  {
    id: 'c05',
    productor: 'Don Aurelio SA',
    ...DEP_PGSM,
    destino_nombre: 'Campo al norte de Luis Palacios',
    destino_lat: -32.76603,
    destino_lon: -60.92381,
    toneladas: 30,
    tipo: 'insumo',
    detalle: 'Urea granulada',
    ventana_hasta: '18:00',
    tarifa_ars: 560_000,
  },
  {
    id: 'c06',
    productor: 'El Trébol Agro',
    ...DEP_RIC,
    destino_nombre: 'Campo al oeste de Ricardone',
    destino_lat: -32.7874,
    destino_lon: -60.82433,
    toneladas: 20,
    tipo: 'insumo',
    detalle: 'Fitosanitarios',
    ventana_hasta: '15:00',
    tarifa_ars: 260_000,
  },
  {
    id: 'c07',
    productor: 'Los Aromos',
    ...DEP_TIM,
    destino_nombre: 'Campo cerca de Serodino',
    destino_lat: -32.61498,
    destino_lon: -60.96343,
    toneladas: 28,
    tipo: 'insumo',
    detalle: 'Fosfato diamónico',
    ventana_hasta: '18:00',
    tarifa_ars: 690_000,
  },
  {
    id: 'c08',
    productor: 'Cabaña La Paz',
    ...DEP_TIM,
    destino_nombre: 'Campo al sur de Andino',
    destino_lat: -32.69434,
    destino_lon: -60.89921,
    toneladas: 18,
    tipo: 'insumo',
    detalle: 'Semilla de maíz',
    ventana_hasta: '17:30',
    tarifa_ars: 380_000,
  },
  {
    id: 'c09',
    productor: 'Agro San Cayetano',
    ...DEP_SL,
    destino_nombre: 'Campo cerca de Lucio V. López',
    destino_lat: -32.72579,
    destino_lon: -61.00168,
    toneladas: 30,
    tipo: 'insumo',
    detalle: 'Urea granulada',
    ventana_hasta: '18:00',
    tarifa_ars: 740_000,
  },
  {
    id: 'c10',
    productor: 'Las Marías',
    ...SEM_FLB,
    destino_nombre: 'Campo al sur de Roldán',
    destino_lat: -32.89384,
    destino_lon: -60.93884,
    toneladas: 10,
    tipo: 'insumo',
    detalle: 'Semilla de soja',
    ventana_hasta: '19:00',
    tarifa_ars: 330_000,
  },
  {
    id: 'c11',
    productor: 'El Alambrado',
    ...DEP_PGSM,
    destino_nombre: 'Campo al oeste de Aldao',
    destino_lat: -32.69986,
    destino_lon: -60.86425,
    toneladas: 24,
    tipo: 'insumo',
    detalle: 'Yeso agrícola',
    ventana_hasta: '16:30',
    tarifa_ars: 300_000,
  },
  {
    id: 'c12',
    productor: 'La Querencia',
    origen_nombre: 'Campo al norte de Roldán',
    origen_lat: -32.84474,
    origen_lon: -60.94483,
    destino_nombre: 'Acopio San Jerónimo Sud',
    destino_lat: -32.8789,
    destino_lon: -61.023,
    toneladas: 30,
    tipo: 'grano',
    detalle: 'Soja a granel',
    ventana_hasta: '18:00',
    tarifa_ars: 280_000,
  },
  {
    id: 'c13',
    productor: 'Santa Inés Agro',
    origen_nombre: 'Campo sobre Rivadavia, Luis Palacios',
    origen_lat: -32.78224,
    origen_lon: -60.9076,
    destino_nombre: 'Acopio San Jerónimo Sud',
    destino_lat: -32.8789,
    destino_lon: -61.023,
    toneladas: 28,
    tipo: 'grano',
    detalle: 'Maíz a granel',
    ventana_hasta: '17:00',
    tarifa_ars: 350_000,
  },
  {
    id: 'c14',
    productor: 'Hnos. Giménez',
    origen_nombre: 'Campo sobre Ex Ruta 34',
    origen_lat: -32.77267,
    origen_lon: -60.92259,
    destino_nombre: 'Acopio Lucio V. López',
    destino_lat: -32.7126,
    destino_lon: -61.0216,
    toneladas: 30,
    tipo: 'grano',
    detalle: 'Trigo a granel',
    ventana_hasta: '18:30',
    tarifa_ars: 390_000,
  },
]
```

## Risks / Trade-offs

- [Primer cálculo lento (~20 s en vivo)] → caché por escenario y pins, y respaldo congelado (cambio 09).
- [Las rutas base no cambian con la lluvia, así que los cortes se eligen sobre la ruta de un día seco] → es una aproximación aceptable: cubre los tramos por donde iría el camión.
