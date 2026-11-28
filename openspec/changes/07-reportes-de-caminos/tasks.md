## 1. Configuración y almacenamiento

- [ ] 1.1 Crear `supabase/schema.sql` y `lib/config-supabase.ts` con su test. Verificar con vitest: valores vacíos dan null; `https://your-project.supabase.co` da null; una clave corta da null; una configuración válida devuelve `{ url, key }`.
- [ ] 1.2 Agregar `@supabase/supabase-js` y crear `lib/server/almacen.ts` (Supabase o memoria más `.data/pins.json`, versión, `pinsParaCalcular`, `usaSupabase`). Verificar desde `spike/` que sin variables un pin creado queda en `.data/pins.json`.

## 2. API

- [ ] 2.1 Crear `app/api/pins/route.ts` con GET, POST y DELETE. Verificar con curl los escenarios del spec: un reporte válido con la nota recortada da 201; uno inválido da 400; DELETE sin id da 400; `?todos=1` borra todos.
- [ ] 2.2 Usar `pinsParaCalcular()` en `/api/ruta` y `usaSupabase()` en `/api/estado`. Verificar con curl que un pin `cortado` sobre la ruta normal hace que la respuesta traiga `normalPasaPorPin: true` y una alternativa.

## 3. Interfaz

- [ ] 3.1 Crear `lib/cliente/usePins.ts` y conectarlo en `App.tsx` (estados con pins y firma en las dependencias de la ruta). Verificar abriendo dos pestañas: un pin creado en una aparece en la otra en unos 3 s y la ruta se recalcula.
- [ ] 3.2 Agregar la sección de reportes, la hoja de marcado (imán, tipo, nota, "Otro lugar", "Guardar reporte", "Cancelar") y la hoja de detalle con "Ya se puede pasar", y las capas de pins y borrador en el mapa. Verificar en el navegador el flujo completo de crear, ver y borrar un pin.
