"use client";

import { useState } from "react";
import { X } from "lucide-react";
import type { ProductDTO, RubroType, UnidadBaseType, UnidadCompraType } from "@/types";

interface ProveedorOption {
  id_proveedor: number;
  razon_social: string;
}

interface CategoriaOption {
  id_categoria: number;
  rubro: RubroType;
  nombre: string;
}

interface Props {
  product: ProductDTO | null;
  proveedores: ProveedorOption[];
  categorias: CategoriaOption[];
  onClose: () => void;
  onSaved: () => void;
}

export function ProductFormModal({
  product,
  proveedores,
  categorias,
  onClose,
  onSaved,
}: Props) {
  const isEdit = Boolean(product);
  const [nombre, setNombre] = useState(product?.nombre || "");
  const [codigoBarra, setCodigoBarra] = useState(product?.codigo_barra || "");
  const [sku, setSku] = useState(product?.sku || "");
  const [rubro, setRubro] = useState<RubroType>(product?.rubro || "LIMPIEZA");
  const [idCategoria, setIdCategoria] = useState(
    product?.id_categoria ? String(product.id_categoria) : ""
  );
  const [idProveedor, setIdProveedor] = useState(
    product?.id_proveedor ? String(product.id_proveedor) : ""
  );
  const [unidadBase, setUnidadBase] = useState<UnidadBaseType>(
    product?.unidad_base || "UN"
  );
  const [permiteFraccion, setPermiteFraccion] = useState(
    product?.permite_fraccion ?? false
  );
  const [unidadCompra, setUnidadCompra] = useState<UnidadCompraType>(
    product?.unidad_compra || "UN"
  );
  const [unidadesPorBulto, setUnidadesPorBulto] = useState(
    String(product?.unidades_por_bulto ?? 1)
  );
  const [stockBultos, setStockBultos] = useState(
    String(product?.stock_bultos_cerrados ?? 0)
  );
  const [stockSuelto, setStockSuelto] = useState(
    String(product?.stock_suelto ?? 0)
  );
  const [stockMinimo, setStockMinimo] = useState(
    String(product?.stock_minimo ?? 5)
  );
  const [precioCosto, setPrecioCosto] = useState(
    String(product?.precio_costo ?? 0)
  );
  const [margen, setMargen] = useState(
    product?.margen_ganancia !== null && product?.margen_ganancia !== undefined
      ? String(product.margen_ganancia)
      : "50"
  );
  const [precioVenta, setPrecioVenta] = useState(
    String(product?.precio_venta ?? 0)
  );
  const [precioBulto, setPrecioBulto] = useState(
    product?.precio_bulto !== null && product?.precio_bulto !== undefined
      ? String(product.precio_bulto)
      : ""
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  function recalcVenta(costoStr: string, margenStr: string) {
    const c = Number(costoStr);
    const m = Number(margenStr);
    if (Number.isFinite(c) && Number.isFinite(m) && margenStr !== "") {
      setPrecioVenta((c * (1 + m / 100)).toFixed(2));
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setSaving(true);
    try {
      const payload = {
        nombre,
        codigo_barra: codigoBarra || null,
        sku: sku || null,
        rubro,
        id_categoria: idCategoria ? Number(idCategoria) : null,
        id_proveedor: idProveedor ? Number(idProveedor) : null,
        unidad_base: unidadBase,
        permite_fraccion: permiteFraccion,
        unidad_compra: unidadCompra,
        unidades_por_bulto: Number(unidadesPorBulto || 1),
        stock_bultos_cerrados: Number(stockBultos || 0),
        stock_suelto: Number(stockSuelto || 0),
        stock_minimo: Number(stockMinimo || 0),
        precio_costo: Number(precioCosto || 0),
        margen_ganancia: margen === "" ? null : Number(margen),
        precio_venta: Number(precioVenta || 0),
        precio_bulto: precioBulto === "" ? null : Number(precioBulto),
      };

      const res = await fetch(
        isEdit ? `/api/productos/${product!.id_producto}` : "/api/productos",
        {
          method: isEdit ? "PUT" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }
      );
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Error al guardar producto.");
        return;
      }
      onSaved();
    } catch {
      setError("Error de conexión al guardar.");
    } finally {
      setSaving(false);
    }
  }

  const categoriasFiltradas = categorias.filter((c) => c.rubro === rubro);

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <h2 className="text-lg font-bold text-slate-900">
            {isEdit ? "Editar Producto" : "Nuevo Producto"}
          </h2>
          <button onClick={onClose} className="p-1 text-slate-400 hover:text-slate-700">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4 max-h-[82vh] overflow-y-auto">
          {error && (
            <div className="p-3 bg-red-50 border border-red-200 text-red-700 text-sm rounded-lg">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Nombre del artículo *
              </label>
              <input
                type="text"
                value={nombre}
                onChange={(e) => setNombre(e.target.value)}
                required
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Código de barras (Lector)
              </label>
              <input
                type="text"
                value={codigoBarra}
                onChange={(e) => setCodigoBarra(e.target.value)}
                placeholder="Ej: 7790001000011"
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-mono"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                SKU Interno
              </label>
              <input
                type="text"
                value={sku}
                onChange={(e) => setSku(e.target.value)}
                placeholder="Ej: FERR-CLV-KG"
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-mono"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Rubro *
              </label>
              <select
                value={rubro}
                onChange={(e) => {
                  setRubro(e.target.value as RubroType);
                  setIdCategoria("");
                }}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
              >
                <option value="LIMPIEZA">Limpieza</option>
                <option value="FERRETERIA">Ferretería</option>
                <option value="LIBRERIA">Librería</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Subcategoría
              </label>
              <select
                value={idCategoria}
                onChange={(e) => setIdCategoria(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
              >
                <option value="">Sin categoría</option>
                {categoriasFiltradas.map((c) => (
                  <option key={c.id_categoria} value={c.id_categoria}>
                    {c.nombre}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Proveedor principal
              </label>
              <select
                value={idProveedor}
                onChange={(e) => setIdProveedor(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
              >
                <option value="">Sin proveedor asignado</option>
                {proveedores.map((p) => (
                  <option key={p.id_proveedor} value={p.id_proveedor}>
                    {p.razon_social}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Unidades de Medida y Fraccionamiento */}
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600">
              Unidades de Medida y Bultos
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Unidad Base (Stock/Venta)
                </label>
                <select
                  value={unidadBase}
                  onChange={(e) => {
                    const u = e.target.value as UnidadBaseType;
                    setUnidadBase(u);
                    if (u !== "UN") setPermiteFraccion(true);
                  }}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
                >
                  <option value="UN">UN (Unidad entera)</option>
                  <option value="KG">KG (Peso: KG / GR)</option>
                  <option value="LT">LT (Volumen: LT / ML)</option>
                  <option value="MT">MT (Longitud: MT / CM)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Formato de Compra
                </label>
                <select
                  value={unidadCompra}
                  onChange={(e) =>
                    setUnidadCompra(e.target.value as UnidadCompraType)
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
                >
                  <option value="UN">Unidad</option>
                  <option value="KG">Kilogramo</option>
                  <option value="LT">Litro</option>
                  <option value="MT">Metro</option>
                  <option value="PACK">PACK (Bulto)</option>
                  <option value="CAJA">CAJA (Bulto)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Unidades por Pack/Caja
                </label>
                <input
                  type="number"
                  step="0.001"
                  min="1"
                  value={unidadesPorBulto}
                  onChange={(e) => setUnidadesPorBulto(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
              </div>
            </div>

            <label className="flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={permiteFraccion}
                onChange={(e) => setPermiteFraccion(e.target.checked)}
                className="rounded border-slate-300"
              />
              Permitir venta fraccionada / decimal en mostrador (ej: 0.250 KG, 250 GR, 1.5 MT)
            </label>
          </div>

          {/* Stock */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {!isEdit && (
              <>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Bultos cerrados iniciales
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={stockBultos}
                    onChange={(e) => setStockBultos(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Stock suelto inicial ({unidadBase})
                  </label>
                  <input
                    type="number"
                    step="0.001"
                    min="0"
                    value={stockSuelto}
                    onChange={(e) => setStockSuelto(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  />
                </div>
              </>
            )}
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Stock Mínimo (Alerta)
              </label>
              <input
                type="number"
                step="0.001"
                min="0"
                value={stockMinimo}
                onChange={(e) => setStockMinimo(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              />
            </div>
          </div>

          {/* Precios */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Costo x {unidadBase} ($)
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={precioCosto}
                onChange={(e) => {
                  setPrecioCosto(e.target.value);
                  recalcVenta(e.target.value, margen);
                }}
                required
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Margen (%)
              </label>
              <input
                type="number"
                step="0.01"
                value={margen}
                onChange={(e) => {
                  setMargen(e.target.value);
                  recalcVenta(precioCosto, e.target.value);
                }}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Precio Venta x {unidadBase} ($) *
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={precioVenta}
                onChange={(e) => setPrecioVenta(e.target.value)}
                required
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-semibold text-blue-700"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Precio Pack/Caja ($)
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={precioBulto}
                onChange={(e) => setPrecioBulto(e.target.value)}
                placeholder="Opcional"
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 rounded-lg"
            >
              {saving ? "Guardando..." : "Guardar Producto"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
