// Sin variables de Supabase, un pin creado queda en .data/pins.json: pnpm tsx spike/pins.ts
import { readFile } from "node:fs/promises";
import { borrarPin, crearPin, listarPins, usaSupabase, versionPins } from "@/lib/server/almacen";

console.log(`usaSupabase: ${usaSupabase()}`);
const pin = await crearPin({ lat: -32.8, lon: -60.9, tipo: "cortado", nota: "Prueba del spike (ejemplo)" });
const enArchivo = JSON.parse(await readFile(".data/pins.json", "utf8")) as { id: string }[];
console.log(`creado ${pin.id}; en .data/pins.json: ${enArchivo.some((p) => p.id === pin.id)}; listados: ${(await listarPins()).length}; versión ${versionPins()}`);
await borrarPin(pin.id);
const despues = JSON.parse(await readFile(".data/pins.json", "utf8")) as { id: string }[];
console.log(`borrado; en .data/pins.json: ${despues.some((p) => p.id === pin.id)}; versión ${versionPins()}`);
