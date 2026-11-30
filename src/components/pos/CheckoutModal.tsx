"use client";

import { useState } from "react";
import { X, Plus, Trash2 } from "lucide-react";
import type { MetodoPagoType } from "@/types";
import { formatMoney, round2 } from "@/lib/units";

interface ClienteOption {
  id_cliente: number;
  nombre: string;
  saldo_fiado: string;
}

interface Props {
  total: number;
  clientes: ClienteOption[];
  selectedClienteId: string;
  onSelectCliente: (id: string) => void;
  onClose: () => void;
  onConfirm: (payload: {
    pagos: Array<{ metodo_pago: MetodoPagoType; monto: number; referencia?: string }>;
    tipo_comprobante: string;
  }) => Promise<void>;
}

const METODOS: Array<{ value: MetodoPagoType; label: string }> = [
  { value: "EFECTIVO", label: "Efectivo" },
  { value: "TRANSFERENCIA", label: "Transferencia" },
  { value: "DEBITO", label: "Tarjeta Débito" },
  { value: "CREDITO", label: "Tarjeta Crédito" },
  { value: "CUENTA_CORRIENTE", label: "Cuenta Corriente (Fiado)" },
];

export function CheckoutModal({
  total,
  clientes,
  selectedClienteId,
  onSelectCliente,
  onClose,
  onConfirm,
}: Props) {
  const [pagos, setPagos] = useState<
    Array<{ metodo_pago: MetodoPagoType; monto: number; referencia: string }>
  >([{ metodo_pago: "EFECTIVO", monto: total, referencia: "" }]);
  const [tipoComprobante, setTipoComprobante] = useState("TICKET");
  const [abonaEfectivo, setAbonaEfectivo] = useState(String(total));
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const sumaPagos = round2(pagos.reduce((acc, p) => acc + Number(p.monto || 0), 0));
  const restante = round2(total - sumaPagos);
  const pagoEfectivo = pagos
    .filter((p) => p.metodo_pago === "EFECTIVO")
    .reduce((acc, p) => acc + Number(p.monto || 0), 0);
  const vuelto =
    pagoEfectivo > 0 ? Math.max(0, round2(Number(abonaEfectivo || 0) - pagoEfectivo)) : 0;

  function addSplitPago() {
    if (restante <= 0) return;
    setPagos([
      ...pagos,
      { metodo_pago: "TRANSFERENCIA", monto: restante, referencia: "" },
    ]);
  }

  async function handleConfirm(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (Math.abs(restante) > 0.05) {
      setError("La suma de los pagos debe coincidir con el total a cobrar.");
      return;
    }
    if (
      pagos.some((p) => p.metodo_pago === "CUENTA_CORRIENTE") &&
      !selectedClienteId
    ) {
      setError("Seleccione un cliente para cobrar con Cuenta Corriente.");
      return;
    }

    setSubmitting(true);
    try {
      await onConfirm({
        pagos: pagos.map((p) => ({
          metodo_pago: p.metodo_pago,
          monto: Number(p.monto),
          referencia: p.referencia || undefined,
        })),
        tipo_comprobante: tipoComprobante,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo finalizar la venta.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex justify-between items-center">
          <h2 className="text-lg font-bold text-slate-900">Finalizar Cobro</h2>
          <button onClick={onClose}>
            <X className="w-5 h-5 text-slate-400" />
          </button>
        </div>

        <form onSubmit={handleConfirm} className="p-6 space-y-4">
          {error && (
            <div className="p-3 bg-red-50 border border-red-200 text-red-700 text-sm rounded-lg">
              {error}
            </div>
          )}

          <div className="p-4 rounded-xl bg-slate-900 text-white flex justify-between items-center">
            <span className="text-sm text-slate-300">Total a Cobrar</span>
            <span className="text-3xl font-bold">{formatMoney(total)}</span>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Cliente
              </label>
              <select
                value={selectedClienteId}
                onChange={(e) => onSelectCliente(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
              >
                <option value="">Consumidor Final (Anónimo)</option>
                {clientes.map((c) => (
                  <option key={c.id_cliente} value={c.id_cliente}>
                    {c.nombre}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Comprobante
              </label>
              <select
                value={tipoComprobante}
                onChange={(e) => setTipoComprobante(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
              >
                <option value="TICKET">Ticket Comprobante</option>
                <option value="FACTURA_B">Factura B</option>
                <option value="FACTURA_C">Factura C</option>
                <option value="FACTURA_A">Factura A</option>
              </select>
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex justify-between items-center">
              <label className="text-xs font-semibold text-slate-600">
                Medios de Pago
              </label>
              <button
                type="button"
                onClick={addSplitPago}
                disabled={restante <= 0}
                className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 disabled:text-slate-300"
              >
                <Plus className="w-3.5 h-3.5" />
                Dividir pago
              </button>
            </div>

            {pagos.map((p, idx) => (
              <div key={idx} className="flex gap-2 items-center">
                <select
                  value={p.metodo_pago}
                  onChange={(e) => {
                    const next = [...pagos];
                    next[idx].metodo_pago = e.target.value as MetodoPagoType;
                    setPagos(next);
                  }}
                  className="flex-1 px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
                >
                  {METODOS.map((m) => (
                    <option key={m.value} value={m.value}>
                      {m.label}
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={p.monto}
                  onChange={(e) => {
                    const next = [...pagos];
                    next[idx].monto = Number(e.target.value);
                    setPagos(next);
                  }}
                  className="w-32 px-3 py-2 border border-slate-300 rounded-lg text-sm font-semibold"
                />
                {pagos.length > 1 && (
                  <button
                    type="button"
                    onClick={() => setPagos(pagos.filter((_, i) => i !== idx))}
                    className="p-2 text-red-500 hover:bg-red-50 rounded-lg"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            ))}
          </div>

          {pagoEfectivo > 0 && (
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-between gap-3">
              <div>
                <label className="block text-xs font-semibold text-emerald-800">
                  Paga con Efectivo ($)
                </label>
                <input
                  type="number"
                  step="0.01"
                  value={abonaEfectivo}
                  onChange={(e) => setAbonaEfectivo(e.target.value)}
                  className="mt-1 w-32 px-2.5 py-1 border border-emerald-300 rounded text-sm font-bold bg-white"
                />
              </div>
              <div className="text-right">
                <span className="text-xs text-emerald-700 block">Vuelto</span>
                <span className="text-xl font-bold text-emerald-900">
                  {formatMoney(vuelto)}
                </span>
              </div>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm bg-slate-100 rounded-lg"
            >
              Volver
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2.5 text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-700 disabled:bg-emerald-400 rounded-xl"
            >
              {submitting ? "Procesando..." : "Confirmar Venta"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
