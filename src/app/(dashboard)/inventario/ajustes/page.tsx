"use client";

import { useEffect, useState } from "react";
import type { ProductDTO } from "@/types";
import { formatQty } from "@/lib/units";

interface MovimientoRow {
  id_movimiento: number;
  fecha: string;
  tipo: string;
  cantidad_delta: string;
  stock_anterior: string;
  stock_nuevo: string;
  motivo: string | null;
  producto: { nombre: string; unidad_base: string };
  usuario: { nombre: string };
}

export default function AjustesStockPage() {
  const [productos, setProductos] = useState<ProductDTO[]>([]);
  const [movimientos, setMovimientos] = useState<MovimientoRow[]>([]);
  const [idProducto, setIdProducto] = useState("");
  const [tipo, setTipo] = useState("AJUSTE_MERMA");
  const [cantidad, setCantidad] = useState("1");
  const [motivo, setMotivo] = useState("");
  const [error, setError] = useState("");
  const [okMsg, setOkMsg] = useState("");

  async function load() {
    const [prodRes, movRes] = await Promise.all([
      fetch("/api/productos"),
      fetch("/api/stock/ajustes"),
    ]);
    const prodData = await prodRes.json();
    const movData = await movRes.json();
    setProductos(prodData.productos || []);
    setMovimientos(movData.movimientos || []);
  }

  useEffect(() => {
    load();
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setOkMsg("");
    const res = await fetch("/api/stock/ajustes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id_producto: Number(idProducto),
        tipo,
        cantidad: Number(cantidad),
        motivo,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Error al registrar ajuste.");
      return;
    }
    setOkMsg("Ajuste registrado en el Kardex.");
    setMotivo("");
    load();
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">
          Ajustes de Stock y Kardex
        </h1>
        <p className="text-sm text-slate-500">
          Registro de mermas, roturas, consumo interno, apertura de bultos y trazabilidad completa.
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="bg-white p-5 rounded-xl border border-slate-200 space-y-4 shadow-sm"
      >
        <h2 className="font-bold text-slate-800">Registrar Ajuste Manual</h2>
        {error && (
          <div className="p-3 bg-red-50 border border-red-200 text-red-700 text-sm rounded-lg">
            {error}
          </div>
        )}
        {okMsg && (
          <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-700 text-sm rounded-lg">
            {okMsg}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
          <div className="md:col-span-2">
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Producto *
            </label>
            <select
              value={idProducto}
              onChange={(e) => setIdProducto(e.target.value)}
              required
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
            >
              <option value="">Seleccionar producto...</option>
              {productos.map((p) => (
                <option key={p.id_producto} value={p.id_producto}>
                  {p.nombre} (Stock: {p.stock_actual} {p.unidad_base})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Tipo de Movimiento
            </label>
            <select
              value={tipo}
              onChange={(e) => setTipo(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
            >
              <option value="AJUSTE_MERMA">Merma / Vencimiento (-)</option>
              <option value="AJUSTE_ROTURA">Rotura / Daño (-)</option>
              <option value="CONSUMO_INTERNO">Consumo Interno (-)</option>
              <option value="AJUSTE_CONTEO">Conteo Físico (Fijar stock)</option>
              <option value="APERTURA_BULTO">Abrir Pack/Caja cerrada</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Cantidad
            </label>
            <input
              type="number"
              step="0.001"
              min="0"
              value={cantidad}
              onChange={(e) => setCantidad(e.target.value)}
              required
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
            />
          </div>
        </div>

        <div className="flex flex-wrap gap-3 items-end">
          <div className="flex-1 min-w-[250px]">
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Motivo obligatorio *
            </label>
            <input
              type="text"
              value={motivo}
              onChange={(e) => setMotivo(e.target.value)}
              placeholder="Ej: Bidón pinchado en depósito / Uso para limpieza del local"
              required
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
            />
          </div>
          <button
            type="submit"
            className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold rounded-lg"
          >
            Guardar Ajuste
          </button>
        </div>
      </form>

      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-sm">
        <div className="px-5 py-3.5 border-b border-slate-200 font-bold text-slate-800">
          Historial de Movimientos (Kardex)
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-xs font-semibold text-slate-600 uppercase">
              <tr>
                <th className="px-4 py-2.5">Fecha</th>
                <th className="px-4 py-2.5">Producto</th>
                <th className="px-4 py-2.5">Tipo</th>
                <th className="px-4 py-2.5 text-right">Delta</th>
                <th className="px-4 py-2.5 text-right">Stock Final</th>
                <th className="px-4 py-2.5">Motivo</th>
                <th className="px-4 py-2.5">Usuario</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {movimientos.map((m) => {
                const delta = Number(m.cantidad_delta);
                return (
                  <tr key={m.id_movimiento}>
                    <td className="px-4 py-2.5 text-xs text-slate-500">
                      {new Date(m.fecha).toLocaleString("es-AR")}
                    </td>
                    <td className="px-4 py-2.5 font-medium">{m.producto.nombre}</td>
                    <td className="px-4 py-2.5 text-xs font-mono">{m.tipo}</td>
                    <td
                      className={`px-4 py-2.5 text-right font-semibold ${
                        delta > 0
                          ? "text-emerald-600"
                          : delta < 0
                          ? "text-red-600"
                          : "text-slate-500"
                      }`}
                    >
                      {delta > 0 ? `+${delta}` : delta} {m.producto.unidad_base}
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      {formatQty(Number(m.stock_nuevo), m.producto.unidad_base)}
                    </td>
                    <td className="px-4 py-2.5 text-xs text-slate-600">
                      {m.motivo || "-"}
                    </td>
                    <td className="px-4 py-2.5 text-xs text-slate-600">
                      {m.usuario.nombre}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
