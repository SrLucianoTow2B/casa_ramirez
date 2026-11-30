"use client";

import { useEffect, useState } from "react";
import { Download, Printer, AlertTriangle, MessageCircle } from "lucide-react";
import { RubroBadge } from "@/components/RubroBadge";
import { formatQty } from "@/lib/units";

interface GrupoReposicion {
  id_proveedor: number | null;
  razon_social: string;
  telefono: string | null;
  whatsapp: string | null;
  contacto: string | null;
  productos: Array<{
    id_producto: number;
    codigo_barra: string | null;
    nombre: string;
    rubro: string;
    unidad_base: string;
    stock_actual: number;
    stock_minimo: number;
    faltante_sugerido: number;
  }>;
}

export default function ReposicionPage() {
  const [grupos, setGrupos] = useState<GrupoReposicion[]>([]);
  const [totalFaltantes, setTotalFaltantes] = useState(0);
  const [rubro, setRubro] = useState("");

  useEffect(() => {
    const params = new URLSearchParams();
    if (rubro) params.set("rubro", rubro);
    fetch(`/api/stock/reposicion?${params.toString()}`)
      .then((r) => r.json())
      .then((d) => {
        setGrupos(d.grupos || []);
        setTotalFaltantes(d.total_faltantes || 0);
      });
  }, [rubro]);

  function buildWhatsAppHref(g: GrupoReposicion) {
    const num = (g.whatsapp || g.telefono || "").replace(/\D/g, "");
    const lines = g.productos.map(
      (p) => `- ${p.nombre}: ${p.faltante_sugerido} ${p.unidad_base}`
    );
    const text = encodeURIComponent(
      `Hola ${g.contacto || g.razon_social}, te paso pedido de Casa Ramirez:\n${lines.join(
        "\n"
      )}`
    );
    return `https://wa.me/${num}?text=${text}`;
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 no-print">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Lista de Reposición (Faltantes)
          </h1>
          <p className="text-sm text-slate-500">
            Artículos con stock actual igual o inferior al mínimo, agrupados por proveedor ({totalFaltantes} alertas).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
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

          <a
            href={`/api/stock/reposicion?format=csv${rubro ? `&rubro=${rubro}` : ""}`}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold rounded-lg"
          >
            <Download className="w-4 h-4" />
            Exportar Excel/CSV
          </a>

          <button
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-slate-800 hover:bg-slate-900 text-white text-sm font-semibold rounded-lg"
          >
            <Printer className="w-4 h-4" />
            Imprimir / PDF
          </button>
        </div>
      </div>

      {grupos.length === 0 ? (
        <div className="bg-white rounded-xl border border-slate-200 p-10 text-center text-slate-500">
          ¡Excelente! No hay productos por debajo del stock mínimo.
        </div>
      ) : (
        <div className="space-y-4">
          {grupos.map((g) => (
            <div
              key={g.id_proveedor ?? "sin"}
              className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-sm"
            >
              <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-bold text-slate-900">{g.razon_social}</h2>
                  <p className="text-xs text-slate-500">
                    {g.contacto ? `Contacto: ${g.contacto} · ` : ""}
                    {g.whatsapp || g.telefono || "Sin teléfono cargado"}
                  </p>
                </div>
                {(g.whatsapp || g.telefono) && (
                  <a
                    href={buildWhatsAppHref(g)}
                    target="_blank"
                    rel="noreferrer"
                    className="no-print inline-flex items-center gap-1.5 px-3 py-1.5 bg-green-600 hover:bg-green-700 text-white text-xs font-semibold rounded-lg"
                  >
                    <MessageCircle className="w-3.5 h-3.5" />
                    Enviar pedido WhatsApp
                  </a>
                )}
              </div>

              <table className="w-full text-sm text-left">
                <thead className="text-xs font-semibold text-slate-500 uppercase border-b border-slate-100">
                  <tr>
                    <th className="px-5 py-2.5">Producto</th>
                    <th className="px-5 py-2.5">Rubro</th>
                    <th className="px-5 py-2.5 text-right">Stock Actual</th>
                    <th className="px-5 py-2.5 text-right">Stock Mínimo</th>
                    <th className="px-5 py-2.5 text-right">Pedido Sugerido</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {g.productos.map((p) => (
                    <tr key={p.id_producto}>
                      <td className="px-5 py-2.5 font-medium text-slate-900">
                        {p.nombre}
                      </td>
                      <td className="px-5 py-2.5">
                        <RubroBadge rubro={p.rubro} />
                      </td>
                      <td className="px-5 py-2.5 text-right font-semibold text-red-600">
                        <span className="inline-flex items-center gap-1">
                          <AlertTriangle className="w-3.5 h-3.5" />
                          {formatQty(p.stock_actual, p.unidad_base)}
                        </span>
                      </td>
                      <td className="px-5 py-2.5 text-right text-slate-600">
                        {formatQty(p.stock_minimo, p.unidad_base)}
                      </td>
                      <td className="px-5 py-2.5 text-right font-bold text-blue-700">
                        +{formatQty(p.faltante_sugerido, p.unidad_base)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
