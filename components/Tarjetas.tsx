"use client";

import type { ReactNode } from "react";
import type { EstadoJson } from "@/lib/cliente/useJson";

/** Tarjeta mientras se calcula, con girador y barra indeterminada. */
export function Calculando({ titulo, detalle }: { titulo: string; detalle?: string }) {
  return (
    <div className="tarjeta tarjeta-calculando" role="status" aria-live="polite">
      <div className="calculando-titulo">
        <span className="girador" aria-hidden="true" />
        {titulo}
      </div>
      {detalle && <p className="calculando-detalle">{detalle}</p>}
      <div className="barra-indeterminada" aria-hidden="true">
        <span />
      </div>
    </div>
  );
}

/** Tarjeta de error con "Reintentar". */
export function TarjetaError({ titulo, detalle, onReintentar }: { titulo: string; detalle?: string | null; onReintentar?: () => void }) {
  return (
    <div className="tarjeta tarjeta-error" role="alert">
      <strong>{titulo}</strong>
      {detalle && <p>{detalle}</p>}
      {onReintentar && (
        <button type="button" className="boton" onClick={onReintentar}>
          Reintentar
        </button>
      )}
    </div>
  );
}

/**
 * Elige la tarjeta según el pedido, en este orden: cargando → error → sin dato
 * → resultado. El error va antes que "sin dato": si no, un primer pedido
 * fallido (todavía sin dato) quedaría girando para siempre.
 */
export function Resultado<T>({
  pedido,
  calculando,
  errorTitulo,
  sinDato,
  children,
}: {
  pedido: EstadoJson<T>;
  calculando: { titulo: string; detalle?: string };
  errorTitulo: string;
  sinDato?: ReactNode;
  children: (dato: T) => ReactNode;
}) {
  if (pedido.cargando) return <Calculando {...calculando} />;
  if (pedido.error) return <TarjetaError titulo={errorTitulo} detalle={pedido.error} onReintentar={pedido.reintentar} />;
  if (pedido.dato == null) return <>{sinDato ?? null}</>;
  return <>{children(pedido.dato)}</>;
}
