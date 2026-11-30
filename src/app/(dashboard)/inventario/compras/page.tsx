"use client";

import { useEffect, useState } from "react";
import { Plus, Trash2, CheckCircle2 } from "lucide-react";
import type { ProductDTO, UnidadCompraType } from "@/types";
import { formatMoney } from "@/lib/units";

interface CompraItemRow {
  id_producto: number;
  nombre: string;
  unidad_ingresada: UnidadCompraType;
  unidades_por_bulto: number;
  cantidad: number;
  costo_unitario_ingresado: number;
  recalculo_precio_venta: boolean;
  nuevo_margen: number;
}

export default function ComprasPage() {
  const [proveedores, setProveedores] = useState<Array<{ id_proveedor: number; razon_social: string }>>([]);
  const [productos, setProductos] = useState<ProductDTO[]>([]);
  const [isAdmin, setIsAdmin] = useState(false);

  const [idProveedor, setIdProveedor] = useState("");
  const [tipoComp, setTipoComp] = useState("FACTURA");
  const [numComp, setNumComp] = useState("");
  const [selectedProdId, setSelectedProdId] = useState("");
  const [items, setItems] = useState<CompraItemRow[]>([]);
  const [comprasRecientes, setComprasRecientes] = useState<
    Array<{
      id_compra: number;
      fecha: string;
      tipo_comprobante: string;
      numero_comprobante: string | null;
      total: string;
      proveedor: { razon_social: string };
    }>
  >([]);
  const [msg, setMsg] = useState("");
  const [error, setError] = useState("");

  async function load() {
    const [provRes, prodRes, compRes, meRes] = await Promise.all([
      fetch("/api/proveedores"),
      fetch("/api/productos"),
      fetch("/api/compras"),
      fetch("/api/auth/me"),
    ]);
    const provData = await provRes.json();
    const prodData = await prodRes.json();
    const compData = await compRes.json();
    const meData = await meRes.json();
    setProveedores(provData.proveedores || []);
    setProductos(prodData.productos || []);
    setComprasRecientes(compData.compras || []);
    setIsAdmin(
      meData.user?.rol === "ADMINISTRADOR" || meData.user?.rol === "DUENO"
    );
  }

  useEffect(() => {
    load();
  }, []);

  function addItem() {
    const prod = productos.find((p) => p.id_producto === Number(selectedProdId));
    if (!prod) return;
    if (items.some((i) => i.id_producto === prod.id_producto)) return;

    const factor =
      (prod.unidad_compra === "PACK" || prod.unidad_compra === "CAJA") &&
      prod.unidades_por_bulto > 1
        ? prod.unidades_por_bulto
        : 1;

    setItems([
      ...items,
      {
        id_producto: prod.id_producto,
        nombre: prod.nombre,
        unidad_ingresada: prod.unidad_compra,
        unidades_por_bulto: prod.unidades_por_bulto,
        cantidad: 1,
        costo_unitario_ingresado: Number((prod.precio_costo * factor).toFixed(2)),
        recalculo_precio_venta: true,
        nuevo_margen: prod.margen_ganancia ?? 50,
      },
    ]);
    setSelectedProdId("");
  }

  async function submitCompra(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setMsg("");
    const res = await fetch("/api/compras", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id_proveedor: Number(idProveedor),
        tipo_comprobante: tipoComp,
        numero_comprobante: numComp,
        items,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "No se pudo registrar la compra.");
      return;
    }
    setMsg("Mercadería ingresada y stock actualizado correctamente.");
    setItems([]);
    setNumComp("");
    load();
  }

  const totalCompra = items.reduce(
    (acc, i) => acc + i.cantidad * i.costo_unitario_ingresado,
    0
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">
          Ingreso de Mercadería (Compras)
        </h1>
        <p className="text-sm text-slate-500">
          Registra facturas/remitos de proveedores, suma stock por unidad o bulto y actualiza costos.
        </p>
      </div>

      {msg && (
        <div className="flex items-center gap-2 p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm">
          <CheckCircle2 className="w-4 h-4" />
          {msg}
        </div>
      )}
      {error && (
        <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm">
          {error}
        </div>
      )}

      <form
        onSubmit={submitCompra}
        className="bg-white p-5 rounded-xl border border-slate-200 space-y-4 shadow-sm"
      >
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Proveedor *
            </label>
            <select
              value={idProveedor}
              onChange={(e) => setIdProveedor(e.target.value)}
              required
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
            >
              <option value="">Seleccionar proveedor...</option>
              {proveedores.map((p) => (
                <option key={p.id_proveedor} value={p.id_proveedor}>
                  {p.razon_social}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Tipo comprobante
            </label>
            <select
              value={tipoComp}
              onChange={(e) => setTipoComp(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
            >
              <option value="FACTURA">Factura</option>
              <option value="REMITO">Remito</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Nro. Comprobante
            </label>
            <input
              type="text"
              value={numComp}
              onChange={(e) => setNumComp(e.target.value)}
              placeholder="Ej: 0001-00045123"
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
            />
          </div>
        </div>

        <div className="flex gap-2">
          <select
            value={selectedProdId}
            onChange={(e) => setSelectedProdId(e.target.value)}
            className="flex-1 px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
          >
            <option value="">Agregar producto al ingreso...</option>
            {productos.map((p) => (
              <option key={p.id_producto} value={p.id_producto}>
                {p.nombre} ({p.unidad_base})
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={addItem}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-slate-800 hover:bg-slate-900 text-white text-sm font-semibold rounded-lg"
          >
            <Plus className="w-4 h-4" />
            Agregar
          </button>
        </div>

        {items.length > 0 && (
          <div className="overflow-x-auto border border-slate-200 rounded-lg">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-xs font-semibold text-slate-600 uppercase">
                <tr>
                  <th className="px-3 py-2">Producto</th>
                  <th className="px-3 py-2">Unidad Ingreso</th>
                  <th className="px-3 py-2">Cantidad</th>
                  {isAdmin && <th className="px-3 py-2">Costo Unit. ($)</th>}
                  {isAdmin && <th className="px-3 py-2">Recalcular Venta</th>}
                  <th className="px-3 py-2"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((item, idx) => (
                  <tr key={item.id_producto}>
                    <td className="px-3 py-2 font-medium">{item.nombre}</td>
                    <td className="px-3 py-2">
                      <select
                        value={item.unidad_ingresada}
                        onChange={(e) => {
                          const next = [...items];
                          next[idx].unidad_ingresada = e.target
                            .value as UnidadCompraType;
                          setItems(next);
                        }}
                        className="px-2 py-1 border border-slate-300 rounded text-xs bg-white"
                      >
                        <option value="UN">UN</option>
                        <option value="KG">KG</option>
                        <option value="LT">LT</option>
                        <option value="MT">MT</option>
                        {item.unidades_por_bulto > 1 && (
                          <>
                            <option value="PACK">
                              PACK (x{item.unidades_por_bulto})
                            </option>
                            <option value="CAJA">
                              CAJA (x{item.unidades_por_bulto})
                            </option>
                          </>
                        )}
                      </select>
                    </td>
                    <td className="px-3 py-2">
                      <input
                        type="number"
                        step="0.001"
                        min="0.001"
                        value={item.cantidad}
                        onChange={(e) => {
                          const next = [...items];
                          next[idx].cantidad = Number(e.target.value);
                          setItems(next);
                        }}
                        className="w-24 px-2 py-1 border border-slate-300 rounded text-sm"
                      />
                    </td>
                    {isAdmin && (
                      <td className="px-3 py-2">
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          value={item.costo_unitario_ingresado}
                          onChange={(e) => {
                            const next = [...items];
                            next[idx].costo_unitario_ingresado = Number(
                              e.target.value
                            );
                            setItems(next);
                          }}
                          className="w-28 px-2 py-1 border border-slate-300 rounded text-sm"
                        />
                      </td>
                    )}
                    {isAdmin && (
                      <td className="px-3 py-2 text-xs">
                        <label className="inline-flex items-center gap-1.5">
                          <input
                            type="checkbox"
                            checked={item.recalculo_precio_venta}
                            onChange={(e) => {
                              const next = [...items];
                              next[idx].recalculo_precio_venta = e.target.checked;
                              setItems(next);
                            }}
                          />
                          Margen %
                          <input
                            type="number"
                            value={item.nuevo_margen}
                            onChange={(e) => {
                              const next = [...items];
                              next[idx].nuevo_margen = Number(e.target.value);
                              setItems(next);
                            }}
                            className="w-16 px-1.5 py-0.5 border border-slate-300 rounded"
                          />
                        </label>
                      </td>
                    )}
                    <td className="px-3 py-2 text-right">
                      <button
                        type="button"
                        onClick={() =>
                          setItems(items.filter((_, i) => i !== idx))
                        }
                        className="text-red-500 hover:text-red-700"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="flex items-center justify-between pt-2">
          <div className="text-sm font-semibold text-slate-700">
            {isAdmin && `Total estimado compra: ${formatMoney(totalCompra)}`}
          </div>
          <button
            type="submit"
            disabled={items.length === 0 || !idProveedor}
            className="px-5 py-2.5 bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 text-white text-sm font-semibold rounded-xl"
          >
            Confirmar Ingreso de Stock
          </button>
        </div>
      </form>

      <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
        <h2 className="font-bold text-slate-900 mb-3">Últimos Ingresos Registrados</h2>
        <div className="space-y-2">
          {comprasRecientes.map((c) => (
            <div
              key={c.id_compra}
              className="flex justify-between items-center p-3 rounded-lg bg-slate-50 border border-slate-200 text-sm"
            >
              <div>
                <p className="font-semibold text-slate-800">
                  {c.proveedor.razon_social} · {c.tipo_comprobante}{" "}
                  {c.numero_comprobante || `#${c.id_compra}`}
                </p>
                <p className="text-xs text-slate-500">
                  {new Date(c.fecha).toLocaleString("es-AR")}
                </p>
              </div>
              {isAdmin && (
                <span className="font-bold text-slate-900">
                  {formatMoney(Number(c.total))}
                </span>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
