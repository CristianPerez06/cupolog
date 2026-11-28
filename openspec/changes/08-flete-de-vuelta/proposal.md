## Why

El camionero que descarga en el puerto vuelve vacío a su base. Si supiera qué cargas puede levantar en el camino sin meterse en el barro, aprovecharía el viaje. Es la segunda herramienta del producto y conecta el estado de los caminos con el flete.

## What Changes

- Desvío por carga, `t(A→O) + t(O→D) + t(D→B) − t(A→B)`, en un día seco y con los cortes del día, con matrices de Valhalla dentro del límite de 100 celdas.
- Estado de cada carga (retirable, con demora o cortado) y orden de la lista.
- Cortes del flete compartidos entre las cargas, priorizando los tramos rojos que más cargas usan.
- `POST /api/flete` con caché por escenario y pins, y `POST /api/flete/recorrido`.
- La pestaña "Flete de vuelta": viaje, resumen, lista de cargas, recorrido A→O→D→B en el mapa y "Me interesa".
- Datos de ejemplo: el viaje y las 14 cargas.

## Capabilities

### New Capabilities
- `flete-de-vuelta`: las cargas que puede levantar un camión en el viaje de vuelta, con su desvío y su estado según el barro del día.

### Modified Capabilities

## Impact

- Archivos nuevos: `lib/flete.ts` y su test, `lib/server/flete.ts`, `lib/server/flete-cache.ts`, `app/api/flete/route.ts` y `app/api/flete/recorrido/route.ts`.
- Archivos que cambian: `data/demo.ts` (`VIAJE` y `CARGAS`), `components/App.tsx` y `components/Mapa.tsx` (recorrido y marcadores A, O, D y B).
- La primera vez tarda unos 20 s en vivo (15 rutas base y matrices); después sale del caché.
