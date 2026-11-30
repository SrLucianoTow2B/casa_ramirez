"use client";

import { useEffect, useState } from "react";
import { Plus, DollarSign, X } from "lucide-react";
import { formatMoney } from "@/lib/units";

interface ClienteRow {
  id_cliente: number;
  nombre: string;
  telefono: string | null;
  cuit_cuil: string | null;
  condicion_iva: string;
  saldo_fiado: string;
  limite_credito: string | null;
}

export default function ClientesPage() {
  const [clientes, setClientes] = useState<ClienteRow[]>([]);
  const [showNew, setShowNew] = useState(false);
  const [cobroCliente, setCobroCliente] = useState<ClienteRow | null>(null);
  const [montoCobro, setMontoCobro] = useState("");
  const [metodoCobro, setMetodoCobro] = useState("EFECTIVO");
  const [form, setForm] = useState({
    nombre: "",
    telefono: "",
    cuit_cuil: "",
    condicion_iva: "CONSUMIDOR_FINAL",
    limite_credito: "",
  });

  async function load() {
    const res = await fetch("/api/clientes");
    const data = await res.json();
    setClientes(data.clientes || []);
  }

  useEffect(() => {
    load();
  }, []);

  async function createCliente(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/clientes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    if (res.ok) {
      setShowNew(false);
      setForm({
        nombre: "",
        telefono: "",
        cuit_cuil: "",
        condicion_iva: "CONSUMIDOR_FINAL",
        limite_credito: "",
      });
      load();
    }
  }

  async function submitCobro(e: React.FormEvent) {
    e.preventDefault();
    if (!cobroCliente) return;
    const res = await fetch("/api/clientes/cobros", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id_cliente: cobroCliente.id_cliente,
        monto: Number(montoCobro),
        metodo_pago: metodoCobro,
      }),
    });
    if (res.ok) {
      setCobroCliente(null);
      setMontoCobro("");
      load();
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Clientes y Cuenta Corriente
          </h1>
          <p className="text-sm text-slate-500">
            Administración de clientes, saldos en cuenta corriente (fiado) y cobros parciales/totales.
          </p>
        </div>
        <button
          onClick={() => setShowNew(true)}
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold rounded-xl"
        >
          <Plus className="w-4 h-4" />
          Nuevo Cliente
        </button>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-sm">
        <table className="w-full text-sm text-left">
          <thead className="bg-slate-50 text-xs font-semibold text-slate-600 uppercase border-b border-slate-200">
            <tr>
              <th className="px-4 py-3">Cliente</th>
              <th className="px-4 py-3">CUIT / IVA</th>
              <th className="px-4 py-3">Teléfono</th>
              <th className="px-4 py-3 text-right">Saldo Deudor</th>
              <th className="px-4 py-3 text-right">Acciones</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {clientes.map((c) => {
              const saldo = Number(c.saldo_fiado);
              return (
                <tr key={c.id_cliente}>
                  <td className="px-4 py-3 font-semibold text-slate-900">
                    {c.nombre}
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600">
                    {c.cuit_cuil || "-"} · {c.condicion_iva.replace("_", " ")}
                  </td>
                  <td className="px-4 py-3 text-slate-600">
                    {c.telefono || "-"}
                  </td>
                  <td
                    className={`px-4 py-3 text-right font-bold ${
                      saldo > 0 ? "text-red-600" : "text-emerald-600"
                    }`}
                  >
                    {formatMoney(saldo)}
                  </td>
                  <td className="px-4 py-3 text-right">
                    {saldo > 0 && (
                      <button
                        onClick={() => {
                          setCobroCliente(c);
                          setMontoCobro(String(saldo));
                        }}
                        className="inline-flex items-center gap-1 px-3 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-xs font-semibold rounded-lg"
                      >
                        <DollarSign className="w-3.5 h-3.5" />
                        Registrar Cobro
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {showNew && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex justify-between items-center">
              <h2 className="font-bold">Nuevo Cliente</h2>
              <button onClick={() => setShowNew(false)}>
                <X className="w-5 h-5 text-slate-400" />
              </button>
            </div>
            <form onSubmit={createCliente} className="p-6 space-y-3">
              <input
                type="text"
                placeholder="Nombre / Razón social *"
                value={form.nombre}
                onChange={(e) => setForm({ ...form, nombre: e.target.value })}
                required
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              />
              <input
                type="text"
                placeholder="Teléfono"
                value={form.telefono}
                onChange={(e) => setForm({ ...form, telefono: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              />
              <input
                type="text"
                placeholder="CUIT / CUIL"
                value={form.cuit_cuil}
                onChange={(e) => setForm({ ...form, cuit_cuil: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              />
              <select
                value={form.condicion_iva}
                onChange={(e) =>
                  setForm({ ...form, condicion_iva: e.target.value })
                }
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
              >
                <option value="CONSUMIDOR_FINAL">Consumidor Final</option>
                <option value="RESPONSABLE_INSCRIPTO">Responsable Inscripto</option>
                <option value="MONOTRIBUTO">Monotributo</option>
                <option value="EXENTO">Exento</option>
              </select>
              <input
                type="number"
                step="0.01"
                placeholder="Límite de crédito (opcional)"
                value={form.limite_credito}
                onChange={(e) =>
                  setForm({ ...form, limite_credito: e.target.value })
                }
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              />
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowNew(false)}
                  className="px-4 py-2 text-sm bg-slate-100 rounded-lg"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-sm font-semibold text-white bg-blue-600 rounded-lg"
                >
                  Guardar
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {cobroCliente && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-sm overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex justify-between items-center">
              <h2 className="font-bold text-sm">
                Cobro Cuenta Corriente · {cobroCliente.nombre}
              </h2>
              <button onClick={() => setCobroCliente(null)}>
                <X className="w-5 h-5 text-slate-400" />
              </button>
            </div>
            <form onSubmit={submitCobro} className="p-5 space-y-3">
              <p className="text-xs text-slate-600">
                Saldo pendiente:{" "}
                <strong className="text-red-600">
                  {formatMoney(Number(cobroCliente.saldo_fiado))}
                </strong>
              </p>
              <input
                type="number"
                step="0.01"
                min="0.01"
                value={montoCobro}
                onChange={(e) => setMontoCobro(e.target.value)}
                required
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-bold"
              />
              <select
                value={metodoCobro}
                onChange={(e) => setMetodoCobro(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
              >
                <option value="EFECTIVO">Efectivo</option>
                <option value="TRANSFERENCIA">Transferencia</option>
                <option value="DEBITO">Débito</option>
                <option value="CREDITO">Crédito</option>
              </select>
              <button
                type="submit"
                className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold rounded-lg"
              >
                Confirmar Cobro
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
