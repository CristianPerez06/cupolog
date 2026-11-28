## 1. Refactor sin cambios

- [ ] 1.1 En `lib/salida.ts`, exportar `red`, `enganche`, `nodoDe`, `Monticulo`, `Red` y `Arista`, y extraer `pesoTramo()`. Correr `pnpm test` y verificar que no cambió nada.

## 2. Motor

- [ ] 2.1 Crear `lib/salida-por-dia.ts` con `TOLERANCIA_BARRO_M`, las velocidades, `barroDesdeDestino` (siembra de los dos nodos del destino, `previa` y corte temprano opcional) y la lectura de un lote enganchado.
- [ ] 2.2 Agregar `tablaSalida()` con el destino, la firma por celda y clase más los pins, la deduplicación de corridas, la probabilidad, la mediana del barro, del largo y de los minutos, y `enRed`.
- [ ] 2.3 Agregar `caminoDelLote()`: reconstruir el camino con `previa`, recortar el tramo del lote y juntar tramos seguidos con el mismo nombre y estado.
- [ ] 2.4 `tests/salida-por-dia.test.ts` con una red chica armada a mano: equivalencia con `caminoConMenosBarro` en varios puntos, tolerancia de 300 m (sale con 200 m y no con 400 m), escenarios iguales que comparten corrida (`corridas`), dos destinos con corridas separadas, lote fuera de la red, pin `cortado`, y `caminoDelLote()` con el mismo barro que la corrida.

## 3. Servidor y medición

- [ ] 3.1 Crear `lib/server/salida-por-dia.ts` con `tablaDe()` (por destino), `caminoDe()` y la caché de 20 entradas.
- [ ] 3.2 `spike/salida-por-dia.ts`: con la red real, el pronóstico demo, los 3 puertos y 36 puntos al azar sobre tramos de tierra, medir el tiempo en frío y en caché, las corridas únicas, el tiempo de `caminoDe()` y la equivalencia con `caminoConMenosBarro` en 5 puntos. Anotar los números en el design. Si tarda más de 3 s, aplicar lo de "Risks".
- [ ] 3.3 Correr `pnpm typecheck` y `pnpm test`.
