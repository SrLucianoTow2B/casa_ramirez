"use client";

import { useEffect, useState, useCallback } from "react";
import { Wallet, LockOpen, Lock, Printer, Ban } from "lucide-react";
import { formatMoney } from "@/lib/units";
import { TicketModal, type VentaTicketData } from "@/components/pos/TicketModal";

interface CajaResumen {
  cantidad_ventas: number;
  total_vendido: number;
  por_metodo: Record<string, number>;
  por_usuario: Array<{ nombre: string; cantidad: number; total: number }>;
  cobros_fiado_efectivo: number;
  cobros_fiado_otros: number;
  efectivo_esperado: number;
}

interface TurnoAbierto {
  id_turno: number;
  fecha_apertura: string;
  monto_inicial: string;
  usuarioApertura: { nombre: string };
}

interface TurnoHistorial {
  id_turno: number;
  fecha_apertura: string;
  fecha_cierre: string;
  monto_inicial: string;
  monto_esperado_efectivo: string;
  monto_real_efectivo: string;
  diferencia: string;
  usuarioApertura: { nombre: string };
  usuarioCierre: { nombre: string } | null;
  _count: { ventas: number };
}

export default function CajaDiariaPage() {
  const [turnoAbierto, setTurnoAbierto] = useState<TurnoAbierto | null>(null);
  const [resumen, setResumen] = useState<CajaResumen | null>(null);
  const [historial, setHistorial] = useState<TurnoHistorial[]>([]);
  const [ventas, setVentas] = useState<
    Array<VentaTicketData & { estado: string }>
  >([]);
  const [isAdmin, setIsAdmin] = useState(false);

  const [montoInicial, setMontoInicial] = useState("0");
  const [montoReal, setMontoReal] = useState("");
  const [obsCierre, setObsCierre] = useState("");
  const [ticketModal, setTicketModal] = useState<VentaTicketData | null>(null);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    const [cajaRes, ventasRes, meRes] = await Promise.all([
      fetch("/api/caja"),
      fetch("/api/ventas?limit=25"),
      fetch("/api/auth/me"),
    ]);
    const cajaData = await cajaRes.json();
    const ventasData = await ventasRes.json();
    const meData = await meRes.json();

    setTurnoAbierto(cajaData.turnoAbierto || null);
    setResumen(cajaData.resumen || null);
    setHistorial(cajaData.historial || []);
    setVentas(ventasData.ventas || []);
    setIsAdmin(
      meData.user?.rol === "ADMINISTRADOR" || meData.user?.rol === "DUENO"
    );
    if (cajaData.resumen) {
      setMontoReal(String(cajaData.resumen.efectivo_esperado));
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function abrirCaja(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    const res = await fetch("/api/caja", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        accion: "ABRIR",
        monto_inicial: Number(montoInicial || 0),
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "No se pudo abrir la caja.");
      return;
    }
    load();
  }

  async function cerrarCaja(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    const res = await fetch("/api/caja", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        accion: "CERRAR",
        monto_real_efectivo: Number(montoReal || 0),
        observaciones: obsCierre,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "No se pudo cerrar la caja.");
      return;
    }
    setObsCierre("");
    load();
  }

  async function anularVenta(id: number) {
    const motivo = window.prompt("Ingrese el motivo de anulación:");
    if (!motivo) return;
    const res = await fetch(`/api/ventas/${id}/anular`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ motivo }),
    });
    if (res.ok) {
      load();
    } else {
      const data = await res.json();
      alert(data.error || "No se pudo anular.");
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between no-print">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Cierre de Caja Diario
          </h1>
          <p className="text-sm text-slate-500">
            Control de turno, desglose por medio de pago y usuario, y arqueo de efectivo.
          </p>
        </div>
        <button
          onClick={() => window.print()}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-slate-800 text-white text-sm font-semibold rounded-lg"
        >
          <Printer className="w-4 h-4" />
          Imprimir Arqueo
        </button>
      </div>

      {error && (
        <div className="p-3 bg-red-50 border border-red-200 text-red-700 text-sm rounded-lg">
          {error}
        </div>
      )}

      {!turnoAbierto ? (
        <form
          onSubmit={abrirCaja}
          className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm max-w-md space-y-4"
        >
          <div className="flex items-center gap-2 text-slate-800 font-bold">
            <LockOpen className="w-5 h-5 text-blue-600" />
            <h2>Abrir Nuevo Turno de Caja</h2>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Efectivo inicial en caja ($)
            </label>
            <input
              type="number"
              step="0.01"
              min="0"
              value={montoInicial}
              onChange={(e) => setMontoInicial(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-semibold"
            />
          </div>
          <button
            type="submit"
            className="w-full py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold rounded-xl"
          >
            Abrir Caja
          </button>
        </form>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <div className="lg:col-span-2 space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              <div className="bg-white p-4 rounded-xl border border-slate-200">
                <p className="text-xs text-slate-500">Total Vendido Turno</p>
                <p className="text-xl font-bold text-slate-900 mt-1">
                  {formatMoney(resumen?.total_vendido ?? 0)}
                </p>
                <p className="text-xs text-slate-400">
                  {resumen?.cantidad_ventas ?? 0} tickets
                </p>
              </div>
              <div className="bg-white p-4 rounded-xl border border-slate-200">
                <p className="text-xs text-slate-500">Efectivo Esperado</p>
                <p className="text-xl font-bold text-emerald-700 mt-1">
                  {formatMoney(resumen?.efectivo_esperado ?? 0)}
                </p>
                <p className="text-xs text-slate-400">
                  Inicial: {formatMoney(Number(turnoAbierto.monto_inicial))}
                </p>
              </div>
              <div className="bg-white p-4 rounded-xl border border-slate-200">
                <p className="text-xs text-slate-500">Cobros Cuenta Cte.</p>
                <p className="text-xl font-bold text-blue-700 mt-1">
                  {formatMoney(
                    (resumen?.cobros_fiado_efectivo ?? 0) +
                      (resumen?.cobros_fiado_otros ?? 0)
                  )}
                </p>
                <p className="text-xs text-slate-400">
                  Efvo: {formatMoney(resumen?.cobros_fiado_efectivo ?? 0)}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="bg-white p-4 rounded-xl border border-slate-200">
                <h3 className="font-bold text-sm text-slate-800 mb-3">
                  Desglose por Medio de Pago
                </h3>
                <div className="space-y-2 text-sm">
                  {Object.entries(resumen?.por_metodo || {}).map(([m, val]) => (
                    <div key={m} className="flex justify-between">
                      <span className="text-slate-600">{m.replace("_", " ")}</span>
                      <span className="font-semibold">{formatMoney(val)}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="bg-white p-4 rounded-xl border border-slate-200">
                <h3 className="font-bold text-sm text-slate-800 mb-3">
                  Ventas por Usuario
                </h3>
                <div className="space-y-2 text-sm">
                  {(resumen?.por_usuario || []).length === 0 ? (
                    <p className="text-xs text-slate-400">Sin ventas en este turno.</p>
                  ) : (
                    resumen?.por_usuario.map((u) => (
                      <div key={u.nombre} className="flex justify-between">
                        <span className="text-slate-600">
                          {u.nombre} ({u.cantidad})
                        </span>
                        <span className="font-semibold">{formatMoney(u.total)}</span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          </div>

          <form
            onSubmit={cerrarCaja}
            className="no-print bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-4"
          >
            <div className="flex items-center gap-2 font-bold text-slate-900">
              <Lock className="w-4 h-4 text-red-600" />
              <h2>Cerrar Turno #{turnoAbierto.id_turno}</h2>
            </div>
            <p className="text-xs text-slate-500">
              Abierto por {turnoAbierto.usuarioApertura.nombre} el{" "}
              {new Date(turnoAbierto.fecha_apertura).toLocaleString("es-AR")}
            </p>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Efectivo contado en caja ($)
              </label>
              <input
                type="number"
                step="0.01"
                value={montoReal}
                onChange={(e) => setMontoReal(e.target.value)}
                required
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-bold"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Observaciones
              </label>
              <textarea
                rows={2}
                value={obsCierre}
                onChange={(e) => setObsCierre(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              />
            </div>
            <button
              type="submit"
              className="w-full py-2.5 bg-red-600 hover:bg-red-700 text-white text-sm font-semibold rounded-xl"
            >
              Cerrar Caja y Guardar Arqueo
            </button>
          </form>
        </div>
      )}

      {/* Ventas recientes */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-sm">
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center gap-2 font-bold text-slate-800">
          <Wallet className="w-4 h-4 text-blue-600" />
          Últimas Ventas Registradas
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-xs font-semibold text-slate-600 uppercase">
              <tr>
                <th className="px-4 py-2.5">Ticket</th>
                <th className="px-4 py-2.5">Fecha</th>
                <th className="px-4 py-2.5">Cajero</th>
                <th className="px-4 py-2.5">Pagos</th>
                <th className="px-4 py-2.5 text-right">Total</th>
                <th className="px-4 py-2.5 text-right no-print">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {ventas.map((v) => (
                <tr
                  key={v.id_venta}
                  className={v.estado === "ANULADA" ? "opacity-50 bg-red-50/40" : ""}
                >
                  <td className="px-4 py-2.5 font-mono text-xs font-semibold">
                    {v.numero_ticket}{" "}
                    {v.estado === "ANULADA" && (
                      <span className="text-red-600 font-bold">(ANULADA)</span>
                    )}
                  </td>
                  <td className="px-4 py-2.5 text-xs text-slate-500">
                    {new Date(v.fecha).toLocaleString("es-AR")}
                  </td>
                  <td className="px-4 py-2.5 text-xs">{v.usuario.nombre}</td>
                  <td className="px-4 py-2.5 text-xs">
                    {v.pagos.map((p) => p.metodo_pago).join(", ")}
                  </td>
                  <td className="px-4 py-2.5 text-right font-bold">
                    {formatMoney(Number(v.total))}
                  </td>
                  <td className="px-4 py-2.5 text-right space-x-2 no-print">
                    <button
                      onClick={() => setTicketModal(v)}
                      className="text-xs font-medium text-blue-600 hover:underline"
                    >
                      Ticket
                    </button>
                    {isAdmin && v.estado === "COMPLETADA" && (
                      <button
                        onClick={() => anularVenta(v.id_venta)}
                        className="inline-flex items-center gap-0.5 text-xs font-medium text-red-600 hover:underline"
                      >
                        <Ban className="w-3 h-3" />
                        Anular
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Historial de cierres */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-sm">
        <div className="px-5 py-3.5 border-b border-slate-200 font-bold text-slate-800">
          Historial de Cierres de Caja
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-xs font-semibold text-slate-600 uppercase">
              <tr>
                <th className="px-4 py-2.5">Turno</th>
                <th className="px-4 py-2.5">Cierre</th>
                <th className="px-4 py-2.5">Responsable</th>
                <th className="px-4 py-2.5 text-right">Esperado</th>
                <th className="px-4 py-2.5 text-right">Real</th>
                <th className="px-4 py-2.5 text-right">Diferencia</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {historial.map((h) => {
                const dif = Number(h.diferencia || 0);
                return (
                  <tr key={h.id_turno}>
                    <td className="px-4 py-2.5 font-mono text-xs">
                      #{h.id_turno} ({h._count.ventas} vtas)
                    </td>
                    <td className="px-4 py-2.5 text-xs text-slate-500">
                      {new Date(h.fecha_cierre).toLocaleString("es-AR")}
                    </td>
                    <td className="px-4 py-2.5 text-xs">
                      {h.usuarioCierre?.nombre || h.usuarioApertura.nombre}
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      {formatMoney(Number(h.monto_esperado_efectivo || 0))}
                    </td>
                    <td className="px-4 py-2.5 text-right font-semibold">
                      {formatMoney(Number(h.monto_real_efectivo || 0))}
                    </td>
                    <td
                      className={`px-4 py-2.5 text-right font-bold ${
                        dif < 0
                          ? "text-red-600"
                          : dif > 0
                          ? "text-emerald-600"
                          : "text-slate-600"
                      }`}
                    >
                      {formatMoney(dif)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {ticketModal && (
        <TicketModal venta={ticketModal} onClose={() => setTicketModal(null)} />
      )}
    </div>
  );
}
