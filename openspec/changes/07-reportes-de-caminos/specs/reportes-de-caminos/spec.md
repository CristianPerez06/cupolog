## Purpose
Permitir que productores, camioneros y municipios marquen en el mapa un camino cortado o con barro, que ese reporte se vea en vivo en todos los dispositivos, y que se use en el cálculo de transitabilidad, de rutas y de flete.

## ADDED Requirements

### Requirement: Crear un reporte
`POST /api/pins` SHALL crear un pin con `lat`, `lon`, `tipo` (`cortado` o `barro`) y una `nota` opcional. La nota MUST recortarse a 200 caracteres sin espacios en los extremos, y una nota vacía se guarda como null. El pin creado se devuelve con status 201, con `id` y `creado_en`.

#### Scenario: Reporte válido
- **WHEN** se envía `{ lat: -32.8, lon: -60.9, tipo: 'cortado', nota: ' se hunde en el bajo ' }`
- **THEN** la respuesta es 201 con el pin, y su nota es "se hunde en el bajo"

#### Scenario: Reporte inválido
- **WHEN** falta `lat` o `lon`, no son números, o `tipo` no es `cortado` ni `barro`
- **THEN** la respuesta es 400 con `{ error: 'Pedido inválido' }`

### Requirement: Listar y borrar reportes
`GET /api/pins` SHALL devolver todos los pins ordenados por fecha de creación, junto con un número de versión que cambia con cada alta o baja. `DELETE /api/pins?id=<id>` MUST borrar un pin, y `DELETE /api/pins?todos=1` MUST borrarlos todos (para reiniciar la demo).

#### Scenario: Borrar sin id
- **WHEN** se hace `DELETE /api/pins` sin `id` ni `todos=1`
- **THEN** la respuesta es 400 con `{ error: 'Falta id' }`

#### Scenario: "Ya se puede pasar"
- **WHEN** el usuario toca un pin y elige "Ya se puede pasar"
- **THEN** el pin se borra y desaparece del mapa

### Requirement: Almacenamiento según configuración
Con `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_ANON_KEY` válidas, los pins SHALL guardarse en la tabla `pins` de Supabase (`supabase/schema.sql`). Sin ellas, MUST guardarse en memoria del servidor y en `.data/pins.json`; si el disco es de solo lectura (Vercel), quedan solo en memoria.

#### Scenario: Desarrollo local sin Supabase
- **WHEN** se corre `pnpm dev` sin variables de Supabase y se crea un pin
- **THEN** el pin queda en `.data/pins.json` y sobrevive a un reinicio del servidor

### Requirement: Variables de Supabase de ejemplo
La configuración de Supabase SHALL considerarse ausente cuando la URL o la clave están vacías, la URL no es https (salvo localhost), alguna parece un valor de ejemplo (contiene your, tu-, xxx, <, >, placeholder, example, ejemplo o changeme), o la clave tiene menos de 20 caracteres.

#### Scenario: Variables placeholder en Vercel
- **WHEN** `NEXT_PUBLIC_SUPABASE_URL` vale `https://your-project.supabase.co`
- **THEN** la app usa el almacenamiento local y no intenta conectarse a Supabase

### Requirement: Cálculo resistente a fallas de lectura
Cuando el servidor necesita los pins para una ruta o el flete y no puede leerlos, SHALL registrar el error y calcular sin pins, en lugar de fallar.

#### Scenario: Supabase caído
- **WHEN** la lectura de pins desde Supabase falla durante `POST /api/ruta`
- **THEN** la ruta se calcula sin pins y se registra "No se pudieron leer los pins; se calcula sin ellos"

### Requirement: Sincronización en vivo
El navegador SHALL enterarse de los cambios en los pins: con Supabase, por Realtime (`postgres_changes` sobre `public.pins`); sin Supabase, consultando `/api/pins` cada 3 s. La lista MUST actualizarse solo si cambió el conjunto de ids y tipos, y un fallo de red MUST conservar la última lista vista.

#### Scenario: Reporte desde el celular
- **WHEN** un usuario crea un pin desde el celular
- **THEN** en una notebook con la app abierta el pin aparece sin recargar, y la ruta o el flete se recalculan

### Requirement: Flujo de marcado en el mapa
Con "Marcar camino cortado", el siguiente toque en el mapa SHALL ubicar un borrador de pin, pegado al camino más cercano dentro de un margen de pixeles (con prioridad a las rutas dibujadas sobre la red). La hoja de reporte MUST permitir elegir "Cortado" o "Con barro", escribir una nota opcional, elegir "Otro lugar" o "Guardar reporte", y cancelar.

#### Scenario: Guardar un reporte
- **WHEN** el usuario toca "Marcar camino cortado", toca un camino, elige "Con barro" y "Guardar reporte"
- **THEN** se crea un pin `barro` en ese punto y la app vuelve al modo normal

### Requirement: Detalle de un reporte
Al tocar un pin en modo normal, la interfaz SHALL mostrar su tipo, su nota y la fecha y hora del reporte.

#### Scenario: Ver un pin
- **WHEN** el usuario toca un pin `cortado` con nota
- **THEN** ve "Camino cortado", la nota entre comillas y "Reportado dd/mm hh:mm"
