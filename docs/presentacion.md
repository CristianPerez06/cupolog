# Transitar: ¿llego hoy al acopio?

Estado de los caminos rurales del departamento San Lorenzo (Santa Fe) según la
lluvia, la ruta en camión con menos barro hasta un acopio o puerto, el flete
de vuelta y los reportes de caminos cortados, con aviso de viento cruzado.

## Cómo funciona

```mermaid
flowchart LR
  OSM["Caminos de OpenStreetMap<br/>21.822 tramos"] --> E
  LL["Lluvia de Open-Meteo<br/>3 días, grilla de 5×5"] --> E
  P["Pins de los usuarios<br/>cortado / con barro"] --> E
  E["Estado de cada tramo<br/>verde · amarillo · rojo"] --> M["Mapa"]
  E --> R["Ruta con menos barro<br/>(Valhalla)"]
  E --> F["Flete de vuelta<br/>ordenado por desvío"]
  V["Viento de Open-Meteo<br/>por hora, misma grilla"] --> AV["Alerta de viento cruzado"]
  R --> AV
  F --> AV
```

1. **Cada camino tiene un estado según la lluvia.** El índice de lluvia de
   tres días (`hoy + 0,6 × ayer + 0,35 × anteayer`) y la superficie del tramo
   dan verde, amarillo o rojo. Los umbrales son hipótesis a calibrar.
2. **La ruta busca la de menos barro, no la más rápida.** Se mide el barro de
   la ruta de Valhalla sobre la red; si pasa por rojo, se corta ese barro y se
   pide otra, hasta 8 vueltas, y si no alcanza se prueba el camino con menos
   barro de la red local.
3. **Los pins cambian todo en vivo.** Un reporte "cortado" pone el tramo en
   rojo y la ruta lo esquiva; el resto de las pantallas lo ve en segundos.
4. **Alerta de viento cruzado.** Con el viento por hora de Open-Meteo (`pnpm
   datos:viento` para los escenarios), se calcula la ráfaga que le pega de
   costado al camión en cada tramo, a la hora en que pasa:
   `ráfaga × |sen(dirección − rumbo)|`. Aviso desde 60 km/h y peligro desde
   80; con el camión vacío, el aviso pasa a peligro. Se sugiere la próxima
   hora de salida sin alerta. Los umbrales son hipótesis a calibrar, y el
   viento no cambia la elección de la ruta.
5. **El flete de vuelta se ordena por desvío.** Para cada carga,
   `t(A→O) + t(O→D) + t(D→B) − t(A→B)` en un día seco y con el barro del día.
   En el recorrido, el camión va vacío de A a O y de D a B.

## Ejemplos (Tormenta de agosto, 20/08/2025)

- **Caso realista** (`?demo=realista`): "No se llega hoy sin pasar por barro",
  5,7 km de barro en la ruta de siempre contra 2,7 en la de menos barro.
- **Caso optimista** (`?demo=optimista`): "Se llega, con desvío", de 56 min
  con 5,1 km de barro a 61 min sin barro. Saliendo a las 0 h, ráfagas de
  73 km/h de costado: aviso de viento, con menos viento desde las 3 h.
- **Flete de vuelta:** 6 de 14 cargas se pueden levantar (5 retirables y una
  con desvíos).
