// Prueba contra el ensamble real de Open-Meteo: pnpm tsx spike/pronostico.ts
// Confirma los nombres de los campos, la cantidad de miembros y las horas locales.
const params = new URLSearchParams({
  latitude: "-32.775,-32.775",
  longitude: "-60.875,-60.775",
  models: "gfs025",
  hourly: "precipitation",
  forecast_days: "7",
  timezone: "America/Argentina/Buenos_Aires",
});
const inicio = performance.now();
const respuesta = await fetch(`https://ensemble-api.open-meteo.com/v1/ensemble?${params}`, {
  headers: { "User-Agent": "Transitar/0.1 (pronóstico de San Lorenzo, Santa Fe)" },
});
console.log(`status ${respuesta.status}, ${Math.round(performance.now() - inicio)} ms`);
const datos = (await respuesta.json()) as { hourly: Record<string, (number | null)[] | string[]> }[] | { hourly: Record<string, unknown> };
const lista = Array.isArray(datos) ? datos : [datos];
console.log(`coordenadas: ${lista.length}`);

const hourly = lista[0].hourly as Record<string, unknown[]>;
const campos = Object.keys(hourly);
const miembros = campos.filter((c) => c.startsWith("precipitation"));
console.log(`campos de lluvia: ${miembros.length} (${miembros.slice(0, 3).join(", ")} … ${miembros.at(-1)})`);
const horas = hourly.time as string[];
console.log(`horas: ${horas.length}, de ${horas[0]} a ${horas.at(-1)}`);
const nulos = miembros.reduce((n, c) => n + hourly[c].filter((v) => v === null).length, 0);
console.log(`valores nulos: ${nulos}`);

const porDia = new Map<string, number>();
(hourly.precipitation as (number | null)[]).forEach((mm, i) => {
  const dia = horas[i].slice(0, 10);
  porDia.set(dia, (porDia.get(dia) ?? 0) + (mm ?? 0));
});
console.log("control por día:", [...porDia].map(([d, mm]) => `${d} ${mm.toFixed(1)}`).join(" · "));

export {};
