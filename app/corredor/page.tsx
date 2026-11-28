import { Encabezado } from "@/components/corredor/Encabezado";
import { destinosCorredor, HUMEDAD_BASE, LOTES, solicitudesPara } from "@/data/corredor";
import { esModoCorredor, FECHA_DEMO } from "@/lib/server/pronostico";
import { cupos, type Grano } from "@/lib/tipos-corredor";
import type { ModoCorredor } from "@/lib/tipos";
import estilos from "./corredor.module.css";

// Página de verificación del cambio 13: las solicitudes y los lotes del modo.
// La reemplaza la pantalla de reparto del cambio 14.

const GRANO: Record<Grano, string> = { soja: "Soja", maiz: "Maíz", trigo: "Trigo", sorgo: "Sorgo" };
const COLOR: Record<Grano, string> = { soja: "var(--c-soja)", maiz: "var(--c-maiz)", trigo: "var(--c-trigo)", sorgo: "var(--c-sorgo)" };

const ZONA = "America/Argentina/Buenos_Aires";
const fechaDeHoy = () => new Date().toLocaleDateString("en-CA", { timeZone: ZONA });
const ddmm = (f: string) => `${f.slice(8, 10)}/${f.slice(5, 7)}`;
const ddmmaaaa = (f: string) => `${ddmm(f)}/${f.slice(0, 4)}`;
const tn = (n: number) => n.toLocaleString("es-AR");
const plural = (n: number, uno: string, varios: string) => (n === 1 ? uno : varios);

export default async function Corredor({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { modo: pedido } = await searchParams;
  const modo: ModoCorredor = esModoCorredor(pedido) ? pedido : "demo";
  const fecha = modo === "demo" ? FECHA_DEMO : fechaDeHoy();
  const etiqueta = `${modo === "demo" ? "Demo" : "En vivo"} · ${ddmmaaaa(fecha)}`;

  const solicitudes = solicitudesPara(fecha);
  const destinos = destinosCorredor();

  return (
    <>
      <Encabezado etiqueta={etiqueta} />
      <main className={estilos.main}>
        <div className={estilos.wrap}>
          <div>
            <h1>Solicitudes y lotes</h1>
            <p className={estilos.small} style={{ margin: "4px 0 0" }}>
              Datos de ejemplo del modo {modo === "demo" ? "demo (día 1 = 17/08/2025)" : "en vivo (día 1 = hoy)"}. Un cupo es un camión de 30 t.
            </p>
          </div>

          {destinos.map((d) => (
            <section key={d.id} className={estilos.panel}>
              <div className={estilos.rhead}>
                <h2>{d.nombre}</h2>
                <span className={`${estilos.small} ${estilos.num}`}>
                  {solicitudes.filter((s) => s.destinoId === d.id).length} solicitudes
                </span>
              </div>
              <ol className={estilos.rlist}>
                {solicitudes
                  .filter((s) => s.destinoId === d.id)
                  .map((s) => (
                    <li key={s.id} className={estilos.rrow} style={{ gridTemplateColumns: "minmax(0,1fr) auto", cursor: "default" }}>
                      <div style={{ minWidth: 0 }}>
                        <div className={estilos.vn}>{s.exportador}</div>
                        <div className={`${estilos.meta} ${estilos.num}`}>
                          <span style={{ color: COLOR[s.grano], fontWeight: 600 }}>{GRANO[s.grano]}</span>
                          <span>{tn(s.toneladas)} tn</span>
                          <span>Ventana {ddmm(s.desde)} a {ddmm(s.hasta)}</span>
                        </div>
                      </div>
                      <div className={`${estilos.stp} ${estilos.num}`}>
                        <span className={estilos.n}>{cupos(s.toneladas)}</span>
                        <span className={estilos.small}>{plural(cupos(s.toneladas), "cupo", "cupos")}</span>
                      </div>
                    </li>
                  ))}
              </ol>
            </section>
          ))}

          <section className={estilos.panel}>
            <div className={estilos.rhead}>
              <h2>Lotes</h2>
              <span className={`${estilos.small} ${estilos.num}`}>
                {LOTES.filter((l) => l.confirmado).length} confirmados de {LOTES.length}
              </span>
            </div>
            <ol className={estilos.rlist}>
              {LOTES.map((l) => (
                <li
                  key={l.id}
                  className={`${estilos.rrow} ${l.confirmado ? "" : estilos.out}`}
                  style={{ gridTemplateColumns: "minmax(0,1fr) auto", cursor: "default" }}
                >
                  <div style={{ minWidth: 0 }}>
                    <div className={estilos.vn}>{l.productor}</div>
                    <div className={`${estilos.meta} ${estilos.num}`}>
                      <span style={{ color: COLOR[l.grano], fontWeight: 600 }}>{GRANO[l.grano]}</span>
                      <span>{tn(l.toneladas)} tn</span>
                      <span className={l.humedad > HUMEDAD_BASE[l.grano] ? estilos.w : ""}>
                        Humedad {l.humedad.toLocaleString("es-AR")} %
                      </span>
                      <span>{l.lat.toFixed(3)}, {l.lon.toFixed(3)}</span>
                    </div>
                    {l.confirmado ? null : <div className={estilos.why}>Sin confirmar: no aparece como opción</div>}
                  </div>
                  <div className={`${estilos.stp} ${estilos.num}`}>
                    <span className={estilos.n}>{cupos(l.toneladas)}</span>
                    <span className={estilos.small}>{plural(cupos(l.toneladas), "cupo", "cupos")}</span>
                  </div>
                </li>
              ))}
            </ol>
          </section>
        </div>
      </main>
    </>
  );
}
