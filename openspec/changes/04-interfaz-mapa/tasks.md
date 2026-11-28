## 1. Mapa

- [ ] 1.1 Agregar `maplibre-gl` y `scripts/copy-maplibre-worker.mjs` al `dev` y al `build`, con `public/maplibre/` en el `.gitignore`. Verificar con `curl -I localhost:3000/maplibre/maplibre-gl-worker.mjs` que responde 200 con un content-type de JavaScript.
- [ ] 1.2 Crear `components/Mapa.tsx` con el estilo, las capas, los marcadores, el clic con imán, el encuadre por clave y el velo y la píldora de `calculando`. Verificar en el navegador que se ven los caminos pintados y que no hay errores en la consola.

## 2. Panel

- [ ] 2.1 Crear `lib/cliente/formato.ts` y verificar con tests que 75 min da "1 h 15 min", 5,8 da "5,8 km" y −3 da "−3 min".
- [ ] 2.2 Crear `components/App.tsx` con la barra de escenarios (radiogroup con tooltip), el resumen de lluvia, la barra y leyenda de km, las pestañas "Ruta al acopio" y "Flete de vuelta" (contenido vacío por ahora), la sección de reportes (vacía por ahora), la casilla de cortes y el pie. Verificar en el navegador que al elegir "Tormenta de agosto" el mapa y la barra se ponen casi todos en rojo.
- [ ] 2.3 Crear `useJson`, la tarjeta `Calculando` y la tarjeta de error con "Reintentar", respetando el orden cargando → error → sin dato → resultado. Verificar con un test de componente o una página de prueba que un primer pedido que falla muestra el error y no la tarjeta de "calculando".
- [ ] 2.4 Crear `app/layout.tsx`, `app/page.tsx` y `app/globals.css` (panel lateral en escritorio y hoja inferior con asa en celular, velo, píldora, animaciones con `prefers-reduced-motion`). Verificar en el navegador a ancho de escritorio y de celular (DevTools) que el panel se sube y baja con el asa.
