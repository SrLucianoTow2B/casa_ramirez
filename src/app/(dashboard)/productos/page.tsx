"use client";

import { useEffect, useState, useCallback } from "react";
import { Plus, Search, Pencil, AlertTriangle, Package } from "lucide-react";
import type { ProductDTO, RubroType } from "@/types";
import { RubroBadge } from "@/components/RubroBadge";
import { formatMoney, formatQty } from "@/lib/units";
import { ProductFormModal } from "@/components/productos/ProductFormModal";

export default function ProductosPage() {
  const [productos, setProductos] = useState<ProductDTO[]>([]);
  const [proveedores, setProveedores] = useState<Array<{ id_proveedor: number; razon_social: string }>>([]);
  const [categorias, setCategorias] = useState<Array<{ id_categoria: number; rubro: RubroType; nombre: string }>>([]);
  const [isAdmin, setIsAdmin] = useState(false);
  const [q, setQ] = useState("");
  const [rubro, setRubro] = useState("");
  const [loading, setLoading] = useState(true);
  const [modalProduct, setModalProduct] = useState<ProductDTO | null | undefined>(
    undefined
  );

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (q) params.set("q", q);
      if (rubro) params.set("rubro", rubro);

      const [prodRes, provRes, catRes, meRes] = await Promise.all([
        fetch(`/api/productos?${params.toString()}`),
        fetch("/api/proveedores"),
        fetch("/api/categorias"),
        fetch("/api/auth/me"),
      ]);
      const prodData = await prodRes.json();
      const provData = await provRes.json();
      const catData = await catRes.json();
      const meData = await meRes.json();

      setProductos(prodData.productos || []);
      setProveedores(provData.proveedores || []);
      setCategorias(catData.categorias || []);
      setIsAdmin(
        meData.user?.rol === "ADMINISTRADOR" || meData.user?.rol === "DUENO"
      );
    } finally {
      setLoading(false);
    }
  }, [q, rubro]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Catálogo de Productos</h1>
          <p className="text-sm text-slate-500">
            Gestión de artículos, unidades de medida, fraccionamiento y bultos cerrados.
          </p>
        </div>
        {isAdmin && (
          <button
            onClick={() => setModalProduct(null)}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold rounded-xl shadow-sm"
          >
            <Plus className="w-4 h-4" />
            Nuevo Producto
          </button>
        )}
      </div>

      <div className="bg-white p-4 rounded-xl border border-slate-200 flex flex-wrap gap-3 items-center">
        <div className="relative flex-1 min-w-[240px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
          <input
            type="text"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Buscar por nombre, código de barras o SKU..."
            className="w-full pl-9 pr-3 py-2 border border-slate-300 rounded-lg text-sm"
          />
        </div>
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

      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600 uppercase">
              <tr>
                <th className="px-4 py-3">Código / Producto</th>
                <th className="px-4 py-3">Rubro</th>
                <th className="px-4 py-3">Unidad / Bulto</th>
                <th className="px-4 py-3 text-right">Stock</th>
                {isAdmin && <th className="px-4 py-3 text-right">Costo</th>}
                <th className="px-4 py-3 text-right">Precio Venta</th>
                {isAdmin && <th className="px-4 py-3 text-right">Acciones</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-slate-400">
                    Cargando productos...
                  </td>
                </tr>
              ) : productos.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-slate-400">
                    No se encontraron productos.
                  </td>
                </tr>
              ) : (
                productos.map((p) => {
                  const bajoStock = p.stock_actual <= p.stock_minimo;
                  return (
                    <tr key={p.id_producto} className="hover:bg-slate-50/80">
                      <td className="px-4 py-3">
                        <div className="font-semibold text-slate-900">{p.nombre}</div>
                        <div className="text-xs text-slate-500 font-mono">
                          {p.codigo_barra || p.sku || "Sin código"}
                          {p.proveedor_nombre ? ` · ${p.proveedor_nombre}` : ""}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <RubroBadge rubro={p.rubro} />
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600">
                        <div className="font-medium text-slate-800">
                          Base: {p.unidad_base}
                          {p.permite_fraccion && (
                            <span className="ml-1.5 px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200">
                              Fraccionable
                            </span>
                          )}
                        </div>
                        {p.unidades_por_bulto > 1 && (
                          <div className="text-slate-500 mt-0.5">
                            {p.unidad_compra} x {p.unidades_por_bulto} {p.unidad_base}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div
                          className={`inline-flex items-center gap-1 font-semibold ${
                            bajoStock ? "text-red-600" : "text-slate-900"
                          }`}
                        >
                          {bajoStock && <AlertTriangle className="w-3.5 h-3.5" />}
                          {formatQty(p.stock_actual, p.unidad_base)}
                        </div>
                        {p.unidades_por_bulto > 1 && (
                          <div className="text-[11px] text-slate-500 flex items-center justify-end gap-1">
                            <Package className="w-3 h-3" />
                            {p.stock_bultos_cerrados} cerr. + {formatQty(p.stock_suelto)} suelto
                          </div>
                        )}
                      </td>
                      {isAdmin && (
                        <td className="px-4 py-3 text-right text-slate-600">
                          {formatMoney(p.precio_costo)}
                        </td>
                      )}
                      <td className="px-4 py-3 text-right font-bold text-slate-900">
                        {formatMoney(p.precio_venta)}
                        <span className="text-xs font-normal text-slate-400">
                          /{p.unidad_base}
                        </span>
                      </td>
                      {isAdmin && (
                        <td className="px-4 py-3 text-right">
                          <button
                            onClick={() => setModalProduct(p)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                            Editar
                          </button>
                        </td>
                      )}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {modalProduct !== undefined && (
        <ProductFormModal
          product={modalProduct}
          proveedores={proveedores}
          categorias={categorias}
          onClose={() => setModalProduct(undefined)}
          onSaved={() => {
            setModalProduct(undefined);
            loadData();
          }}
        />
      )}
    </div>
  );
}
