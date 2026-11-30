"use client";

import { useEffect, useState, useCallback } from "react";
import { Download, Printer } from "lucide-react";
import { RubroBadge } from "@/components/RubroBadge";
import { formatMoney, formatQty } from "@/lib/units";

interface ReporteData {
  resumen: {
    ingresos_totales: number;
    costo_total: number;
    ganancia_neta: number;
    margen_promedio: number;
  };
  por_rubro: Array<{
    rubro: string;
    ventas: number;
    costo: number;
    ganancia: number;
  }>;
  ranking: Array<{
    id_producto: number;
    nombre: string;
    rubro: string;
    unidad_base: string;
    cantidad_base_vendida: number;
    ingresos: number;
    costo: number;
    ganancia: number;
  }>;
}

export default function RentabilidadPage() {
  const today = new Date().toISOString().slice(0, 10);
  const firstDay = `${today.slice(0, 8)}01`;

  const [desde, setDesde] = useState(firstDay);
  const [hasta, setHasta] = useState(today);
  const [rubro, setRubro] = useState("");
  const [data, setData] = useState<ReporteData | null>(null);

  const load = useCallback(async () => {
    const params = new URLSearchParams({ desde, hasta });
    if (rubro) params.set("rubro", rubro);
    const res = await fetch(`/api/reportes/rentabilidad?${params.toString()}`);
    if (res.ok) {
      setData(await res.json());
    }
  }, [desde, hasta, rubro]);

  useEffect(() => {
    load();
  }, [load]);

  const exportParams = new URLSearchParams({ desde, hasta, format: "csv" });
  if (rubro) exportParams.set("rubro", rubro);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 no-print">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Rentabilidad, Ventas y Ranking
          </h1>
          <p className="text-sm text-slate-500">
            Análisis por período y rubro con ganancia neta sobre costo histórico.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <a
            href={`/api/reportes/rentabilidad?${exportParams.toString()}`}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold rounded-lg"
          >
            <Download className="w-4 h-4" />
            Exportar Excel/CSV
          </a>
          <button
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-slate-800 text-white text-sm font-semibold rounded-lg"
          >
            <Printer className="w-4 h-4" />
            Imprimir / PDF
          </button>
        </div>
      </div>

      <div className="bg-white p-4 rounded-xl border border-slate-200 flex flex-wrap gap-3 items-end no-print">
        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1">
            Desde
          </label>
          <input
            type="date"
            value={desde}
            onChange={(e) => setDesde(e.target.value)}
            className="px-3 py-2 border border-slate-300 rounded-lg text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1">
            Hasta
          </label>
          <input
            type="date"
            value={hasta}
            onChange={(e) => setHasta(e.target.value)}
            className="px-3 py-2 border border-slate-300 rounded-lg text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1">
            Rubro
          </label>
          <select
            value={rubro}
            onChange={(e) => setRubro(e.target.value)}
            className="px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
          >
            <option value="">Todos los rubros</option>
            <option value="LIMPIEZA">Limpieza</option>
            <option value="FERRETERIA">Ferretería</option>
            <option value="LIBRERIA">Librería</option>
          </select>
        </div>
      </div>

      {data && (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white p-4 rounded-xl border border-slate-200">
              <p className="text-xs text-slate-500">Ventas Totales</p>
              <p className="text-2xl font-bold text-slate-900 mt-1">
                {formatMoney(data.resumen.ingresos_totales)}
              </p>
            </div>
            <div className="bg-white p-4 rounded-xl border border-slate-200">
              <p className="text-xs text-slate-500">Costo Mercadería</p>
              <p className="text-2xl font-bold text-slate-700 mt-1">
                {formatMoney(data.resumen.costo_total)}
              </p>
            </div>
            <div className="bg-white p-4 rounded-xl border border-slate-200">
              <p className="text-xs text-slate-500">Ganancia Neta</p>
              <p className="text-2xl font-bold text-emerald-700 mt-1">
                {formatMoney(data.resumen.ganancia_neta)}
              </p>
            </div>
            <div className="bg-white p-4 rounded-xl border border-slate-200">
              <p className="text-xs text-slate-500">Margen Promedio</p>
              <p className="text-2xl font-bold text-blue-700 mt-1">
                {data.resumen.margen_promedio.toFixed(1)}%
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {data.por_rubro.map((r) => (
              <div
                key={r.rubro}
                className="bg-white p-4 rounded-xl border border-slate-200 space-y-2"
              >
                <RubroBadge rubro={r.rubro} />
                <div className="flex justify-between text-sm">
                  <span className="text-slate-500">Facturado:</span>
                  <span className="font-bold">{formatMoney(r.ventas)}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-slate-500">Ganancia Neta:</span>
                  <span className="font-bold text-emerald-700">
                    {formatMoney(r.ganancia)}
                  </span>
                </div>
              </div>
            ))}
          </div>

          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-sm">
            <div className="px-5 py-3.5 border-b border-slate-200 font-bold text-slate-800">
              Ranking de Productos Más Vendidos
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 text-xs font-semibold text-slate-600 uppercase">
                  <tr>
                    <th className="px-4 py-2.5">#</th>
                    <th className="px-4 py-2.5">Producto</th>
                    <th className="px-4 py-2.5">Rubro</th>
                    <th className="px-4 py-2.5 text-right">Cantidad</th>
                    <th className="px-4 py-2.5 text-right">Ingresos</th>
                    <th className="px-4 py-2.5 text-right">Ganancia Neta</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.ranking.length === 0 ? (
                    <tr>
                      <td
                        colSpan={6}
                        className="px-4 py-8 text-center text-slate-400"
                      >
                        Sin ventas registradas en el período seleccionado.
                      </td>
                    </tr>
                  ) : (
                    data.ranking.map((item, idx) => (
                      <tr key={item.id_producto}>
                        <td className="px-4 py-2.5 font-mono text-xs text-slate-500">
                          {idx + 1}
                        </td>
                        <td className="px-4 py-2.5 font-semibold">
                          {item.nombre}
                        </td>
                        <td className="px-4 py-2.5">
                          <RubroBadge rubro={item.rubro} />
                        </td>
                        <td className="px-4 py-2.5 text-right">
                          {formatQty(item.cantidad_base_vendida, item.unidad_base)}
                        </td>
                        <td className="px-4 py-2.5 text-right font-semibold">
                          {formatMoney(item.ingresos)}
                        </td>
                        <td className="px-4 py-2.5 text-right font-bold text-emerald-700">
                          {formatMoney(item.ganancia)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
