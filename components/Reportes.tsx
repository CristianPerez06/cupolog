"use client";

// Reportes de caminos: la sección del panel, la hoja para marcar un pin y la
// hoja con el detalle de un pin.
import { useState } from "react";
import { fFechaHora } from "@/lib/cliente/formato";
import type { LngLat } from "@/lib/geo";
import type { Pin, TipoPin } from "@/lib/tipos";

const MAX_NOTA = 200;

export function SeccionReportes({
  cantidad,
  marcando,
  onMarcar,
  onBorrarTodos,
}: {
  cantidad: number;
  marcando: boolean;
  onMarcar: () => void;
  onBorrarTodos: () => void;
}) {
  return (
    <section className="seccion">
      <h2>Reportes de caminos</h2>
      <p className="nota">{cantidad === 0 ? "Ninguno todavía." : `${cantidad} en el mapa.`}</p>
      <div className="botones">
        <button type="button" className="boton" onClick={onMarcar} disabled={marcando}>
          Marcar camino cortado
        </button>
        {cantidad > 0 && (
          <button type="button" className="boton-secundario" onClick={onBorrarTodos}>
            Borrar todos
          </button>
        )}
      </div>
    </section>
  );
}

export function HojaMarcar({
  borrador,
  onGuardar,
  onOtroLugar,
  onCancelar,
}: {
  borrador: LngLat | null;
  onGuardar: (tipo: TipoPin, nota: string) => Promise<void>;
  onOtroLugar: () => void;
  onCancelar: () => void;
}) {
  const [tipo, setTipo] = useState<TipoPin>("cortado");
  const [nota, setNota] = useState("");
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const guardar = async () => {
    setGuardando(true);
    setError(null);
    try {
      await onGuardar(tipo, nota);
    } catch (e) {
      setError((e as Error).message);
      setGuardando(false);
    }
  };

  return (
    <div className="hoja" role="dialog" aria-label="Reportar un camino">
      {!borrador ? (
        <>
          <strong>Tocá el camino donde está el problema</strong>
          <p className="nota">El punto se pega al camino más cercano.</p>
          <div className="botones">
            <button type="button" className="boton-secundario" onClick={onCancelar}>
              Cancelar
            </button>
          </div>
        </>
      ) : (
        <>
          <strong>¿Qué pasa en este camino?</strong>
          <div className="opciones-tipo" role="radiogroup" aria-label="Tipo de reporte">
            {(
              [
                ["cortado", "Cortado"],
                ["barro", "Con barro"],
              ] as const
            ).map(([valor, etiqueta]) => (
              <button
                key={valor}
                type="button"
                role="radio"
                aria-checked={tipo === valor}
                className={`opcion-tipo ${valor}`}
                onClick={() => setTipo(valor)}
              >
                {etiqueta}
              </button>
            ))}
          </div>
          <label className="nota-campo">
            <span>Nota (opcional)</span>
            <textarea
              value={nota}
              maxLength={MAX_NOTA}
              rows={2}
              placeholder="Ej.: se hunde en el bajo"
              onChange={(e) => setNota(e.target.value)}
            />
            <span className="contador">{nota.length}/{MAX_NOTA}</span>
          </label>
          {error && <p className="error-texto">No se pudo guardar: {error}</p>}
          <div className="botones">
            <button type="button" className="boton" onClick={guardar} disabled={guardando}>
              {guardando ? "Guardando…" : "Guardar reporte"}
            </button>
            <button type="button" className="boton-secundario" onClick={onOtroLugar} disabled={guardando}>
              Otro lugar
            </button>
            <button type="button" className="boton-secundario" onClick={onCancelar} disabled={guardando}>
              Cancelar
            </button>
          </div>
        </>
      )}
    </div>
  );
}

export function HojaPin({ pin, onCerrar, onBorrar }: { pin: Pin; onCerrar: () => void; onBorrar: () => void }) {
  return (
    <div className="hoja" role="dialog" aria-label="Detalle del reporte">
      <strong className={`pin-titulo ${pin.tipo}`}>{pin.tipo === "cortado" ? "Camino cortado" : "Camino con barro"}</strong>
      {pin.nota && <p className="pin-nota">“{pin.nota}”</p>}
      <p className="nota">Reportado {fFechaHora(pin.creado_en)}</p>
      <div className="botones">
        <button type="button" className="boton-secundario" onClick={onCerrar}>
          Cerrar
        </button>
        <button type="button" className="boton" onClick={onBorrar}>
          Ya se puede pasar
        </button>
      </div>
    </div>
  );
}
