## 1. Casos

- [ ] 1.1 Agregar `DEMOS`, `DemoId` y `esDemo` a `data/demo.ts`, hacer async `app/page.tsx` y pasar `demo` a `App` (campo y acopio iniciales). Verificar en el navegador que `/?demo=optimista` arranca en "Campo Los Aromos (ejemplo)" y `/?demo=otro` en "Campo La Esperanza (ejemplo)".
- [ ] 1.2 Verificar en el navegador los resultados esperados en "Tormenta de agosto": el caso realista da "No se llega hoy sin pasar por barro" (~5,8 contra ~2,8 km) y el optimista da "Se llega, con desvío" con una alternativa sin barro. Si las cifras cambiaron, actualizarlas en `data/demo.ts` y en el README.

## 2. Respaldo

- [ ] 2.1 Crear `scripts/congelar.ts` y el script `congelar`. Correrlo y verificar que `data/valhalla-congelado.json` crece, y que después, con `VALHALLA_URL` apuntando a una URL inválida, la demo de los tres escenarios responde igual (las estadísticas de `/api/estado` muestran que salen del respaldo).
