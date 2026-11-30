"use client";

import { Printer, X } from "lucide-react";
import { formatMoney, formatQty } from "@/lib/units";

export interface VentaTicketData {
  id_venta: number;
  numero_ticket: string;
  fecha: string;
  subtotal: string;
  descuento: string;
  total: string;
  usuario: { nombre: string };
  cliente: { nombre: string; cuit_cuil?: string | null } | null;
  comprobantes: Array<{ tipo_comprobante: string; numero_comprobante: string }>;
  pagos: Array<{ metodo_pago: string; monto: string }>;
  detalles: Array<{
    id_detalle: number;
    unidad_vendida: string;
    cantidad_ingresada: string;
    precio_unitario_venta: string;
    subtotal: string;
    producto: { nombre: string };
  }>;
}

export function TicketModal({
  venta,
  onClose,
}: {
  venta: VentaTicketData;
  onClose: () => void;
}) {
  const comp = venta.comprobantes[0];

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-sm overflow-hidden">
        <div className="no-print px-5 py-3 border-b border-slate-200 flex justify-between items-center">
          <span className="font-bold text-slate-900 text-sm">
            Comprobante de Venta
          </span>
          <button onClick={onClose}>
            <X className="w-5 h-5 text-slate-400" />
          </button>
        </div>

        <div className="p-5 font-mono text-xs text-slate-900 space-y-3 max-h-[75vh] overflow-y-auto">
          <div className="text-center border-b border-dashed border-slate-300 pb-3">
            <p className="text-base font-bold">CASA RAMIREZ</p>
            <p>Limpieza · Ferretería · Librería</p>
            <p>Dirección Principal</p>
            <p className="mt-1 font-semibold">
              {comp?.tipo_comprobante || "TICKET"} ·{" "}
              {comp?.numero_comprobante || venta.numero_ticket}
            </p>
            <p>{new Date(venta.fecha).toLocaleString("es-AR")}</p>
          </div>

          <div className="border-b border-dashed border-slate-300 pb-2 space-y-0.5">
            <p>Atendió: {venta.usuario.nombre}</p>
            <p>Cliente: {venta.cliente?.nombre || "Consumidor Final"}</p>
          </div>

          <div className="space-y-2 border-b border-dashed border-slate-300 pb-3">
            {venta.detalles.map((d) => (
              <div key={d.id_detalle}>
                <p className="font-semibold">{d.producto.nombre}</p>
                <div className="flex justify-between text-slate-700">
                  <span>
                    {formatQty(Number(d.cantidad_ingresada), d.unidad_vendida)} x{" "}
                    {formatMoney(Number(d.precio_unitario_venta))}
                  </span>
                  <span className="font-semibold">
                    {formatMoney(Number(d.subtotal))}
                  </span>
                </div>
              </div>
            ))}
          </div>

          <div className="space-y-1">
            {Number(venta.descuento) > 0 && (
              <>
                <div className="flex justify-between">
                  <span>Subtotal</span>
                  <span>{formatMoney(Number(venta.subtotal))}</span>
                </div>
                <div className="flex justify-between">
                  <span>Descuento</span>
                  <span>-{formatMoney(Number(venta.descuento))}</span>
                </div>
              </>
            )}
            <div className="flex justify-between text-sm font-bold pt-1">
              <span>TOTAL</span>
              <span>{formatMoney(Number(venta.total))}</span>
            </div>
          </div>

          <div className="border-t border-dashed border-slate-300 pt-2 space-y-0.5">
            <p className="font-semibold">Pagos:</p>
            {venta.pagos.map((p, idx) => (
              <div key={idx} className="flex justify-between">
                <span>{p.metodo_pago}</span>
                <span>{formatMoney(Number(p.monto))}</span>
              </div>
            ))}
          </div>

          <p className="text-center pt-2 text-[11px] text-slate-500">
            ¡Gracias por su compra!
          </p>
        </div>

        <div className="no-print px-5 py-3 bg-slate-50 border-t border-slate-200 flex gap-2">
          <button
            onClick={() => window.print()}
            className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold rounded-xl"
          >
            <Printer className="w-4 h-4" />
            Imprimir Ticket
          </button>
          <button
            onClick={onClose}
            className="px-4 py-2 bg-slate-200 hover:bg-slate-300 text-slate-800 text-sm font-medium rounded-xl"
          >
            Cerrar
          </button>
        </div>
      </div>
    </div>
  );
}
